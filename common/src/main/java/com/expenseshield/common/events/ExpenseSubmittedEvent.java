package com.expenseshield.common.events;

// Sushanth owns this module. Event contract stubs — replace with full implementations.

public record ExpenseSubmittedEvent(
        String eventType,
        String expenseId,
        String employeeId,
        String category,
        String amountInr,
        String status,
        String policyOutcome,
        String policyViolationReason
) {}
