package org.example.backend.energy.client;

import org.example.backend.common.exception.ExternalApiUnavailableException;
import org.example.backend.config.AppProperties;
import org.example.backend.energy.client.CarbonIntensityClient.FetchResult;
import org.example.backend.energy.client.CarbonIntensityClient.FetchStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class HttpCarbonIntensityClientTest {

    private MockRestServiceServer server;
    private HttpCarbonIntensityClient client;
    private AppProperties props;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://api.carbonintensity.org.uk");
        server = MockRestServiceServer.bindTo(builder).build();

        props = new AppProperties();
        props.getCarbonIntensity().setCacheTtlSeconds(300);

        Clock fixedClock = Clock.fixed(Instant.parse("2026-12-09T12:00:00Z"), ZoneOffset.UTC);
        client = new HttpCarbonIntensityClient(builder.build(), props, fixedClock);
    }

    @Test
    void parsesShortIsoTimestampsWithoutSecondsAndCachesResult() {
        String json = """
                {
                  "data": [
                    {
                      "from": "2026-12-09T00:00Z",
                      "to": "2026-12-09T00:30Z",
                      "generationmix": [
                        { "fuel": "wind", "perc": 42.5 },
                        { "fuel": "solar", "perc": 0.0 },
                        { "fuel": "gas", "perc": 57.5 }
                      ]
                    }
                  ]
                }
                """;

        server.expect(requestTo("https://api.carbonintensity.org.uk/generation/2026-12-09T00:00Z/2026-12-10T00:00Z"))
                .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));

        Instant from = Instant.parse("2026-12-09T00:00:00Z");
        Instant to = Instant.parse("2026-12-10T00:00:00Z");

        FetchResult result = client.fetchGenerationMix(from, to);

        assertThat(result.status()).isEqualTo(FetchStatus.LIVE);
        assertThat(result.intervals()).hasSize(1);
        assertThat(result.intervals().getFirst().from()).isEqualTo(Instant.parse("2026-12-09T00:00:00Z"));
        assertThat(result.intervals().getFirst().fuelMix().get("wind")).isEqualTo(42.5);

        // Second call within TTL hits cache without calling server again
        FetchResult cached = client.fetchGenerationMix(from, to);
        assertThat(cached.intervals()).hasSize(1);
        server.verify();
    }

    @Test
    void fallsBackToDailyChunksWhenFullRangeFails() {
        String day1Json = """
                {
                  "data": [
                    {
                      "from": "2026-12-09T00:00Z",
                      "to": "2026-12-09T00:30Z",
                      "generationmix": [ { "fuel": "wind", "perc": 50.0 } ]
                    }
                  ]
                }
                """;

        server.expect(requestTo("https://api.carbonintensity.org.uk/generation/2026-12-09T00:00Z/2026-12-11T00:00Z"))
                .andRespond(withServerError());
        server.expect(requestTo("https://api.carbonintensity.org.uk/generation/2026-12-09T00:00Z/2026-12-10T00:00Z"))
                .andRespond(withSuccess(day1Json, MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://api.carbonintensity.org.uk/generation/2026-12-10T00:00Z/2026-12-11T00:00Z"))
                .andRespond(withServerError());

        FetchResult result = client.fetchGenerationMix(
                Instant.parse("2026-12-09T00:00:00Z"),
                Instant.parse("2026-12-11T00:00:00Z")
        );

        assertThat(result.status()).isEqualTo(FetchStatus.PARTIAL);
        assertThat(result.intervals()).hasSize(1);
        assertThat(result.notice()).contains("partial data");
        server.verify();
    }

    @Test
    void throwsExternalApiUnavailableWhenAllRequestsFailWithoutCache() {
        props.getCarbonIntensity().setCacheTtlSeconds(0);
        server.expect(requestTo("https://api.carbonintensity.org.uk/generation/2026-12-09T00:00Z/2026-12-10T00:00Z"))
                .andRespond(withServerError());
        server.expect(requestTo("https://api.carbonintensity.org.uk/generation/2026-12-09T00:00Z/2026-12-10T00:00Z"))
                .andRespond(withServerError());

        assertThatThrownBy(() -> client.fetchGenerationMix(
                Instant.parse("2026-12-09T00:00:00Z"),
                Instant.parse("2026-12-10T00:00:00Z")
        )).isInstanceOf(ExternalApiUnavailableException.class);
    }
}
