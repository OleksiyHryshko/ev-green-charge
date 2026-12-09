package org.example.backend.common.exception;

import org.springframework.http.HttpStatus;

public class ReservationConflictException extends ApiException {

    public ReservationConflictException(String message) {
        super(HttpStatus.CONFLICT, "RESERVATION_CONFLICT", message);
    }
}
