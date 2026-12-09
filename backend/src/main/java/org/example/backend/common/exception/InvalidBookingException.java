package org.example.backend.common.exception;

import org.springframework.http.HttpStatus;

public class InvalidBookingException extends ApiException {

    public InvalidBookingException(String code, String message) {
        super(HttpStatus.BAD_REQUEST, code, message);
    }
}
