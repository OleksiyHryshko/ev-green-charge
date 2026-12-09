package org.example.backend.charger.dto;

import org.example.backend.charger.entity.Charger;

import java.util.UUID;

public record ChargerDto(
        UUID id,
        String code,
        String name,
        String location,
        int maxPowerKw,
        String connectorType
) {
    public static ChargerDto from(Charger charger) {
        return new ChargerDto(
                charger.getId(),
                charger.getCode(),
                charger.getName(),
                charger.getLocation(),
                charger.getMaxPowerKw(),
                charger.getConnectorType()
        );
    }
}
