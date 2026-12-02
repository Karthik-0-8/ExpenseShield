package com.expenseshield.approval.client;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Map;
import java.util.UUID;

/**
 * Synchronous REST callback into expense-service to record a decision on an expense.
 * Mirrors Karthik's endpoint {@code POST /api/expenses/{id}/decision}
 * with body {@code {"decision": "APPROVED" | "REJECTED"}}.
 */
@Component
public class ExpenseServiceClient {

    private static final Logger log = LoggerFactory.getLogger(ExpenseServiceClient.class);

    private final RestClient restClient;

    public ExpenseServiceClient(RestClient.Builder builder,
                                @Value("${expense-service.url}") String expenseServiceUrl) {
        this.restClient = builder.baseUrl(expenseServiceUrl).build();
    }

    public void sendDecision(UUID expenseId, String decision) {
        restClient.post()
                .uri("/api/expenses/{id}/decision", expenseId)
                .body(Map.of("decision", decision))
                .retrieve()
                .toBodilessEntity();
        log.info("Sent decision {} to expense-service for expenseId={}", decision, expenseId);
    }
}
