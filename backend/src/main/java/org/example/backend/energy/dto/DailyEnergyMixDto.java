package org.example.backend.energy.dto;

import java.time.LocalDate;
import java.util.Map;

public record DailyEnergyMixDto(
        LocalDate date,
        int dayOffset,
        double cleanEnergyPercentage,
        Map<String, Double> averageMix,
        int intervalCount,
        int expectedIntervalCount,
        boolean partialData,
        boolean cleanestDay
) {}
