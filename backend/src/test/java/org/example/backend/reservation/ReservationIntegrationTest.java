package org.example.backend.reservation;

import org.example.backend.charger.entity.Charger;
import org.example.backend.charger.repository.ChargerRepository;
import org.example.backend.reservation.repository.ReservationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
class ReservationIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private ChargerRepository chargerRepository;

    @Autowired
    private ReservationRepository reservationRepository;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
        reservationRepository.deleteAll();
    }

    @Test
    void seedsAtLeastThreeChargersAndReturnsThemViaApi() throws Exception {
        mockMvc.perform(get("/api/chargers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(3)))
                .andExpect(jsonPath("$[0].code").exists())
                .andExpect(jsonPath("$[0].location").exists());
    }

    @Test
    void enforcesOverlapValidationAdjacentBookingsDifferentChargersAndCancellation() throws Exception {
        List<Charger> chargers = chargerRepository.findAllByOrderByCodeAsc();
        assertThat(chargers.size()).isGreaterThanOrEqualTo(2);
        Charger chargerA = chargers.get(0);
        Charger chargerB = chargers.get(1);

        Instant futureStart = Instant.now().plus(4, ChronoUnit.HOURS).truncatedTo(ChronoUnit.HOURS);

        // 1. Create booking on Charger A: [futureStart, futureStart + 2h)
        String createBody = """
                {
                  "chargerId": "%s",
                  "startTime": "%s",
                  "durationHours": 2,
                  "driverName": "Anna Kowalska",
                  "vehicleLabel": "Tesla Model 3"
                }
                """.formatted(chargerA.getId(), futureStart);

        MvcResult created = mockMvc.perform(post("/api/reservations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.chargerCode").value(chargerA.getCode()))
                .andExpect(jsonPath("$.durationHours").value(2))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andReturn();

        String reservationId = extractJsonField(created.getResponse().getContentAsString(), "id");

        // 2. Overlapping booking on Charger A (+1h for 2h) -> 409 Conflict
        String overlapBody = """
                {
                  "chargerId": "%s",
                  "startTime": "%s",
                  "durationHours": 2
                }
                """.formatted(chargerA.getId(), futureStart.plus(1, ChronoUnit.HOURS));

        mockMvc.perform(post("/api/reservations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(overlapBody))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("RESERVATION_CONFLICT"));

        // 3. Back-to-back touching booking on Charger A (+2h for 1h) -> 201 Created
        String adjacentBody = """
                {
                  "chargerId": "%s",
                  "startTime": "%s",
                  "durationHours": 1
                }
                """.formatted(chargerA.getId(), futureStart.plus(2, ChronoUnit.HOURS));

        mockMvc.perform(post("/api/reservations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(adjacentBody))
                .andExpect(status().isCreated());

        // 4. Simultaneous booking on Charger B at same startTime -> 201 Created
        String otherChargerBody = """
                {
                  "chargerId": "%s",
                  "startTime": "%s",
                  "durationHours": 2
                }
                """.formatted(chargerB.getId(), futureStart);

        mockMvc.perform(post("/api/reservations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(otherChargerBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.chargerCode").value(chargerB.getCode()));

        // 5. Cancel first booking on Charger A -> frees the slot for re-booking
        mockMvc.perform(delete("/api/reservations/{id}", reservationId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        mockMvc.perform(post("/api/reservations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isCreated());
    }

    @Test
    void rejectsPastStartTimeAndInvalidDuration() throws Exception {
        Charger charger = chargerRepository.findAllByOrderByCodeAsc().getFirst();
        Instant past = Instant.now().minus(1, ChronoUnit.HOURS);

        String pastBody = """
                {
                  "chargerId": "%s",
                  "startTime": "%s",
                  "durationHours": 2
                }
                """.formatted(charger.getId(), past);

        mockMvc.perform(post("/api/reservations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(pastBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("PAST_RESERVATION"));

        Instant future = Instant.now().plus(2, ChronoUnit.HOURS);
        String invalidDurationBody = """
                {
                  "chargerId": "%s",
                  "startTime": "%s",
                  "durationHours": 7
                }
                """.formatted(charger.getId(), future);

        mockMvc.perform(post("/api/reservations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidDurationBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    private String extractJsonField(String json, String fieldName) {
        Matcher matcher = Pattern.compile("\"" + fieldName + "\":\"([^\"]+)\"").matcher(json);
        assertThat(matcher.find()).isTrue();
        return matcher.group(1);
    }
}
