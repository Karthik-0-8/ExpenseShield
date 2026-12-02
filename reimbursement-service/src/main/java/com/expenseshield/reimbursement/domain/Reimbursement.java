package com.expenseshield.reimbursement.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * A reimbursement raised for an approved expense. One per expense (idempotent): the
 * {@code expenseId} and {@code paymentReference} are both unique.
 */
public record Reimbursement(
        UUID id,
        UUID expenseId,
        String employeeId,
        BigDecimal amountInr,
        String paymentReference,       // UUID-based, e.g. "PAY-<uuid>"
        ReimbursementStatus status,
        UUID approvalId,               // approval task that triggered this (may be null)
        Instant createdAt,
        Instant processedAt            // null until COMPLETED
) {}
