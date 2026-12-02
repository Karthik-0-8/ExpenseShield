package com.expenseshield.reimbursement.domain;

/**
 * Lifecycle of a reimbursement. A record is created {@code PENDING} from an APPROVAL_APPROVED
 * event and moves to {@code COMPLETED} once the (simulated) payment is made.
 */
public enum ReimbursementStatus {
    PENDING,
    COMPLETED
}
