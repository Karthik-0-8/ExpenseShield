package com.expenseshield.approval.service;

import com.expenseshield.approval.client.ExpenseServiceClient;
import com.expenseshield.approval.domain.ApprovalStatus;
import com.expenseshield.approval.domain.ApprovalTask;
import com.expenseshield.approval.messaging.ApprovalEventPublisher;
import com.expenseshield.approval.repository.ApprovalTaskRepository;
import com.expenseshield.common.events.ApprovalApprovedEvent;
import com.expenseshield.common.events.ExpenseSubmittedEvent;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ApprovalServiceTest {

    @Mock ApprovalTaskRepository repository;
    @Mock ExpenseServiceClient expenseClient;
    @Mock ApprovalEventPublisher eventPublisher;

    @InjectMocks ApprovalService service;

    private static ExpenseSubmittedEvent event(String status) {
        return new ExpenseSubmittedEvent(
                "EXPENSE_SUBMITTED", UUID.randomUUID().toString(), "EMP-1",
                "TRAVEL", "1200.00", status, "ELIGIBLE", "");
    }

    private static ApprovalTask pendingTask() {
        return new ApprovalTask(
                UUID.randomUUID(), UUID.randomUUID(), "EMP-1", "TRAVEL",
                new BigDecimal("1200.00"), "ELIGIBLE", null,
                ApprovalStatus.PENDING, null, Instant.now(), null);
    }

    @Test
    void createsTaskForPendingApprovalExpense() {
        when(repository.existsByExpenseId(any())).thenReturn(false);
        when(repository.insert(any())).thenAnswer(i -> i.getArgument(0));

        service.createTaskFromEvent(event("PENDING_APPROVAL"));

        var captor = ArgumentCaptor.forClass(ApprovalTask.class);
        verify(repository).insert(captor.capture());
        assertThat(captor.getValue().status()).isEqualTo(ApprovalStatus.PENDING);
        assertThat(captor.getValue().amountInr()).isEqualByComparingTo("1200.00");
    }

    @Test
    void createsTaskForFlaggedExpense() {
        when(repository.existsByExpenseId(any())).thenReturn(false);
        when(repository.insert(any())).thenAnswer(i -> i.getArgument(0));

        service.createTaskFromEvent(event("FLAGGED"));

        verify(repository).insert(any());
    }

    @Test
    void ignoresExpenseThatDoesNotNeedApproval() {
        service.createTaskFromEvent(event("REJECTED"));

        verify(repository, never()).existsByExpenseId(any());
        verify(repository, never()).insert(any());
    }

    @Test
    void isIdempotentForDuplicateExpenseId() {
        when(repository.existsByExpenseId(any())).thenReturn(true);

        service.createTaskFromEvent(event("PENDING_APPROVAL"));

        verify(repository, never()).insert(any());
    }

    @Test
    void approvePersistsCallsBackAndPublishes() {
        var task = pendingTask();
        when(repository.findById(task.id())).thenReturn(Optional.of(task));
        when(repository.update(any())).thenAnswer(i -> i.getArgument(0));

        var result = service.approve(task.id(), "looks good");

        assertThat(result.status()).isEqualTo(ApprovalStatus.APPROVED);
        assertThat(result.reviewerComment()).isEqualTo("looks good");
        assertThat(result.decidedAt()).isNotNull();
        verify(expenseClient).sendDecision(task.expenseId(), "APPROVED");

        var captor = ArgumentCaptor.forClass(ApprovalApprovedEvent.class);
        verify(eventPublisher).publishApprovalApproved(captor.capture());
        assertThat(captor.getValue().eventType()).isEqualTo("APPROVAL_APPROVED");
        assertThat(captor.getValue().expenseId()).isEqualTo(task.expenseId().toString());
        assertThat(captor.getValue().approvalId()).isEqualTo(task.id().toString());
    }

    @Test
    void rejectPersistsAndCallsBackWithoutPublishing() {
        var task = pendingTask();
        when(repository.findById(task.id())).thenReturn(Optional.of(task));
        when(repository.update(any())).thenAnswer(i -> i.getArgument(0));

        var result = service.reject(task.id(), "missing receipt");

        assertThat(result.status()).isEqualTo(ApprovalStatus.REJECTED);
        assertThat(result.reviewerComment()).isEqualTo("missing receipt");
        verify(expenseClient).sendDecision(task.expenseId(), "REJECTED");
        verify(eventPublisher, never()).publishApprovalApproved(any());
    }

    @Test
    void approveOnAlreadyDecidedTaskThrows() {
        var decided = new ApprovalTask(
                UUID.randomUUID(), UUID.randomUUID(), "EMP-1", "TRAVEL",
                new BigDecimal("1200.00"), "ELIGIBLE", null,
                ApprovalStatus.APPROVED, "done", Instant.now(), Instant.now());
        when(repository.findById(decided.id())).thenReturn(Optional.of(decided));

        assertThatThrownBy(() -> service.approve(decided.id(), "again"))
                .isInstanceOf(ApprovalService.TaskAlreadyDecidedException.class);
        verify(repository, never()).update(any());
        verify(expenseClient, never()).sendDecision(any(), any());
    }

    @Test
    void getMissingTaskThrows() {
        var id = UUID.randomUUID();
        when(repository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.get(id))
                .isInstanceOf(ApprovalService.TaskNotFoundException.class);
    }
}
