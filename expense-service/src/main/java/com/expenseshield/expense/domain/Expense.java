package com.expenseshield.expense.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record Expense(
        UUID id,
        String employeeId,
        ExpenseCategory category,
        BigDecimal amountInr,
        String description,
        String receiptReference,
        ExpenseStatus status,
        String policyOutcome,       // ELIGIBLE | FLAGGED | REJECTED — set after policy evaluation
        String policyViolationReason,
        Instant submittedAt,
        Instant createdAt,
        Instant updatedAt
) {}
