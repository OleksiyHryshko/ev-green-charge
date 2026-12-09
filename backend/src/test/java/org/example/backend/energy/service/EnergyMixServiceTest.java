package org.example.backend.energy.service;

import org.example.backend.common.exception.ExternalApiUnavailableException;
import org.example.backend.common.exception.InvalidBookingException;
import org.example.backend.energy.client.CarbonIntensityClient;
import org.example.backend.energy.client.CarbonIntensityClient.EnergyInterval;
import org.example.backend.energy.client.CarbonIntensityClient.FetchResult;
import org.example.backend.energy.client.CarbonIntensityClient.FetchStatus;
import org.example.backend.energy.dto.DailyEnergyMixDto;
import org.example.backend.energy.dto.EnergyMixResponseDto;
import org.example.backend.energy.dto.OptimalWindowResponseDto;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class EnergyMixServiceTest {

    private static final Instant FIXED_NOW = Instant.parse("2026-12-09T10:15:00Z");
    private static final Clock FIXED_CLOCK = Clock.fixed(FIXED_NOW, ZoneOffset.UTC);

    @Test
    void computesThreeDayMixAndHighlightsCleanestDayIgnoringBoundaryLeakage() {
        LocalDate today = LocalDate.of(2026, 12, 9);
        List<EnergyInterval> intervals = new ArrayList<>();

        // Out-of-range boundary intervals that external APIs sometimes include
        intervals.add(interval("2026-12-08T23:30:00Z", 99.0, 1.0));
        intervals.add(interval("2026-12-12T00:00:00Z", 99.0, 1.0));

        // Day 0 (Today): 48 slots at 40% clean (wind 30, solar 10, gas 60)
        intervals.addAll(uniformDay(today, 48, 30.0, 10.0, 60.0));
        // Day 1 (Tomorrow): 48 slots at 75% clean (wind 50, nuclear 25, gas 25) -> CLEANEST
        intervals.addAll(uniformDay(today.plusDays(1), 48, 50.0, 25.0, 25.0));
        // Day 2 (Day after tomorrow): 24 partial slots at 55% clean
        intervals.addAll(uniformDay(today.plusDays(2), 24, 40.0, 15.0, 45.0));

        CarbonIntensityClient fakeClient = (from, to) -> new FetchResult(intervals, FetchStatus.LIVE, null);
        EnergyMixService service = new EnergyMixService(fakeClient, FIXED_CLOCK);

        EnergyMixResponseDto response = service.getThreeDayEnergyMix();

        assertThat(response.cleanestDate()).isEqualTo(today.plusDays(1));
        assertThat(response.sourceStatus()).isEqualTo("PARTIAL");
        assertThat(response.days()).hasSize(3);

        DailyEnergyMixDto day0 = response.days().get(0);
        assertThat(day0.cleanEnergyPercentage()).isEqualTo(40.0);
        assertThat(day0.intervalCount()).isEqualTo(48);
        assertThat(day0.partialData()).isFalse();
        assertThat(day0.cleanestDay()).isFalse();

        DailyEnergyMixDto day1 = response.days().get(1);
        assertThat(day1.cleanEnergyPercentage()).isEqualTo(75.0);
        assertThat(day1.cleanestDay()).isTrue();

        DailyEnergyMixDto day2 = response.days().get(2);
        assertThat(day2.cleanEnergyPercentage()).isEqualTo(55.0);
        assertThat(day2.intervalCount()).isEqualTo(24);
        assertThat(day2.partialData()).isTrue();
    }

    @Test
    void findsOptimalChargingWindowAcrossMidnightBoundary() {
        LocalDate today = LocalDate.of(2026, 12, 9);
        LocalDate tomorrow = today.plusDays(1);
        LocalDate dayAfter = today.plusDays(2);

        List<EnergyInterval> intervals = new ArrayList<>();
        intervals.addAll(uniformDay(today, 48, 95.0, 0.0, 5.0)); // Today is very green, but forecast search targets next 2 days
        intervals.addAll(uniformDay(tomorrow, 48, 20.0, 10.0, 70.0));
        intervals.addAll(uniformDay(dayAfter, 48, 20.0, 10.0, 70.0));

        // Make a 3-hour (6-slot) window crossing midnight: 22:30 on Dec 10 -> 01:30 on Dec 11
        Instant spikeStart = Instant.parse("2026-12-10T22:30:00Z");
        for (int i = 0; i < intervals.size(); i++) {
            EnergyInterval slot = intervals.get(i);
            if (!slot.from().isBefore(spikeStart) && slot.from().isBefore(spikeStart.plus(3, ChronoUnit.HOURS))) {
                intervals.set(i, new EnergyInterval(
                        slot.from(),
                        slot.to(),
                        Map.of("wind", 60.0, "nuclear", 20.0, "solar", 5.0, "gas", 15.0)
                ));
            }
        }

        CarbonIntensityClient fakeClient = (from, to) -> new FetchResult(intervals, FetchStatus.LIVE, null);
        EnergyMixService service = new EnergyMixService(fakeClient, FIXED_CLOCK);

        OptimalWindowResponseDto window = service.findOptimalChargingWindow(3);

        assertThat(window.durationHours()).isEqualTo(3);
        assertThat(window.startTime()).isEqualTo(Instant.parse("2026-12-10T22:30:00Z"));
        assertThat(window.endTime()).isEqualTo(Instant.parse("2026-12-11T01:30:00Z"));
        assertThat(window.averageCleanEnergyPercentage()).isEqualTo(85.0);
        assertThat(window.intervalCount()).isEqualTo(6);
        assertThat(window.partialData()).isFalse();
    }

    @Test
    void doesNotBridgeAcrossMissingIntervalGapInSlidingWindow() {
        List<EnergyInterval> intervals = new ArrayList<>();
        // 2 slots at 90% clean: 10:00-10:30, 10:30-11:00
        intervals.add(interval("2026-12-10T10:00:00Z", 90.0, 10.0));
        intervals.add(interval("2026-12-10T10:30:00Z", 90.0, 10.0));
        // GAP: 11:00-11:30 missing!
        // 4 contiguous slots starting 11:30 at 60% clean -> valid 2h window
        intervals.add(interval("2026-12-10T11:30:00Z", 60.0, 40.0));
        intervals.add(interval("2026-12-10T12:00:00Z", 60.0, 40.0));
        intervals.add(interval("2026-12-10T12:30:00Z", 60.0, 40.0));
        intervals.add(interval("2026-12-10T13:00:00Z", 60.0, 40.0));

        CarbonIntensityClient fakeClient = (from, to) -> new FetchResult(intervals, FetchStatus.PARTIAL, "Partial");
        EnergyMixService service = new EnergyMixService(fakeClient, FIXED_CLOCK);

        OptimalWindowResponseDto window = service.findOptimalChargingWindow(2);

        assertThat(window.startTime()).isEqualTo(Instant.parse("2026-12-10T11:30:00Z"));
        assertThat(window.endTime()).isEqualTo(Instant.parse("2026-12-10T13:30:00Z"));
        assertThat(window.averageCleanEnergyPercentage()).isEqualTo(60.0);
    }

    @Test
    void rejectsOutOfRangeDurationAndInsufficientIntervals() {
        CarbonIntensityClient emptyClient = (from, to) -> new FetchResult(List.of(), FetchStatus.LIVE, null);
        EnergyMixService service = new EnergyMixService(emptyClient, FIXED_CLOCK);

        assertThatThrownBy(() -> service.findOptimalChargingWindow(0))
                .isInstanceOf(InvalidBookingException.class);
        assertThatThrownBy(() -> service.findOptimalChargingWindow(7))
                .isInstanceOf(InvalidBookingException.class);
        assertThatThrownBy(() -> service.findOptimalChargingWindow(2))
                .isInstanceOf(ExternalApiUnavailableException.class);
    }

    private List<EnergyInterval> uniformDay(LocalDate date, int count, double wind, double nuclear, double gas) {
        List<EnergyInterval> list = new ArrayList<>(count);
        Instant cursor = date.atStartOfDay().toInstant(ZoneOffset.UTC);
        for (int i = 0; i < count; i++) {
            Instant next = cursor.plus(30, ChronoUnit.MINUTES);
            list.add(new EnergyInterval(cursor, next, Map.of("wind", wind, "nuclear", nuclear, "gas", gas)));
            cursor = next;
        }
        return list;
    }

    private EnergyInterval interval(String fromIso, double wind, double gas) {
        Instant from = Instant.parse(fromIso);
        return new EnergyInterval(from, from.plus(30, ChronoUnit.MINUTES), Map.of("wind", wind, "gas", gas));
    }
}
