package com.expenseshield.reimbursement.service;

import com.expenseshield.common.events.ApprovalApprovedEvent;
import com.expenseshield.reimbursement.client.ExpenseServiceClient;
import com.expenseshield.reimbursement.domain.Reimbursement;
import com.expenseshield.reimbursement.domain.ReimbursementStatus;
import com.expenseshield.reimbursement.repository.ReimbursementRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class ReimbursementService {

    private static final Logger log = LoggerFactory.getLogger(ReimbursementService.class);

    private final ReimbursementRepository repository;
    private final ExpenseServiceClient expenseClient;

    public ReimbursementService(ReimbursementRepository repository, ExpenseServiceClient expenseClient) {
        this.repository = repository;
        this.expenseClient = expenseClient;
    }

    public List<Reimbursement> listAll() {
        return repository.findAll();
    }

    public Reimbursement get(UUID id) {
        return repository.findById(id).orElseThrow(() -> new ReimbursementNotFoundException("id " + id));
    }

    public Reimbursement getByExpenseId(UUID expenseId) {
        return repository.findByExpenseId(expenseId)
                .orElseThrow(() -> new ReimbursementNotFoundException("expenseId " + expenseId));
    }

    /**
     * Processes an APPROVAL_APPROVED event into a completed reimbursement.
     * Idempotent per expenseId: an already-completed reimbursement is skipped, and a half-done
     * (PENDING) one is resumed rather than duplicated — so redelivered messages are safe.
     */
    public void processApprovalApproved(ApprovalApprovedEvent event) {
        var expenseId = UUID.fromString(event.expenseId());

        var existing = repository.findByExpenseId(expenseId);
        Reimbursement reimbursement;
        if (existing.isPresent()) {
            if (existing.get().status() == ReimbursementStatus.COMPLETED) {
                log.info("Reimbursement already completed for expenseId={} — skipping (idempotent)", expenseId);
                return;
            }
            reimbursement = existing.get(); // resume a PENDING record
            log.info("Resuming pending reimbursement id={} for expenseId={}", reimbursement.id(), expenseId);
        } else {
            reimbursement = repository.insert(new Reimbursement(
                    UUID.randomUUID(),
                    expenseId,
                    event.employeeId(),
                    new BigDecimal(event.amountInr()),
                    generatePaymentReference(),
                    ReimbursementStatus.PENDING,
                    parseUuidOrNull(event.approvalId()),
                    null,
                    null
            ));
            log.info("Created reimbursement id={} ref={} for expenseId={}",
                    reimbursement.id(), reimbursement.paymentReference(), expenseId);
        }

        // Simulated payment — a real integration would call a payment gateway here.
        log.info("Processing payment {} of INR {} for employee {}",
                reimbursement.paymentReference(), reimbursement.amountInr(), reimbursement.employeeId());

        // Tell expense-service the expense is now REIMBURSED.
        expenseClient.markReimbursed(expenseId);

        var completed = new Reimbursement(
                reimbursement.id(), reimbursement.expenseId(), reimbursement.employeeId(),
                reimbursement.amountInr(), reimbursement.paymentReference(),
                ReimbursementStatus.COMPLETED, reimbursement.approvalId(),
                reimbursement.createdAt(), Instant.now()
        );
        repository.update(completed);
        log.info("Reimbursement {} COMPLETED for expenseId={}", completed.paymentReference(), expenseId);
    }

    private static String generatePaymentReference() {
        return "PAY-" + UUID.randomUUID();
    }

    private static UUID parseUuidOrNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        try {
            return UUID.fromString(value);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    public static class ReimbursementNotFoundException extends RuntimeException {
        public ReimbursementNotFoundException(String what) {
            super("Reimbursement not found: " + what);
        }
    }
}
