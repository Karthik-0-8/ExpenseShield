package com.expenseshield.expense.grpc;

import com.expenseshield.contracts.ExpenseEvaluationRequest;
import com.expenseshield.contracts.ExpenseEvaluationResponse;
import com.expenseshield.contracts.PolicyEvaluationServiceGrpc;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import net.devh.boot.grpc.client.inject.GrpcClient;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.UUID;

@Component
public class PolicyGrpcClient {

    private static final Logger log = LoggerFactory.getLogger(PolicyGrpcClient.class);

    @GrpcClient("policy-service")
    private PolicyEvaluationServiceGrpc.PolicyEvaluationServiceBlockingStub stub;

    @CircuitBreaker(name = "policy-service", fallbackMethod = "evaluateFallback")
    public EvaluationResult evaluate(UUID expenseId, String employeeId,
                                     String category, BigDecimal amount, String receiptRef) {
        var response = stub.evaluateExpense(
                ExpenseEvaluationRequest.newBuilder()
                        .setExpenseId(expenseId.toString())
                        .setEmployeeId(employeeId)
                        .setCategory(category)
                        .setAmountInr(amount.toPlainString())
                        .setReceiptReference(receiptRef)
                        .build()
        );
        return new EvaluationResult(response.getOutcome(), response.getReason());
    }

    private EvaluationResult evaluateFallback(UUID expenseId, String employeeId,
                                               String category, BigDecimal amount,
                                               String receiptRef, Throwable t) {
        log.warn("Policy service unavailable for expense {}: {}", expenseId, t.getMessage());
        return new EvaluationResult("UNAVAILABLE", "Policy service temporarily unavailable");
    }

    public record EvaluationResult(String outcome, String reason) {}
}
