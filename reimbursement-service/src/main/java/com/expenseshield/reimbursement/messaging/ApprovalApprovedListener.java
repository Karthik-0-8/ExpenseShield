package com.expenseshield.reimbursement.messaging;

import com.expenseshield.common.events.ApprovalApprovedEvent;
import com.expenseshield.reimbursement.service.ReimbursementService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

/**
 * Consumes APPROVAL_APPROVED events from {@code approval.approved.reimbursement} and triggers
 * reimbursement processing. If this service is offline, messages wait in the durable queue and
 * are delivered here once it restarts.
 */
@Component
public class ApprovalApprovedListener {

    private static final Logger log = LoggerFactory.getLogger(ApprovalApprovedListener.class);

    private final ReimbursementService reimbursementService;

    public ApprovalApprovedListener(ReimbursementService reimbursementService) {
        this.reimbursementService = reimbursementService;
    }

    @RabbitListener(queues = "${messaging.queue.approval-approved}")
    public void onApprovalApproved(ApprovalApprovedEvent event) {
        log.info("Received APPROVAL_APPROVED expenseId={} approvalId={}",
                event.expenseId(), event.approvalId());
        reimbursementService.processApprovalApproved(event);
    }
}
