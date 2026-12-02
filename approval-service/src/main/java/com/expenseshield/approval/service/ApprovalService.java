package com.expenseshield.approval.service;

import com.expenseshield.approval.client.ExpenseServiceClient;
import com.expenseshield.approval.domain.ApprovalStatus;
import com.expenseshield.approval.domain.ApprovalTask;
import com.expenseshield.approval.messaging.ApprovalEventPublisher;
import com.expenseshield.approval.repository.ApprovalTaskRepository;
import com.expenseshield.common.events.ApprovalApprovedEvent;
import com.expenseshield.common.events.ExpenseSubmittedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class ApprovalService {

    private static final Logger log = LoggerFactory.getLogger(ApprovalService.class);

    /** Only expenses in these statuses require a reviewer decision. */
    private static final Set<String> APPROVABLE_STATUSES = Set.of("PENDING_APPROVAL", "FLAGGED");

    private final ApprovalTaskRepository repository;
    private final ExpenseServiceClient expenseClient;
    private final ApprovalEventPublisher eventPublisher;

    public ApprovalService(ApprovalTaskRepository repository,
                           ExpenseServiceClient expenseClient,
                           ApprovalEventPublisher eventPublisher) {
        this.repository = repository;
        this.expenseClient = expenseClient;
        this.eventPublisher = eventPublisher;
    }

    public List<ApprovalTask> listAll() {
        return repository.findAll();
    }

    public ApprovalTask get(UUID id) {
        return repository.findById(id).orElseThrow(() -> new TaskNotFoundException(id));
    }

    /**
     * Creates a PENDING approval task from an EXPENSE_SUBMITTED event.
     * Ignores expenses that do not need approval and is idempotent per expenseId, so redelivered
     * messages never create duplicate tasks.
     */
    public void createTaskFromEvent(ExpenseSubmittedEvent event) {
        if (!APPROVABLE_STATUSES.contains(event.status())) {
            log.info("Ignoring expenseId={} — status {} does not need approval",
                    event.expenseId(), event.status());
            return;
        }

        var expenseId = UUID.fromString(event.expenseId());
        if (repository.existsByExpenseId(expenseId)) {
            log.info("Approval task already exists for expenseId={} — skipping (idempotent)", expenseId);
            return;
        }

        var task = new ApprovalTask(
                UUID.randomUUID(),
                expenseId,
                event.employeeId(),
                event.category(),
                new BigDecimal(event.amountInr()),
                emptyToNull(event.policyOutcome()),
                emptyToNull(event.policyViolationReason()),
                ApprovalStatus.PENDING,
                null,
                null,   // createdAt set by DB
                null
        );
        var saved = repository.insert(task);
        log.info("Created approval task id={} for expenseId={}", saved.id(), expenseId);
    }

    /**
     * Reviewer approves the task: records the decision, notifies expense-service, and publishes an
     * APPROVAL_APPROVED event for reimbursement-service.
     */
    public ApprovalTask approve(UUID id, String comment) {
        var task = requirePending(id);

        var approved = new ApprovalTask(
                task.id(), task.expenseId(), task.employeeId(), task.category(), task.amountInr(),
                task.policyOutcome(), task.policyViolationReason(),
                ApprovalStatus.APPROVED, comment, task.createdAt(), Instant.now()
        );
        var saved = repository.update(approved);

        expenseClient.sendDecision(saved.expenseId(), "APPROVED");

        eventPublisher.publishApprovalApproved(new ApprovalApprovedEvent(
                "APPROVAL_APPROVED",
                saved.expenseId().toString(),
                saved.employeeId(),
                saved.amountInr().toPlainString(),
                saved.id().toString(),
                comment != null ? comment : ""
        ));
        return saved;
    }

    /** Reviewer rejects the task: records the reason and notifies expense-service. */
    public ApprovalTask reject(UUID id, String reason) {
        var task = requirePending(id);

        var rejected = new ApprovalTask(
                task.id(), task.expenseId(), task.employeeId(), task.category(), task.amountInr(),
                task.policyOutcome(), task.policyViolationReason(),
                ApprovalStatus.REJECTED, reason, task.createdAt(), Instant.now()
        );
        var saved = repository.update(rejected);

        expenseClient.sendDecision(saved.expenseId(), "REJECTED");
        return saved;
    }

    private ApprovalTask requirePending(UUID id) {
        var task = repository.findById(id).orElseThrow(() -> new TaskNotFoundException(id));
        if (task.status() != ApprovalStatus.PENDING) {
            throw new TaskAlreadyDecidedException(id, task.status());
        }
        return task;
    }

    private static String emptyToNull(String s) {
        return (s == null || s.isBlank()) ? null : s;
    }

    public static class TaskNotFoundException extends RuntimeException {
        public TaskNotFoundException(UUID id) {
            super("Approval task not found: " + id);
        }
    }

    public static class TaskAlreadyDecidedException extends RuntimeException {
        public TaskAlreadyDecidedException(UUID id, ApprovalStatus status) {
            super("Approval task " + id + " already decided: " + status);
        }
    }
}
