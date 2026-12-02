package com.expenseshield.approval.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * A reviewer task raised for an expense that needs a human decision
 * (expense status PENDING_APPROVAL or FLAGGED).
 */
public record ApprovalTask(
        UUID id,
        UUID expenseId,
        String employeeId,
        String category,
        BigDecimal amountInr,
        String policyOutcome,          // ELIGIBLE | FLAGGED (carried from the expense event)
        String policyViolationReason,  // reason when flagged (may be null)
        ApprovalStatus status,
        String reviewerComment,        // comment on approve / reason on reject (may be null)
        Instant createdAt,
        Instant decidedAt              // null until approved/rejected
) {}
