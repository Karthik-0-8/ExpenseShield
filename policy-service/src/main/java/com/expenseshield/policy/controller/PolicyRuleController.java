package com.expenseshield.policy.controller;

import com.expenseshield.policy.domain.ExpenseCategory;
import com.expenseshield.policy.domain.PolicyRule;
import com.expenseshield.policy.service.PolicyService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/policies")
public class PolicyRuleController {

    private final PolicyService policyService;

    public PolicyRuleController(PolicyService policyService) {
        this.policyService = policyService;
    }

    @GetMapping
    public List<PolicyRule> listRules() {
        return policyService.listRules();
    }

    @GetMapping("/{id}")
    public ResponseEntity<PolicyRule> getRule(@PathVariable UUID id) {
        return policyService.getRule(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PolicyRule createRule(@Valid @RequestBody PolicyRuleRequest request) {
        return policyService.createOrUpdate(request.category(), request.maxAmountInr(), request.active());
    }

    @PutMapping("/{id}")
    public ResponseEntity<PolicyRule> updateRule(@PathVariable UUID id,
                                                  @Valid @RequestBody PolicyRuleRequest request) {
        return policyService.getRule(id)
                .map(existing -> ResponseEntity.ok(
                        policyService.createOrUpdate(request.category(), request.maxAmountInr(), request.active())))
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteRule(@PathVariable UUID id) {
        policyService.deleteRule(id);
    }

    public record PolicyRuleRequest(
            @NotNull ExpenseCategory category,
            @NotNull @DecimalMin("0.01") BigDecimal maxAmountInr,
            boolean active
    ) {}
}
