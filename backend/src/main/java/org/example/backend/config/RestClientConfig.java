package org.example.backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
public class RestClientConfig {

    @Bean
    public RestClient carbonIntensityRestClient(AppProperties appProperties) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(appProperties.getCarbonIntensity().getConnectTimeoutMs());
        requestFactory.setReadTimeout(appProperties.getCarbonIntensity().getReadTimeoutMs());

        return RestClient.builder()
                .baseUrl(appProperties.getCarbonIntensity().getBaseUrl())
                .requestFactory(requestFactory)
                .defaultHeader("Accept", "application/json")
                .build();
    }
}
