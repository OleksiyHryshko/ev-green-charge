package org.example.backend.energy.client.dto;

import java.util.List;

public record CarbonIntensityResponse(List<GenerationInterval> data) {

    public record GenerationInterval(
            String from,
            String to,
            List<FuelShare> generationmix
    ) {}

    public record FuelShare(
            String fuel,
            double perc
    ) {}
}
