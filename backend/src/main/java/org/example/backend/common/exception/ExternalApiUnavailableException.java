package org.example.backend.common.exception;

import org.springframework.http.HttpStatus;

public class ExternalApiUnavailableException extends ApiException {

    public ExternalApiUnavailableException(String message) {
        super(HttpStatus.SERVICE_UNAVAILABLE, "EXTERNAL_API_UNAVAILABLE", message);
    }
}
