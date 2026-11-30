package com.expenseshield.policy.repository;

import com.expenseshield.policy.domain.ExpenseCategory;
import com.expenseshield.policy.domain.PolicyRule;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class PolicyRuleRepository {

    private final NamedParameterJdbcTemplate jdbc;

    public PolicyRuleRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private static final RowMapper<PolicyRule> ROW_MAPPER = (rs, row) -> new PolicyRule(
            UUID.fromString(rs.getString("id")),
            ExpenseCategory.valueOf(rs.getString("category")),
            rs.getBigDecimal("max_amount_inr"),
            rs.getBoolean("active"),
            rs.getTimestamp("created_at").toInstant(),
            rs.getTimestamp("updated_at").toInstant()
    );

    public List<PolicyRule> findAll() {
        return jdbc.query("SELECT * FROM policy_rules ORDER BY category", ROW_MAPPER);
    }

    public Optional<PolicyRule> findById(UUID id) {
        var params = new MapSqlParameterSource("id", id.toString());
        var results = jdbc.query("SELECT * FROM policy_rules WHERE id = :id", params, ROW_MAPPER);
        return results.isEmpty() ? Optional.empty() : Optional.of(results.get(0));
    }

    public Optional<PolicyRule> findActiveByCategory(ExpenseCategory category) {
        var params = new MapSqlParameterSource("category", category.name());
        var results = jdbc.query(
                "SELECT * FROM policy_rules WHERE category = :category AND active = true LIMIT 1",
                params, ROW_MAPPER
        );
        return results.isEmpty() ? Optional.empty() : Optional.of(results.get(0));
    }

    public PolicyRule save(PolicyRule rule) {
        jdbc.update("""
                INSERT INTO policy_rules (id, category, max_amount_inr, active, created_at, updated_at)
                VALUES (:id, :category, :maxAmount, :active, now(), now())
                ON CONFLICT (id) DO UPDATE
                  SET category = :category, max_amount_inr = :maxAmount, active = :active, updated_at = now()
                """,
                new MapSqlParameterSource()
                        .addValue("id", rule.id().toString())
                        .addValue("category", rule.category().name())
                        .addValue("maxAmount", rule.maxAmountInr())
                        .addValue("active", rule.active())
        );
        return findById(rule.id()).orElseThrow();
    }

    public void deleteById(UUID id) {
        jdbc.update("DELETE FROM policy_rules WHERE id = :id",
                new MapSqlParameterSource("id", id.toString()));
    }
}
