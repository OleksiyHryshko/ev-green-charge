package org.example.backend.charger.repository;

import jakarta.persistence.LockModeType;
import org.example.backend.charger.entity.Charger;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ChargerRepository extends JpaRepository<Charger, UUID> {

    List<Charger> findAllByOrderByCodeAsc();

    Optional<Charger> findByCode(String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM Charger c WHERE c.id = :id")
    Optional<Charger> findByIdForUpdate(@Param("id") UUID id);
}
