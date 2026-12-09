package org.example.backend.energy.service;

import lombok.RequiredArgsConstructor;
import org.example.backend.common.exception.ExternalApiUnavailableException;
import org.example.backend.common.exception.InvalidBookingException;
import org.example.backend.energy.client.CarbonIntensityClient;
import org.example.backend.energy.client.CarbonIntensityClient.EnergyInterval;
import org.example.backend.energy.client.CarbonIntensityClient.FetchResult;
import org.example.backend.energy.client.CarbonIntensityClient.FetchStatus;
import org.example.backend.energy.dto.CleanSlotDto;
import org.example.backend.energy.dto.DailyEnergyMixDto;
import org.example.backend.energy.dto.EnergyMixResponseDto;
import org.example.backend.energy.dto.OptimalWindowResponseDto;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class EnergyMixService {

    public static final List<String> CLEAN_FUELS = List.of("biomass", "nuclear", "hydro", "wind", "solar");
    private static final Set<String> CLEAN_FUEL_SET = Set.copyOf(CLEAN_FUELS);
    private static final List<String> STANDARD_FUELS = List.of(
            "biomass", "nuclear", "hydro", "wind", "solar", "gas", "coal", "imports", "other"
    );
    public static final int EXPECTED_INTERVALS_PER_DAY = 48;
    public static final int MIN_CHARGING_HOURS = 1;
    public static final int MAX_CHARGING_HOURS = 6;

    private final CarbonIntensityClient carbonIntensityClient;
    private final Clock clock;

    public EnergyMixResponseDto getThreeDayEnergyMix() {
        Instant now = Instant.now(clock);
        LocalDate today = LocalDate.now(clock.withZone(ZoneOffset.UTC));
        Instant rangeStart = today.atStartOfDay().toInstant(ZoneOffset.UTC);
        Instant rangeEnd = today.plusDays(3).atStartOfDay().toInstant(ZoneOffset.UTC);

        FetchResult fetchResult = carbonIntensityClient.fetchGenerationMix(rangeStart, rangeEnd);
        List<EnergyInterval> validIntervals = normalizeAndFilter(fetchResult.intervals(), rangeStart, rangeEnd);

        List<DailyRawSummary> rawDays = new ArrayList<>(3);
        for (int offset = 0; offset < 3; offset++) {
            LocalDate dayDate = today.plusDays(offset);
            Instant dayStart = dayDate.atStartOfDay().toInstant(ZoneOffset.UTC);
            Instant dayEnd = dayDate.plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC);

            List<EnergyInterval> dayIntervals = validIntervals.stream()
                    .filter(i -> !i.from().isBefore(dayStart) && i.from().isBefore(dayEnd))
                    .toList();

            rawDays.add(summarizeDay(dayDate, offset, dayIntervals));
        }

        LocalDate cleanestDate = rawDays.stream()
                .filter(d -> d.intervalCount() > 0)
                .max(Comparator.comparingDouble(DailyRawSummary::cleanEnergyPercentage)
                        .thenComparing(DailyRawSummary::date, Comparator.reverseOrder()))
                .map(DailyRawSummary::date)
                .orElse(null);

        List<DailyEnergyMixDto> days = rawDays.stream()
                .map(d -> new DailyEnergyMixDto(
                        d.date(),
                        d.dayOffset(),
                        d.cleanEnergyPercentage(),
                        d.averageMix(),
                        d.intervalCount(),
                        EXPECTED_INTERVALS_PER_DAY,
                        d.intervalCount() < EXPECTED_INTERVALS_PER_DAY,
                        d.date().equals(cleanestDate)
                ))
                .toList();

        List<CleanSlotDto> slots = validIntervals.stream()
                .map(this::toCleanSlot)
                .toList();

        boolean anyPartialDay = days.stream().anyMatch(DailyEnergyMixDto::partialData);
        FetchStatus effectiveStatus = resolveStatus(fetchResult.status(), anyPartialDay);
        String notice = resolveMixNotice(fetchResult.notice(), effectiveStatus, anyPartialDay);

        return new EnergyMixResponseDto(
                now,
                "UTC",
                CLEAN_FUELS,
                cleanestDate,
                days,
                slots,
                effectiveStatus.name(),
                notice
        );
    }

    public OptimalWindowResponseDto findOptimalChargingWindow(int durationHours) {
        if (durationHours < MIN_CHARGING_HOURS || durationHours > MAX_CHARGING_HOURS) {
            throw new InvalidBookingException(
                    "INVALID_DURATION",
                    "Charging duration must be between 1 and 6 full hours."
            );
        }

        Instant now = Instant.now(clock);
        LocalDate today = LocalDate.now(clock.withZone(ZoneOffset.UTC));
        Instant rangeStart = today.atStartOfDay().toInstant(ZoneOffset.UTC);
        Instant tomorrowStart = today.plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC);
        Instant rangeEnd = today.plusDays(3).atStartOfDay().toInstant(ZoneOffset.UTC);

        FetchResult fetchResult = carbonIntensityClient.fetchGenerationMix(rangeStart, rangeEnd);
        List<EnergyInterval> allIntervals = normalizeAndFilter(fetchResult.intervals(), rangeStart, rangeEnd);

        int requiredSlots = durationHours * 2;

        // Primary search: two consecutive forecasted days (tomorrow + day after tomorrow)
        List<EnergyInterval> forecastIntervals = allIntervals.stream()
                .filter(i -> !i.from().isBefore(tomorrowStart) && i.from().isBefore(rangeEnd))
                .toList();

        Instant effectiveSearchStart = tomorrowStart;
        boolean usedFallbackRange = false;
        Optional<WindowCandidate> best = findBestContiguousWindow(forecastIntervals, requiredSlots);

        // Graceful fallback if external API only returned partial forecast slots
        if (best.isEmpty()) {
            Instant nextHalfHour = alignUpToHalfHour(now);
            List<EnergyInterval> futureIntervals = allIntervals.stream()
                    .filter(i -> !i.from().isBefore(nextHalfHour) && i.from().isBefore(rangeEnd))
                    .toList();
            best = findBestContiguousWindow(futureIntervals, requiredSlots);
            if (best.isPresent()) {
                effectiveSearchStart = nextHalfHour;
                usedFallbackRange = true;
            }
        }

        WindowCandidate winner = best.orElseThrow(() -> new ExternalApiUnavailableException(
                "Insufficient contiguous forecast intervals available from Carbon Intensity API for a "
                        + durationHours + "-hour charging window."
        ));

        boolean incompleteForecast = forecastIntervals.size() < EXPECTED_INTERVALS_PER_DAY * 2;
        boolean partialData = usedFallbackRange || incompleteForecast || fetchResult.status() != FetchStatus.LIVE;
        FetchStatus effectiveStatus = resolveStatus(fetchResult.status(), partialData);

        String notice = fetchResult.notice();
        if (usedFallbackRange) {
            notice = "Forecast for the next two full days was incomplete; calculated optimal window from the nearest upcoming forecast intervals.";
        } else if (incompleteForecast && notice == null) {
            notice = "Forecast coverage for the two-day window is partial (" + forecastIntervals.size()
                    + " of 96 half-hour slots available).";
        }

        List<CleanSlotDto> windowSlots = winner.intervals().stream()
                .map(this::toCleanSlot)
                .toList();

        return new OptimalWindowResponseDto(
                durationHours,
                winner.intervals().getFirst().from(),
                winner.intervals().getLast().to(),
                roundTwoDecimals(winner.averageCleanPercentage()),
                requiredSlots,
                windowSlots,
                effectiveSearchStart,
                rangeEnd,
                partialData,
                effectiveStatus.name(),
                notice
        );
    }

    private record DailyRawSummary(
            LocalDate date,
            int dayOffset,
            double cleanEnergyPercentage,
            Map<String, Double> averageMix,
            int intervalCount
    ) {}

    private record WindowCandidate(List<EnergyInterval> intervals, double averageCleanPercentage) {}

    private Optional<WindowCandidate> findBestContiguousWindow(List<EnergyInterval> intervals, int requiredSlots) {
        if (intervals.size() < requiredSlots) {
            return Optional.empty();
        }

        WindowCandidate best = null;
        for (int startIdx = 0; startIdx <= intervals.size() - requiredSlots; startIdx++) {
            List<EnergyInterval> slice = intervals.subList(startIdx, startIdx + requiredSlots);
            if (!isContiguous(slice)) {
                continue;
            }
            double sumClean = 0.0;
            for (EnergyInterval interval : slice) {
                sumClean += computeCleanPercentage(interval.fuelMix());
            }
            double avgClean = sumClean / requiredSlots;
            if (best == null || avgClean > best.averageCleanPercentage()) {
                best = new WindowCandidate(List.copyOf(slice), avgClean);
            }
        }
        return Optional.ofNullable(best);
    }

    private boolean isContiguous(List<EnergyInterval> slice) {
        for (int i = 1; i < slice.size(); i++) {
            if (!slice.get(i).from().equals(slice.get(i - 1).to())) {
                return false;
            }
        }
        return true;
    }

    private DailyRawSummary summarizeDay(LocalDate date, int dayOffset, List<EnergyInterval> dayIntervals) {
        if (dayIntervals.isEmpty()) {
            return new DailyRawSummary(date, dayOffset, 0.0, Map.of(), 0);
        }

        Set<String> allFuels = new LinkedHashSet<>(STANDARD_FUELS);
        for (EnergyInterval interval : dayIntervals) {
            allFuels.addAll(interval.fuelMix().keySet());
        }

        Map<String, Double> sums = new LinkedHashMap<>();
        for (String fuel : allFuels) {
            sums.put(fuel, 0.0);
        }

        double totalCleanSum = 0.0;
        for (EnergyInterval interval : dayIntervals) {
            for (Map.Entry<String, Double> entry : interval.fuelMix().entrySet()) {
                sums.merge(entry.getKey(), entry.getValue(), Double::sum);
            }
            totalCleanSum += computeCleanPercentage(interval.fuelMix());
        }

        int count = dayIntervals.size();
        Map<String, Double> averages = new LinkedHashMap<>();
        for (Map.Entry<String, Double> entry : sums.entrySet()) {
            averages.put(entry.getKey(), roundTwoDecimals(entry.getValue() / count));
        }

        return new DailyRawSummary(
                date,
                dayOffset,
                roundTwoDecimals(totalCleanSum / count),
                averages,
                count
        );
    }

    private List<EnergyInterval> normalizeAndFilter(List<EnergyInterval> raw, Instant rangeStart, Instant rangeEnd) {
        Map<Instant, EnergyInterval> dedup = new LinkedHashMap<>();
        for (EnergyInterval interval : raw) {
            if (!interval.from().isBefore(rangeStart) && interval.from().isBefore(rangeEnd)) {
                dedup.putIfAbsent(interval.from(), interval);
            }
        }
        return dedup.values().stream()
                .sorted(Comparator.comparing(EnergyInterval::from))
                .toList();
    }

    private CleanSlotDto toCleanSlot(EnergyInterval interval) {
        return new CleanSlotDto(
                interval.from(),
                interval.to(),
                roundTwoDecimals(computeCleanPercentage(interval.fuelMix())),
                interval.fuelMix()
        );
    }

    public static double computeCleanPercentage(Map<String, Double> fuelMix) {
        double sum = 0.0;
        for (String cleanFuel : CLEAN_FUEL_SET) {
            sum += fuelMix.getOrDefault(cleanFuel, 0.0);
        }
        return sum;
    }

    private FetchStatus resolveStatus(FetchStatus clientStatus, boolean anyPartial) {
        if (clientStatus == FetchStatus.CACHED_FALLBACK) {
            return FetchStatus.CACHED_FALLBACK;
        }
        return anyPartial ? FetchStatus.PARTIAL : clientStatus;
    }

    private String resolveMixNotice(String clientNotice, FetchStatus effectiveStatus, boolean anyPartial) {
        if (clientNotice != null) {
            return clientNotice;
        }
        if (effectiveStatus == FetchStatus.PARTIAL && anyPartial) {
            return "Some days contain fewer than 48 half-hour intervals from the external API; averages are calculated from available slots.";
        }
        return null;
    }

    private Instant alignUpToHalfHour(Instant instant) {
        Instant truncatedMinute = instant.truncatedTo(ChronoUnit.MINUTES);
        long epochMinutes = truncatedMinute.getEpochSecond() / 60;
        long remainder = epochMinutes % 30;
        if (remainder == 0 && instant.equals(truncatedMinute)) {
            return truncatedMinute;
        }
        return Instant.ofEpochSecond((epochMinutes + (30 - remainder)) * 60);
    }

    private double roundTwoDecimals(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
