package com.expenseshield.policy.grpc;

import com.expenseshield.contracts.ExpenseEvaluationRequest;
import com.expenseshield.contracts.ExpenseEvaluationResponse;
import com.expenseshield.contracts.PolicyEvaluationServiceGrpc;
import com.expenseshield.policy.service.PolicyService;
import io.grpc.stub.StreamObserver;
import net.devh.boot.grpc.server.service.GrpcService;

import java.math.BigDecimal;

@GrpcService
public class PolicyEvaluationGrpcService extends PolicyEvaluationServiceGrpc.PolicyEvaluationServiceImplBase {

    private final PolicyService policyService;

    public PolicyEvaluationGrpcService(PolicyService policyService) {
        this.policyService = policyService;
    }

    @Override
    public void evaluateExpense(ExpenseEvaluationRequest request,
                                StreamObserver<ExpenseEvaluationResponse> responseObserver) {
        var amount = new BigDecimal(request.getAmountInr());
        var result = policyService.evaluate(request.getCategory(), amount, request.getReceiptReference());

        responseObserver.onNext(
                ExpenseEvaluationResponse.newBuilder()
                        .setOutcome(result.outcome())
                        .setReason(result.reason())
                        .build()
        );
        responseObserver.onCompleted();
    }
}
