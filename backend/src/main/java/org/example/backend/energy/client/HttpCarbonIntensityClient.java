package org.example.backend.energy.client;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.backend.common.exception.ExternalApiUnavailableException;
import org.example.backend.config.AppProperties;
import org.example.backend.energy.client.dto.CarbonIntensityResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Component
@RequiredArgsConstructor
public class HttpCarbonIntensityClient implements CarbonIntensityClient {

    private static final DateTimeFormatter ISO_MINUTE_UTC =
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm'Z'").withZone(ZoneOffset.UTC);

    private final RestClient carbonIntensityRestClient;
    private final AppProperties appProperties;
    private final Clock clock;

    private record CacheEntry(List<EnergyInterval> intervals, FetchStatus status, String notice, Instant cachedAt) {}

    private final Map<String, CacheEntry> cache = new ConcurrentHashMap<>();

    @Override
    public FetchResult fetchGenerationMix(Instant from, Instant to) {
        String cacheKey = ISO_MINUTE_UTC.format(from) + "|" + ISO_MINUTE_UTC.format(to);
        long ttlSeconds = appProperties.getCarbonIntensity().getCacheTtlSeconds();
        Instant now = Instant.now(clock);

        CacheEntry cached = cache.get(cacheKey);
        if (cached != null && ttlSeconds > 0 && cached.cachedAt().plusSeconds(ttlSeconds).isAfter(now)) {
            return new FetchResult(cached.intervals(), cached.status(), cached.notice());
        }

        try {
            List<EnergyInterval> intervals = fetchRange(from, to);
            if (!intervals.isEmpty()) {
                FetchResult result = new FetchResult(intervals, FetchStatus.LIVE, null);
                storeCache(cacheKey, result, now, ttlSeconds);
                return result;
            }
        } catch (RestClientException ex) {
            log.warn("Full-range Carbon Intensity fetch failed for {} to {}: {}", from, to, ex.getMessage());
        }

        // Fallback: query day-by-day chunks so partial forecast availability still succeeds
        ChunkFetchOutcome chunkOutcome = fetchByDayChunks(from, to);
        if (!chunkOutcome.intervals().isEmpty()) {
            FetchStatus status = chunkOutcome.anyChunkFailed() ? FetchStatus.PARTIAL : FetchStatus.LIVE;
            String notice = chunkOutcome.anyChunkFailed()
                    ? "External API returned partial data; some forecast intervals were unavailable."
                    : null;
            FetchResult result = new FetchResult(chunkOutcome.intervals(), status, notice);
            storeCache(cacheKey, result, now, ttlSeconds);
            return result;
        }

        if (cached != null && !cached.intervals().isEmpty()) {
            log.warn("Using stale cached Carbon Intensity data for {} to {}", from, to);
            return new FetchResult(
                    cached.intervals(),
                    FetchStatus.CACHED_FALLBACK,
                    "External Carbon Intensity API is temporarily unreachable; showing last cached data."
            );
        }

        throw new ExternalApiUnavailableException(
                "Unable to fetch energy mix data from the UK Carbon Intensity API right now."
        );
    }

    private record ChunkFetchOutcome(List<EnergyInterval> intervals, boolean anyChunkFailed) {}

    private ChunkFetchOutcome fetchByDayChunks(Instant from, Instant to) {
        Map<Instant, EnergyInterval> deduplicated = new LinkedHashMap<>();
        boolean anyFailed = false;

        Instant cursor = from;
        while (cursor.isBefore(to)) {
            Instant chunkEnd = cursor.plus(1, ChronoUnit.DAYS);
            if (chunkEnd.isAfter(to)) {
                chunkEnd = to;
            }
            try {
                List<EnergyInterval> chunk = fetchRange(cursor, chunkEnd);
                if (chunk.isEmpty()) {
                    anyFailed = true;
                }
                for (EnergyInterval interval : chunk) {
                    deduplicated.putIfAbsent(interval.from(), interval);
                }
            } catch (RestClientException ex) {
                anyFailed = true;
                log.warn("Chunk Carbon Intensity fetch failed for {} to {}: {}", cursor, chunkEnd, ex.getMessage());
            }
            cursor = chunkEnd;
        }

        List<EnergyInterval> sorted = deduplicated.values().stream()
                .sorted(Comparator.comparing(EnergyInterval::from))
                .toList();
        return new ChunkFetchOutcome(sorted, anyFailed);
    }

    private List<EnergyInterval> fetchRange(Instant from, Instant to) {
        String fromStr = ISO_MINUTE_UTC.format(from);
        String toStr = ISO_MINUTE_UTC.format(to);

        CarbonIntensityResponse response = carbonIntensityRestClient.get()
                .uri("/generation/" + fromStr + "/" + toStr)
                .retrieve()
                .body(CarbonIntensityResponse.class);

        if (response == null || response.data() == null) {
            return List.of();
        }

        Map<Instant, EnergyInterval> unique = new LinkedHashMap<>();
        for (CarbonIntensityResponse.GenerationInterval raw : response.data()) {
            if (raw.from() == null || raw.to() == null || raw.generationmix() == null) {
                continue;
            }
            Instant slotFrom = OffsetDateTime.parse(raw.from()).toInstant();
            Instant slotTo = OffsetDateTime.parse(raw.to()).toInstant();
            Map<String, Double> mix = new LinkedHashMap<>();
            for (CarbonIntensityResponse.FuelShare share : raw.generationmix()) {
                if (share.fuel() != null) {
                    mix.put(share.fuel().toLowerCase(), share.perc());
                }
            }
            unique.putIfAbsent(slotFrom, new EnergyInterval(slotFrom, slotTo, mix));
        }

        return unique.values().stream()
                .sorted(Comparator.comparing(EnergyInterval::from))
                .toList();
    }

    private void storeCache(String key, FetchResult result, Instant now, long ttlSeconds) {
        if (ttlSeconds > 0) {
            cache.put(key, new CacheEntry(result.intervals(), result.status(), result.notice(), now));
        }
    }
}
