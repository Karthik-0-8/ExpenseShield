package com.expenseshield.approval.messaging;

import com.expenseshield.approval.service.ApprovalService;
import com.expenseshield.common.events.ExpenseSubmittedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

/**
 * Consumes EXPENSE_SUBMITTED events from the {@code expense.submitted.approval} queue and asks the
 * service to raise an approval task. The JSON message is deserialised into {@link ExpenseSubmittedEvent}
 * via the INFERRED-type Jackson converter configured in {@code RabbitConfig}.
 */
@Component
public class ExpenseSubmittedListener {

    private static final Logger log = LoggerFactory.getLogger(ExpenseSubmittedListener.class);

    private final ApprovalService approvalService;

    public ExpenseSubmittedListener(ApprovalService approvalService) {
        this.approvalService = approvalService;
    }

    @RabbitListener(queues = "${messaging.queue.expense-submitted}")
    public void onExpenseSubmitted(ExpenseSubmittedEvent event) {
        log.info("Received EXPENSE_SUBMITTED expenseId={} status={}", event.expenseId(), event.status());
        approvalService.createTaskFromEvent(event);
    }
}
