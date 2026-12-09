package org.example.backend.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.backend.charger.entity.Charger;
import org.example.backend.charger.repository.ChargerRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final ChargerRepository chargerRepository;

    @Override
    @Transactional
    public void run(String... args) {
        List<Charger> seedChargers = List.of(
                Charger.builder()
                        .code("EV-HUB-01")
                        .name("Codibly Green Hub Alpha")
                        .location("Kraków · Zabłocie 43a (Bay A1)")
                        .maxPowerKw(150)
                        .connectorType("CCS2")
                        .build(),
                Charger.builder()
                        .code("EV-HUB-02")
                        .name("Codibly Green Hub Beta")
                        .location("Kraków · Zabłocie 43a (Bay A2)")
                        .maxPowerKw(50)
                        .connectorType("CCS2 / CHAdeMO")
                        .build(),
                Charger.builder()
                        .code("EV-SOLAR-03")
                        .name("Thames Solar Canopy")
                        .location("London · Canary Wharf North (Level P1)")
                        .maxPowerKw(22)
                        .connectorType("Type 2 AC")
                        .build(),
                Charger.builder()
                        .code("EV-WIND-04")
                        .name("North Sea Grid Ultra")
                        .location("Edinburgh · Leith Docklands (Bay B4)")
                        .maxPowerKw(300)
                        .connectorType("CCS2 Ultra")
                        .build()
        );

        int inserted = 0;
        for (Charger seed : seedChargers) {
            if (chargerRepository.findByCode(seed.getCode()).isEmpty()) {
                chargerRepository.save(seed);
                inserted++;
            }
        }
        if (inserted > 0) {
            log.info("Seeded {} EV chargers into database", inserted);
        }
    }
}
