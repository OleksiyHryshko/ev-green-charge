package org.example.backend.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@Getter
@Setter
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private CarbonIntensity carbonIntensity = new CarbonIntensity();
    private Cors cors = new Cors();

    @Getter
    @Setter
    public static class CarbonIntensity {
        private String baseUrl = "https://api.carbonintensity.org.uk";
        private int connectTimeoutMs = 5000;
        private int readTimeoutMs = 8000;
        private long cacheTtlSeconds = 300;
    }

    @Getter
    @Setter
    public static class Cors {
        private List<String> allowedOrigins = List.of("http://localhost:5173", "http://127.0.0.1:5173");
    }
}
