package org.example.backend.reservation.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public record CreateReservationRequest(
        @NotNull(message = "Charger ID is required")
        UUID chargerId,

        @NotNull(message = "Start time is required")
        Instant startTime,

        @NotNull(message = "Duration is required")
        @Min(value = 1, message = "Reservation duration must be at least 1 hour")
        @Max(value = 6, message = "Reservation duration cannot exceed 6 hours")
        Integer durationHours,

        @Size(max = 100, message = "Driver name must be at most 100 characters")
        String driverName,

        @Size(max = 100, message = "Vehicle label must be at most 100 characters")
        String vehicleLabel,

        @Size(max = 300, message = "Notes must be at most 300 characters")
        String notes
) {}
