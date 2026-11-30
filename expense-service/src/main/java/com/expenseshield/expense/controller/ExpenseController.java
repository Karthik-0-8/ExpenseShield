package com.expenseshield.expense.controller;

import com.expenseshield.expense.domain.Expense;
import com.expenseshield.expense.domain.ExpenseCategory;
import com.expenseshield.expense.service.ExpenseService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/expenses")
public class ExpenseController {

    private final ExpenseService expenseService;

    public ExpenseController(ExpenseService expenseService) {
        this.expenseService = expenseService;
    }

    @GetMapping
    public List<Expense> listAll(@RequestParam(required = false) String employeeId) {
        return employeeId != null
                ? expenseService.listByEmployee(employeeId)
                : expenseService.listAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Expense> get(@PathVariable UUID id) {
        return expenseService.get(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Expense create(@Valid @RequestBody CreateExpenseRequest request) {
        return expenseService.createDraft(
                request.employeeId(), request.category(), request.amountInr(),
                request.description(), request.receiptReference()
        );
    }

    @PutMapping("/{id}")
    public ResponseEntity<Expense> update(@PathVariable UUID id,
                                           @Valid @RequestBody UpdateExpenseRequest request) {
        try {
            return ResponseEntity.ok(expenseService.updateDraft(
                    id, request.category(), request.amountInr(),
                    request.description(), request.receiptReference()
            ));
        } catch (ExpenseService.ExpenseNotFoundException e) {
            return ResponseEntity.notFound().build();
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        try {
            expenseService.deleteDraft(id);
            return ResponseEntity.noContent().build();
        } catch (ExpenseService.ExpenseNotFoundException e) {
            return ResponseEntity.notFound().build();
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
    }

    @PostMapping("/{id}/submit")
    public ResponseEntity<?> submit(@PathVariable UUID id) {
        try {
            return ResponseEntity.ok(expenseService.submit(id));
        } catch (ExpenseService.ExpenseNotFoundException e) {
            return ResponseEntity.notFound().build();
        } catch (ExpenseService.PolicyUnavailableException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(new ErrorResponse(e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(new ErrorResponse(e.getMessage()));
        }
    }

    // Internal endpoint called by Approval Service
    @PostMapping("/{id}/decision")
    public ResponseEntity<Expense> applyDecision(@PathVariable UUID id,
                                                   @RequestBody DecisionRequest request) {
        try {
            return ResponseEntity.ok(expenseService.applyDecision(id, request.decision()));
        } catch (ExpenseService.ExpenseNotFoundException e) {
            return ResponseEntity.notFound().build();
        }
    }

    public record CreateExpenseRequest(
            @NotBlank String employeeId,
            @NotNull ExpenseCategory category,
            @NotNull @DecimalMin("0.01") BigDecimal amountInr,
            @NotBlank String description,
            @NotBlank String receiptReference
    ) {}

    public record UpdateExpenseRequest(
            @NotNull ExpenseCategory category,
            @NotNull @DecimalMin("0.01") BigDecimal amountInr,
            @NotBlank String description,
            @NotBlank String receiptReference
    ) {}

    public record DecisionRequest(@NotBlank String decision) {}

    public record ErrorResponse(String message) {}
}
