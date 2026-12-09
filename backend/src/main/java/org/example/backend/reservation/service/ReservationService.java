package org.example.backend.reservation.service;

import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.example.backend.charger.entity.Charger;
import org.example.backend.charger.repository.ChargerRepository;
import org.example.backend.common.exception.InvalidBookingException;
import org.example.backend.common.exception.ReservationConflictException;
import org.example.backend.common.exception.ResourceNotFoundException;
import org.example.backend.reservation.dto.CreateReservationRequest;
import org.example.backend.reservation.dto.ReservationDto;
import org.example.backend.reservation.entity.Reservation;
import org.example.backend.reservation.entity.ReservationStatus;
import org.example.backend.reservation.repository.ReservationRepository;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReservationService {

    private final ReservationRepository reservationRepository;
    private final ChargerRepository chargerRepository;
    private final Clock clock;

    @Transactional
    public ReservationDto createReservation(CreateReservationRequest request) {
        Instant now = Instant.now(clock);
        Instant startTime = request.startTime();
        int durationHours = request.durationHours();

        if (startTime.isBefore(now)) {
            throw new InvalidBookingException(
                    "PAST_RESERVATION",
                    "Reservation cannot start in the past."
            );
        }
        if (durationHours < 1 || durationHours > 6) {
            throw new InvalidBookingException(
                    "INVALID_DURATION",
                    "Reservation duration must be between 1 and 6 full hours."
            );
        }

        Instant endTime = startTime.plus(durationHours, ChronoUnit.HOURS);

        Charger charger = chargerRepository.findByIdForUpdate(request.chargerId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "CHARGER_NOT_FOUND",
                        "Charger not found: " + request.chargerId()
                ));

        boolean overlaps = reservationRepository.existsOverlappingActiveReservation(
                charger.getId(),
                startTime,
                endTime
        );
        if (overlaps) {
            throw new ReservationConflictException(
                    "Charger " + charger.getCode() + " is already reserved for an overlapping time slot."
            );
        }

        String driverName = normalizeOrDefault(request.driverName(), "EV Driver");
        String vehicleLabel = normalizeNullable(request.vehicleLabel());
        String notes = normalizeNullable(request.notes());

        Reservation reservation = Reservation.builder()
                .charger(charger)
                .startTime(startTime)
                .endTime(endTime)
                .durationHours(durationHours)
                .driverName(driverName)
                .vehicleLabel(vehicleLabel)
                .notes(notes)
                .status(ReservationStatus.ACTIVE)
                .createdAt(now)
                .build();

        Reservation saved = reservationRepository.save(reservation);
        return ReservationDto.from(saved);
    }

    @Transactional(readOnly = true)
    public List<ReservationDto> getReservations(
            UUID chargerId,
            Instant from,
            Instant to,
            boolean includeCancelled
    ) {
        Specification<Reservation> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (chargerId != null) {
                predicates.add(cb.equal(root.get("charger").get("id"), chargerId));
            }
            if (!includeCancelled) {
                predicates.add(cb.equal(root.get("status"), ReservationStatus.ACTIVE));
            }
            if (from != null) {
                predicates.add(cb.greaterThan(root.get("endTime"), from));
            }
            if (to != null) {
                predicates.add(cb.lessThan(root.get("startTime"), to));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        return reservationRepository.findAll(spec, Sort.by(Sort.Direction.ASC, "startTime")).stream()
                .map(ReservationDto::from)
                .toList();
    }

    @Transactional
    public ReservationDto cancelReservation(UUID reservationId) {
        Reservation reservation = reservationRepository.findWithChargerById(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "RESERVATION_NOT_FOUND",
                        "Reservation not found: " + reservationId
                ));

        if (reservation.getStatus() == ReservationStatus.ACTIVE) {
            reservation.setStatus(ReservationStatus.CANCELLED);
            reservation.setCancelledAt(Instant.now(clock));
            reservation = reservationRepository.save(reservation);
        }

        return ReservationDto.from(reservation);
    }

    private String normalizeOrDefault(String value, String fallback) {
        String trimmed = normalizeNullable(value);
        return trimmed != null ? trimmed : fallback;
    }

    private String normalizeNullable(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
