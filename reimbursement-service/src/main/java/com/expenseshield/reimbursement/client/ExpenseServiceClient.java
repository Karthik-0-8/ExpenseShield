package com.expenseshield.reimbursement.client;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Map;
import java.util.UUID;

/**
 * REST callback into expense-service to mark an expense REIMBURSED once payment completes.
 * Uses the same endpoint as approval-service: {@code POST /api/expenses/{id}/decision}.
 */
@Component
public class ExpenseServiceClient {

    private static final Logger log = LoggerFactory.getLogger(ExpenseServiceClient.class);

    private final RestClient restClient;

    public ExpenseServiceClient(RestClient.Builder builder,
                                @Value("${expense-service.url}") String expenseServiceUrl) {
        this.restClient = builder.baseUrl(expenseServiceUrl).build();
    }

    public void markReimbursed(UUID expenseId) {
        restClient.post()
                .uri("/api/expenses/{id}/decision", expenseId)
                .body(Map.of("decision", "REIMBURSED"))
                .retrieve()
                .toBodilessEntity();
        log.info("Notified expense-service REIMBURSED for expenseId={}", expenseId);
    }
}
