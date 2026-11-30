package com.expenseshield.expense.service;

import com.expenseshield.expense.domain.Expense;
import com.expenseshield.expense.domain.ExpenseCategory;
import com.expenseshield.expense.domain.ExpenseStatus;
import com.expenseshield.expense.grpc.PolicyGrpcClient;
import com.expenseshield.expense.messaging.ExpenseEventPublisher;
import com.expenseshield.expense.repository.ExpenseRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class ExpenseService {

    private final ExpenseRepository repository;
    private final PolicyGrpcClient policyClient;
    private final ExpenseEventPublisher eventPublisher;

    public ExpenseService(ExpenseRepository repository, PolicyGrpcClient policyClient,
                          ExpenseEventPublisher eventPublisher) {
        this.repository = repository;
        this.policyClient = policyClient;
        this.eventPublisher = eventPublisher;
    }

    public List<Expense> listAll() {
        return repository.findAll();
    }

    public List<Expense> listByEmployee(String employeeId) {
        return repository.findByEmployeeId(employeeId);
    }

    public Optional<Expense> get(UUID id) {
        return repository.findById(id);
    }

    public Expense createDraft(String employeeId, ExpenseCategory category,
                               BigDecimal amountInr, String description, String receiptReference) {
        var draft = new Expense(
                UUID.randomUUID(), employeeId, category, amountInr,
                description, receiptReference,
                ExpenseStatus.DRAFT, null, null, null, null, null
        );
        return repository.insert(draft);
    }

    public Expense updateDraft(UUID id, ExpenseCategory category, BigDecimal amountInr,
                               String description, String receiptReference) {
        var existing = repository.findById(id)
                .orElseThrow(() -> new ExpenseNotFoundException(id));

        if (existing.status() != ExpenseStatus.DRAFT) {
            throw new IllegalStateException("Only DRAFT expenses can be edited");
        }

        var updated = new Expense(
                existing.id(), existing.employeeId(), category, amountInr,
                description, receiptReference,
                ExpenseStatus.DRAFT, null, null, null, existing.createdAt(), null
        );
        return repository.update(updated);
    }

    public void deleteDraft(UUID id) {
        var existing = repository.findById(id)
                .orElseThrow(() -> new ExpenseNotFoundException(id));

        if (existing.status() != ExpenseStatus.DRAFT) {
            throw new IllegalStateException("Only DRAFT expenses can be deleted");
        }
        repository.deleteById(id);
    }

    public Expense submit(UUID id) {
        var existing = repository.findById(id)
                .orElseThrow(() -> new ExpenseNotFoundException(id));

        if (existing.status() != ExpenseStatus.DRAFT) {
            throw new IllegalStateException("Only DRAFT expenses can be submitted");
        }

        // Duplicate receipt detection
        if (repository.existsByEmployeeIdAndReceiptReference(
                existing.employeeId(), existing.receiptReference(), id)) {
            var rejected = new Expense(
                    existing.id(), existing.employeeId(), existing.category(), existing.amountInr(),
                    existing.description(), existing.receiptReference(),
                    ExpenseStatus.REJECTED, "REJECTED", "Duplicate receipt reference",
                    Instant.now(), existing.createdAt(), null
            );
            return repository.update(rejected);
        }

        // Policy evaluation via gRPC (with circuit breaker)
        var evaluation = policyClient.evaluate(
                existing.id(), existing.employeeId(),
                existing.category().name(), existing.amountInr(), existing.receiptReference()
        );

        if ("UNAVAILABLE".equals(evaluation.outcome())) {
            throw new PolicyUnavailableException(evaluation.reason());
        }

        var nextStatus = switch (evaluation.outcome()) {
            case "ELIGIBLE" -> ExpenseStatus.PENDING_APPROVAL;
            case "FLAGGED"  -> ExpenseStatus.FLAGGED;
            default         -> ExpenseStatus.REJECTED;
        };

        var submitted = new Expense(
                existing.id(), existing.employeeId(), existing.category(), existing.amountInr(),
                existing.description(), existing.receiptReference(),
                nextStatus, evaluation.outcome(), evaluation.reason(),
                Instant.now(), existing.createdAt(), null
        );
        var saved = repository.update(submitted);

        // Publish event for Approval Service to consume
        eventPublisher.publishExpenseSubmitted(saved);

        return saved;
    }

    // Called by Approval Service via REST callback
    public Expense applyDecision(UUID id, String decision) {
        var existing = repository.findById(id)
                .orElseThrow(() -> new ExpenseNotFoundException(id));

        var nextStatus = switch (decision.toUpperCase()) {
            case "APPROVED"  -> ExpenseStatus.APPROVED;
            case "REJECTED"  -> ExpenseStatus.REJECTED;
            case "REIMBURSED" -> ExpenseStatus.REIMBURSED;
            default -> throw new IllegalArgumentException("Unknown decision: " + decision);
        };

        var updated = new Expense(
                existing.id(), existing.employeeId(), existing.category(), existing.amountInr(),
                existing.description(), existing.receiptReference(),
                nextStatus, existing.policyOutcome(), existing.policyViolationReason(),
                existing.submittedAt(), existing.createdAt(), null
        );
        var saved = repository.update(updated);
        eventPublisher.publishExpenseStatusUpdated(saved);
        return saved;
    }

    public static class ExpenseNotFoundException extends RuntimeException {
        public ExpenseNotFoundException(UUID id) {
            super("Expense not found: " + id);
        }
    }

    public static class PolicyUnavailableException extends RuntimeException {
        public PolicyUnavailableException(String msg) {
            super(msg);
        }
    }
}
