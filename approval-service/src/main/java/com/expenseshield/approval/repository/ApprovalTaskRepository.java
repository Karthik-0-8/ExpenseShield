package com.expenseshield.approval.repository;

import com.expenseshield.approval.domain.ApprovalStatus;
import com.expenseshield.approval.domain.ApprovalTask;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class ApprovalTaskRepository {

    private final NamedParameterJdbcTemplate jdbc;

    public ApprovalTaskRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private static final RowMapper<ApprovalTask> ROW_MAPPER = (rs, row) -> new ApprovalTask(
            UUID.fromString(rs.getString("id")),
            UUID.fromString(rs.getString("expense_id")),
            rs.getString("employee_id"),
            rs.getString("category"),
            rs.getBigDecimal("amount_inr"),
            rs.getString("policy_outcome"),
            rs.getString("policy_violation_reason"),
            ApprovalStatus.valueOf(rs.getString("status")),
            rs.getString("reviewer_comment"),
            rs.getTimestamp("created_at").toInstant(),
            rs.getTimestamp("decided_at") != null ? rs.getTimestamp("decided_at").toInstant() : null
    );

    public List<ApprovalTask> findAll() {
        return jdbc.query("SELECT * FROM approval_tasks ORDER BY created_at DESC", ROW_MAPPER);
    }

    public Optional<ApprovalTask> findById(UUID id) {
        var results = jdbc.query("SELECT * FROM approval_tasks WHERE id = :id",
                new MapSqlParameterSource("id", id), ROW_MAPPER);
        return results.isEmpty() ? Optional.empty() : Optional.of(results.get(0));
    }

    public Optional<ApprovalTask> findByExpenseId(UUID expenseId) {
        var results = jdbc.query("SELECT * FROM approval_tasks WHERE expense_id = :expenseId",
                new MapSqlParameterSource("expenseId", expenseId), ROW_MAPPER);
        return results.isEmpty() ? Optional.empty() : Optional.of(results.get(0));
    }

    public boolean existsByExpenseId(UUID expenseId) {
        var count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM approval_tasks WHERE expense_id = :expenseId",
                new MapSqlParameterSource("expenseId", expenseId), Integer.class);
        return count != null && count > 0;
    }

    public ApprovalTask insert(ApprovalTask t) {
        jdbc.update("""
                INSERT INTO approval_tasks (id, expense_id, employee_id, category, amount_inr,
                                            policy_outcome, policy_violation_reason, status,
                                            reviewer_comment, created_at, decided_at)
                VALUES (:id, :expenseId, :empId, :category, :amount,
                        :policyOutcome, :reason, :status,
                        :comment, now(), :decidedAt)
                """, params(t));
        return findById(t.id()).orElseThrow();
    }

    public ApprovalTask update(ApprovalTask t) {
        jdbc.update("""
                UPDATE approval_tasks SET
                    status = :status,
                    reviewer_comment = :comment,
                    decided_at = :decidedAt
                WHERE id = :id
                """, params(t));
        return findById(t.id()).orElseThrow();
    }

    private MapSqlParameterSource params(ApprovalTask t) {
        return new MapSqlParameterSource()
                .addValue("id", t.id())
                .addValue("expenseId", t.expenseId())
                .addValue("empId", t.employeeId())
                .addValue("category", t.category())
                .addValue("amount", t.amountInr())
                .addValue("policyOutcome", t.policyOutcome())
                .addValue("reason", t.policyViolationReason())
                .addValue("status", t.status().name())
                .addValue("comment", t.reviewerComment())
                .addValue("decidedAt", t.decidedAt() != null
                        ? java.sql.Timestamp.from(t.decidedAt()) : null);
    }
}
