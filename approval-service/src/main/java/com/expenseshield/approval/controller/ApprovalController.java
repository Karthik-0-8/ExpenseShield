package com.expenseshield.approval.controller;

import com.expenseshield.approval.domain.ApprovalTask;
import com.expenseshield.approval.service.ApprovalService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/approvals")
public class ApprovalController {

    private final ApprovalService approvalService;

    public ApprovalController(ApprovalService approvalService) {
        this.approvalService = approvalService;
    }

    @GetMapping
    public List<ApprovalTask> listAll() {
        return approvalService.listAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApprovalTask> get(@PathVariable UUID id) {
        try {
            return ResponseEntity.ok(approvalService.get(id));
        } catch (ApprovalService.TaskNotFoundException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @PostMapping("/{id}/approve")
    public ResponseEntity<?> approve(@PathVariable UUID id,
                                     @RequestBody(required = false) DecisionRequest request) {
        var comment = request != null ? request.comment() : null;
        try {
            return ResponseEntity.ok(approvalService.approve(id, comment));
        } catch (ApprovalService.TaskNotFoundException e) {
            return ResponseEntity.notFound().build();
        } catch (ApprovalService.TaskAlreadyDecidedException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(new ErrorResponse(e.getMessage()));
        }
    }

    @PostMapping("/{id}/reject")
    public ResponseEntity<?> reject(@PathVariable UUID id,
                                    @RequestBody(required = false) DecisionRequest request) {
        var reason = request != null ? request.reason() : null;
        try {
            return ResponseEntity.ok(approvalService.reject(id, reason));
        } catch (ApprovalService.TaskNotFoundException e) {
            return ResponseEntity.notFound().build();
        } catch (ApprovalService.TaskAlreadyDecidedException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(new ErrorResponse(e.getMessage()));
        }
    }

    /**
     * Body for approve/reject. Approve reads {@code comment}; reject reads {@code reason}
     * (falling back to {@code comment}). Both are optional.
     */
    public record DecisionRequest(String comment, String reason) {
        public String reason() {
            return reason != null ? reason : comment;
        }
    }

    public record ErrorResponse(String message) {}
}
