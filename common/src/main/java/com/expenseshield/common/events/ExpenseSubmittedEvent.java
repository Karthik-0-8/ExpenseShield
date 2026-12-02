package com.expenseshield.common.events;

/**
 * Event published by expense-service (routing key {@code expense.submitted}) and consumed by
 * approval-service. Fields mirror the JSON payload produced by
 * {@code ExpenseEventPublisher.publishExpenseSubmitted} — all values are serialised as strings.
 *
 * @param eventType             always {@code "EXPENSE_SUBMITTED"}
 * @param expenseId             UUID of the expense
 * @param employeeId            submitting employee
 * @param category              expense category name
 * @param amountInr             amount in INR, plain-string BigDecimal (e.g. {@code "1200.00"})
 * @param status                expense status after policy evaluation
 *                              (PENDING_APPROVAL | FLAGGED | REJECTED)
 * @param policyOutcome         ELIGIBLE | FLAGGED | REJECTED (may be empty)
 * @param policyViolationReason human-readable reason when flagged/rejected (may be empty)
 */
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
