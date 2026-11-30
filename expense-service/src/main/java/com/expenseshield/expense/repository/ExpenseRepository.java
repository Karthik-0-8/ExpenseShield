package com.expenseshield.expense.repository;

import com.expenseshield.expense.domain.Expense;
import com.expenseshield.expense.domain.ExpenseCategory;
import com.expenseshield.expense.domain.ExpenseStatus;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class ExpenseRepository {

    private final NamedParameterJdbcTemplate jdbc;

    public ExpenseRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private static final RowMapper<Expense> ROW_MAPPER = (rs, row) -> new Expense(
            UUID.fromString(rs.getString("id")),
            rs.getString("employee_id"),
            ExpenseCategory.valueOf(rs.getString("category")),
            rs.getBigDecimal("amount_inr"),
            rs.getString("description"),
            rs.getString("receipt_reference"),
            ExpenseStatus.valueOf(rs.getString("status")),
            rs.getString("policy_outcome"),
            rs.getString("policy_violation_reason"),
            rs.getTimestamp("submitted_at") != null ? rs.getTimestamp("submitted_at").toInstant() : null,
            rs.getTimestamp("created_at").toInstant(),
            rs.getTimestamp("updated_at").toInstant()
    );

    public List<Expense> findAll() {
        return jdbc.query("SELECT * FROM expenses ORDER BY created_at DESC", ROW_MAPPER);
    }

    public List<Expense> findByEmployeeId(String employeeId) {
        return jdbc.query("SELECT * FROM expenses WHERE employee_id = :empId ORDER BY created_at DESC",
                new MapSqlParameterSource("empId", employeeId), ROW_MAPPER);
    }

    public Optional<Expense> findById(UUID id) {
        var results = jdbc.query("SELECT * FROM expenses WHERE id = :id",
                new MapSqlParameterSource("id", id), ROW_MAPPER);
        return results.isEmpty() ? Optional.empty() : Optional.of(results.get(0));
    }

    public boolean existsByEmployeeIdAndReceiptReference(String employeeId, String receiptReference, UUID excludeId) {
        var params = new MapSqlParameterSource()
                .addValue("empId", employeeId)
                .addValue("ref", receiptReference)
                .addValue("excludeId", excludeId);
        var count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM expenses WHERE employee_id = :empId AND receipt_reference = :ref AND id != :excludeId",
                params, Integer.class);
        return count != null && count > 0;
    }

    public Expense insert(Expense e) {
        jdbc.update("""
                INSERT INTO expenses (id, employee_id, category, amount_inr, description,
                                      receipt_reference, status, policy_outcome,
                                      policy_violation_reason, submitted_at, created_at, updated_at)
                VALUES (:id, :empId, :category, :amount, :desc,
                        :ref, :status, :policyOutcome,
                        :reason, :submittedAt, now(), now())
                """, params(e));
        return findById(e.id()).orElseThrow();
    }

    public Expense update(Expense e) {
        jdbc.update("""
                UPDATE expenses SET
                    employee_id = :empId, category = :category, amount_inr = :amount,
                    description = :desc, receipt_reference = :ref, status = :status,
                    policy_outcome = :policyOutcome, policy_violation_reason = :reason,
                    submitted_at = :submittedAt, updated_at = now()
                WHERE id = :id
                """, params(e));
        return findById(e.id()).orElseThrow();
    }

    public void deleteById(UUID id) {
        jdbc.update("DELETE FROM expenses WHERE id = :id",
                new MapSqlParameterSource("id", id));
    }

    private MapSqlParameterSource params(Expense e) {
        return new MapSqlParameterSource()
                .addValue("id", e.id())
                .addValue("empId", e.employeeId())
                .addValue("category", e.category().name())
                .addValue("amount", e.amountInr())
                .addValue("desc", e.description())
                .addValue("ref", e.receiptReference())
                .addValue("status", e.status().name())
                .addValue("policyOutcome", e.policyOutcome())
                .addValue("reason", e.policyViolationReason())
                .addValue("submittedAt", e.submittedAt() != null
                        ? java.sql.Timestamp.from(e.submittedAt()) : null);
    }
}
