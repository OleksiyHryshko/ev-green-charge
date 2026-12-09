package org.example.backend.reservation.repository;

import org.example.backend.reservation.entity.Reservation;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Sort;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ReservationRepository extends JpaRepository<Reservation, UUID>, JpaSpecificationExecutor<Reservation> {

    @Query("""
            SELECT COUNT(r) > 0
            FROM Reservation r
            WHERE r.charger.id = :chargerId
              AND r.status = org.example.backend.reservation.entity.ReservationStatus.ACTIVE
              AND r.startTime < :endTime
              AND r.endTime > :startTime
            """)
    boolean existsOverlappingActiveReservation(
            @Param("chargerId") UUID chargerId,
            @Param("startTime") Instant startTime,
            @Param("endTime") Instant endTime
    );

    @Override
    @EntityGraph(attributePaths = "charger")
    List<Reservation> findAll(Specification<Reservation> spec, Sort sort);

    @EntityGraph(attributePaths = "charger")
    Optional<Reservation> findWithChargerById(UUID id);
}
