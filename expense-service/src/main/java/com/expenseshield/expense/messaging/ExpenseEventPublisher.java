package com.expenseshield.expense.messaging;

import com.expenseshield.expense.domain.Expense;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
public class ExpenseEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(ExpenseEventPublisher.class);

    private final RabbitTemplate rabbitTemplate;

    @Value("${messaging.exchange.expense-events}")
    private String exchange;

    public ExpenseEventPublisher(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    public void publishExpenseSubmitted(Expense expense) {
        var payload = Map.of(
                "eventType", "EXPENSE_SUBMITTED",
                "expenseId", expense.id().toString(),
                "employeeId", expense.employeeId(),
                "category", expense.category().name(),
                "amountInr", expense.amountInr().toPlainString(),
                "status", expense.status().name(),
                "policyOutcome", expense.policyOutcome() != null ? expense.policyOutcome() : "",
                "policyViolationReason", expense.policyViolationReason() != null ? expense.policyViolationReason() : ""
        );
        try {
            rabbitTemplate.convertAndSend(exchange, "expense.submitted", payload);
            log.info("Published EXPENSE_SUBMITTED for {}", expense.id());
        } catch (Exception e) {
            log.error("Failed to publish EXPENSE_SUBMITTED for {}: {}", expense.id(), e.getMessage());
            // Failure is non-fatal; submission already persisted
        }
    }

    public void publishExpenseStatusUpdated(Expense expense) {
        var payload = Map.of(
                "eventType", "EXPENSE_STATUS_UPDATED",
                "expenseId", expense.id().toString(),
                "status", expense.status().name()
        );
        try {
            rabbitTemplate.convertAndSend(exchange, "expense.status.updated", payload);
        } catch (Exception e) {
            log.error("Failed to publish EXPENSE_STATUS_UPDATED for {}: {}", expense.id(), e.getMessage());
        }
    }
}
