package com.expenseshield.reimbursement.controller;

import com.expenseshield.reimbursement.domain.Reimbursement;
import com.expenseshield.reimbursement.service.ReimbursementService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/reimbursements")
public class ReimbursementController {

    private final ReimbursementService reimbursementService;

    public ReimbursementController(ReimbursementService reimbursementService) {
        this.reimbursementService = reimbursementService;
    }

    @GetMapping
    public List<Reimbursement> listAll() {
        return reimbursementService.listAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Reimbursement> get(@PathVariable UUID id) {
        try {
            return ResponseEntity.ok(reimbursementService.get(id));
        } catch (ReimbursementService.ReimbursementNotFoundException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @GetMapping("/expense/{expenseId}")
    public ResponseEntity<Reimbursement> getByExpense(@PathVariable UUID expenseId) {
        try {
            return ResponseEntity.ok(reimbursementService.getByExpenseId(expenseId));
        } catch (ReimbursementService.ReimbursementNotFoundException e) {
            return ResponseEntity.notFound().build();
        }
    }
}
