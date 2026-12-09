package org.example.backend.charger.service;

import lombok.RequiredArgsConstructor;
import org.example.backend.charger.dto.ChargerDto;
import org.example.backend.charger.repository.ChargerRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ChargerService {

    private final ChargerRepository chargerRepository;

    @Transactional(readOnly = true)
    public List<ChargerDto> getAllChargers() {
        return chargerRepository.findAllByOrderByCodeAsc().stream()
                .map(ChargerDto::from)
                .toList();
    }
}
