package com.expenseshield.approval.domain;

/**
 * Lifecycle of an approval task.
 * A task is created {@code PENDING} from an EXPENSE_SUBMITTED event and transitions exactly once
 * to {@code APPROVED} or {@code REJECTED} when a reviewer acts.
 */
public enum ApprovalStatus {
    PENDING,
    APPROVED,
    REJECTED
}
