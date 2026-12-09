package org.example.backend.energy.dto;

import java.time.Instant;
import java.util.List;

public record OptimalWindowResponseDto(
        int durationHours,
        Instant startTime,
        Instant endTime,
        double averageCleanEnergyPercentage,
        int intervalCount,
        List<CleanSlotDto> slots,
        Instant searchWindowStart,
        Instant searchWindowEnd,
        boolean partialData,
        String sourceStatus,
        String notice
) {}
