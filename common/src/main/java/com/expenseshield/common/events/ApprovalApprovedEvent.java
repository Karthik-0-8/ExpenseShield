package com.expenseshield.common.events;

/**
 * Event published by approval-service (routing key {@code approval.approved}) when a reviewer
 * approves an expense, and consumed by reimbursement-service to start a reimbursement.
 * All values are serialised as strings to stay JSON/broker friendly.
 *
 * @param eventType       always {@code "APPROVAL_APPROVED"}
 * @param expenseId       UUID of the approved expense
 * @param employeeId      employee to be reimbursed
 * @param amountInr       amount in INR, plain-string BigDecimal (e.g. {@code "1200.00"})
 * @param approvalId      UUID of the ApprovalTask that was approved
 * @param reviewerComment optional reviewer comment (may be empty)
 */
public record ApprovalApprovedEvent(
        String eventType,
        String expenseId,
        String employeeId,
        String amountInr,
        String approvalId,
        String reviewerComment
) {}
