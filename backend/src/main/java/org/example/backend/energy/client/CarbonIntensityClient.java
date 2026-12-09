package org.example.backend.energy.client;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public interface CarbonIntensityClient {

    enum FetchStatus {
        LIVE,
        PARTIAL,
        CACHED_FALLBACK
    }

    record EnergyInterval(
            Instant from,
            Instant to,
            Map<String, Double> fuelMix
    ) {}

    record FetchResult(
            List<EnergyInterval> intervals,
            FetchStatus status,
            String notice
    ) {}

    FetchResult fetchGenerationMix(Instant from, Instant to);
}
