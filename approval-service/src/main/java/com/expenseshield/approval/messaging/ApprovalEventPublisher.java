package com.expenseshield.approval.messaging;

import com.expenseshield.common.events.ApprovalApprovedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Publishes APPROVAL_APPROVED events to the shared {@code expense.events} exchange so that
 * reimbursement-service can start a reimbursement.
 */
@Component
public class ApprovalEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(ApprovalEventPublisher.class);

    private final RabbitTemplate rabbitTemplate;

    @Value("${messaging.exchange.expense-events}")
    private String exchange;

    @Value("${messaging.routing-key.approval-approved}")
    private String approvalApprovedKey;

    public ApprovalEventPublisher(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    public void publishApprovalApproved(ApprovalApprovedEvent event) {
        try {
            rabbitTemplate.convertAndSend(exchange, approvalApprovedKey, event);
            log.info("Published APPROVAL_APPROVED for expenseId={} approvalId={}",
                    event.expenseId(), event.approvalId());
        } catch (Exception e) {
            log.error("Failed to publish APPROVAL_APPROVED for expenseId={}: {}",
                    event.expenseId(), e.getMessage());
        }
    }
}
