package org.example.backend.energy.controller;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.example.backend.energy.dto.EnergyMixResponseDto;
import org.example.backend.energy.dto.OptimalWindowResponseDto;
import org.example.backend.energy.service.EnergyMixService;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/energy")
@RequiredArgsConstructor
public class EnergyController {

    private final EnergyMixService energyMixService;

    @GetMapping("/mix")
    public EnergyMixResponseDto getEnergyMix() {
        return energyMixService.getThreeDayEnergyMix();
    }

    @GetMapping("/optimal-window")
    public OptimalWindowResponseDto getOptimalWindow(
            @RequestParam(defaultValue = "2")
            @Min(value = 1, message = "Charging duration must be at least 1 hour")
            @Max(value = 6, message = "Charging duration cannot exceed 6 hours")
            int hours
    ) {
        return energyMixService.findOptimalChargingWindow(hours);
    }
}
