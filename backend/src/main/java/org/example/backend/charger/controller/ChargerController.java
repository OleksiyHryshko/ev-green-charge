package org.example.backend.charger.controller;

import lombok.RequiredArgsConstructor;
import org.example.backend.charger.dto.ChargerDto;
import org.example.backend.charger.service.ChargerService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/chargers")
@RequiredArgsConstructor
public class ChargerController {

    private final ChargerService chargerService;

    @GetMapping
    public List<ChargerDto> getChargers() {
        return chargerService.getAllChargers();
    }
}
