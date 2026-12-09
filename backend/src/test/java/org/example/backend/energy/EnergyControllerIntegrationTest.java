package org.example.backend.energy;

import org.example.backend.energy.client.CarbonIntensityClient;
import org.example.backend.energy.client.CarbonIntensityClient.EnergyInterval;
import org.example.backend.energy.client.CarbonIntensityClient.FetchResult;
import org.example.backend.energy.client.CarbonIntensityClient.FetchStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
class EnergyControllerIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    @MockitoBean
    private CarbonIntensityClient carbonIntensityClient;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void returnsThreeDayMixAndOptimalWindowViaHttpEndpoints() throws Exception {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        List<EnergyInterval> intervals = new ArrayList<>();
        for (int day = 0; day < 3; day++) {
            Instant cursor = today.plusDays(day).atStartOfDay().toInstant(ZoneOffset.UTC);
            double cleanWind = day == 2 ? 70.0 : 35.0;
            for (int slot = 0; slot < 48; slot++) {
                Instant next = cursor.plus(30, ChronoUnit.MINUTES);
                intervals.add(new EnergyInterval(cursor, next, Map.of("wind", cleanWind, "gas", 100.0 - cleanWind)));
                cursor = next;
            }
        }

        when(carbonIntensityClient.fetchGenerationMix(any(), any()))
                .thenReturn(new FetchResult(intervals, FetchStatus.LIVE, null));

        mockMvc.perform(get("/api/energy/mix"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.days.length()").value(3))
                .andExpect(jsonPath("$.cleanestDate").value(today.plusDays(2).toString()))
                .andExpect(jsonPath("$.sourceStatus").value("LIVE"));

        mockMvc.perform(get("/api/energy/optimal-window").param("hours", "3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.durationHours").value(3))
                .andExpect(jsonPath("$.intervalCount").value(6))
                .andExpect(jsonPath("$.averageCleanEnergyPercentage").value(70.0));

        mockMvc.perform(get("/api/energy/optimal-window").param("hours", "8"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }
}
