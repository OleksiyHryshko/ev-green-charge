package org.example.backend.energy.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record EnergyMixResponseDto(
        Instant generatedAt,
        String timezone,
        List<String> cleanFuels,
        LocalDate cleanestDate,
        List<DailyEnergyMixDto> days,
        List<CleanSlotDto> slots,
        String sourceStatus,
        String notice
) {}
