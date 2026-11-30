package com.expenseshield.policy.service;

import com.expenseshield.policy.domain.ExpenseCategory;
import com.expenseshield.policy.domain.PolicyRule;
import com.expenseshield.policy.repository.PolicyRuleRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class PolicyService {

    private final PolicyRuleRepository repository;

    public PolicyService(PolicyRuleRepository repository) {
        this.repository = repository;
    }

    public List<PolicyRule> listRules() {
        return repository.findAll();
    }

    public Optional<PolicyRule> getRule(UUID id) {
        return repository.findById(id);
    }

    public PolicyRule createOrUpdate(ExpenseCategory category, BigDecimal maxAmountInr, boolean active) {
        var existing = repository.findActiveByCategory(category);
        var id = existing.map(PolicyRule::id).orElse(UUID.randomUUID());
        var rule = new PolicyRule(id, category, maxAmountInr, active, null, null);
        return repository.save(rule);
    }

    public void deleteRule(UUID id) {
        repository.deleteById(id);
    }

    public EvaluationResult evaluate(String category, BigDecimal amountInr, String receiptReference) {
        ExpenseCategory cat;
        try {
            cat = ExpenseCategory.valueOf(category);
        } catch (IllegalArgumentException e) {
            return new EvaluationResult("REJECTED", "Unknown category: " + category);
        }

        var ruleOpt = repository.findActiveByCategory(cat);
        if (ruleOpt.isEmpty()) {
            return new EvaluationResult("REJECTED", "No active policy rule for category: " + category);
        }

        var rule = ruleOpt.get();
        if (amountInr.compareTo(rule.maxAmountInr()) > 0) {
            return new EvaluationResult("FLAGGED",
                    "Amount %.2f INR exceeds limit of %.2f INR for %s".formatted(
                            amountInr, rule.maxAmountInr(), category));
        }

        return new EvaluationResult("ELIGIBLE", "");
    }

    public record EvaluationResult(String outcome, String reason) {}
}
