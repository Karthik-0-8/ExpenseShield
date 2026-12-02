package com.expenseshield.reimbursement.repository;

import com.expenseshield.reimbursement.domain.Reimbursement;
import com.expenseshield.reimbursement.domain.ReimbursementStatus;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class ReimbursementRepository {

    private final NamedParameterJdbcTemplate jdbc;

    public ReimbursementRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private static final RowMapper<Reimbursement> ROW_MAPPER = (rs, row) -> new Reimbursement(
            UUID.fromString(rs.getString("id")),
            UUID.fromString(rs.getString("expense_id")),
            rs.getString("employee_id"),
            rs.getBigDecimal("amount_inr"),
            rs.getString("payment_reference"),
            ReimbursementStatus.valueOf(rs.getString("status")),
            rs.getString("approval_id") != null ? UUID.fromString(rs.getString("approval_id")) : null,
            rs.getTimestamp("created_at").toInstant(),
            rs.getTimestamp("processed_at") != null ? rs.getTimestamp("processed_at").toInstant() : null
    );

    public List<Reimbursement> findAll() {
        return jdbc.query("SELECT * FROM reimbursements ORDER BY created_at DESC", ROW_MAPPER);
    }

    public Optional<Reimbursement> findById(UUID id) {
        var results = jdbc.query("SELECT * FROM reimbursements WHERE id = :id",
                new MapSqlParameterSource("id", id), ROW_MAPPER);
        return results.isEmpty() ? Optional.empty() : Optional.of(results.get(0));
    }

    public Optional<Reimbursement> findByExpenseId(UUID expenseId) {
        var results = jdbc.query("SELECT * FROM reimbursements WHERE expense_id = :expenseId",
                new MapSqlParameterSource("expenseId", expenseId), ROW_MAPPER);
        return results.isEmpty() ? Optional.empty() : Optional.of(results.get(0));
    }

    public boolean existsByExpenseId(UUID expenseId) {
        var count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM reimbursements WHERE expense_id = :expenseId",
                new MapSqlParameterSource("expenseId", expenseId), Integer.class);
        return count != null && count > 0;
    }

    public Reimbursement insert(Reimbursement r) {
        jdbc.update("""
                INSERT INTO reimbursements (id, expense_id, employee_id, amount_inr,
                                            payment_reference, status, approval_id,
                                            created_at, processed_at)
                VALUES (:id, :expenseId, :empId, :amount,
                        :paymentRef, :status, :approvalId,
                        now(), :processedAt)
                """, params(r));
        return findById(r.id()).orElseThrow();
    }

    public Reimbursement update(Reimbursement r) {
        jdbc.update("""
                UPDATE reimbursements SET
                    status = :status,
                    processed_at = :processedAt
                WHERE id = :id
                """, params(r));
        return findById(r.id()).orElseThrow();
    }

    private MapSqlParameterSource params(Reimbursement r) {
        return new MapSqlParameterSource()
                .addValue("id", r.id())
                .addValue("expenseId", r.expenseId())
                .addValue("empId", r.employeeId())
                .addValue("amount", r.amountInr())
                .addValue("paymentRef", r.paymentReference())
                .addValue("status", r.status().name())
                .addValue("approvalId", r.approvalId())
                .addValue("processedAt", r.processedAt() != null
                        ? java.sql.Timestamp.from(r.processedAt()) : null);
    }
}
