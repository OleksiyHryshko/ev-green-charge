package org.example.backend.energy.dto;

import java.time.Instant;
import java.util.Map;

public record CleanSlotDto(
        Instant from,
        Instant to,
        double cleanEnergyPercentage,
        Map<String, Double> fuelMix
) {}
