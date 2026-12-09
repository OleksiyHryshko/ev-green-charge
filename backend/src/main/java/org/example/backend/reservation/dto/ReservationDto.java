package org.example.backend.reservation.dto;

import org.example.backend.charger.dto.ChargerDto;
import org.example.backend.reservation.entity.Reservation;
import org.example.backend.reservation.entity.ReservationStatus;

import java.time.Instant;
import java.util.UUID;

public record ReservationDto(
        UUID id,
        UUID chargerId,
        String chargerCode,
        String chargerName,
        String chargerLocation,
        int chargerMaxPowerKw,
        String chargerConnectorType,
        Instant startTime,
        Instant endTime,
        int durationHours,
        String driverName,
        String vehicleLabel,
        String notes,
        ReservationStatus status,
        Instant createdAt,
        Instant cancelledAt
) {
    public static ReservationDto from(Reservation r) {
        ChargerDto c = ChargerDto.from(r.getCharger());
        return new ReservationDto(
                r.getId(),
                c.id(),
                c.code(),
                c.name(),
                c.location(),
                c.maxPowerKw(),
                c.connectorType(),
                r.getStartTime(),
                r.getEndTime(),
                r.getDurationHours(),
                r.getDriverName(),
                r.getVehicleLabel(),
                r.getNotes(),
                r.getStatus(),
                r.getCreatedAt(),
                r.getCancelledAt()
        );
    }
}
