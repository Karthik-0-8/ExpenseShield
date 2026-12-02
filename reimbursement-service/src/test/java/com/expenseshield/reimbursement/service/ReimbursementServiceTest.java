package com.expenseshield.reimbursement.service;

import com.expenseshield.common.events.ApprovalApprovedEvent;
import com.expenseshield.reimbursement.client.ExpenseServiceClient;
import com.expenseshield.reimbursement.domain.Reimbursement;
import com.expenseshield.reimbursement.domain.ReimbursementStatus;
import com.expenseshield.reimbursement.repository.ReimbursementRepository;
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
class ReimbursementServiceTest {

    @Mock ReimbursementRepository repository;
    @Mock ExpenseServiceClient expenseClient;

    @InjectMocks ReimbursementService service;

    private static ApprovalApprovedEvent event(UUID expenseId) {
        return new ApprovalApprovedEvent(
                "APPROVAL_APPROVED", expenseId.toString(), "EMP-1",
                "1200.00", UUID.randomUUID().toString(), "ok");
    }

    private static Reimbursement reimbursement(UUID expenseId, ReimbursementStatus status) {
        return new Reimbursement(
                UUID.randomUUID(), expenseId, "EMP-1", new BigDecimal("1200.00"),
                "PAY-" + UUID.randomUUID(), status, UUID.randomUUID(),
                Instant.now(), status == ReimbursementStatus.COMPLETED ? Instant.now() : null);
    }

    @Test
    void createsProcessesAndCompletesNewReimbursement() {
        var expenseId = UUID.randomUUID();
        when(repository.findByExpenseId(expenseId)).thenReturn(Optional.empty());
        when(repository.insert(any())).thenAnswer(i -> i.getArgument(0));
        when(repository.update(any())).thenAnswer(i -> i.getArgument(0));

        service.processApprovalApproved(event(expenseId));

        var inserted = ArgumentCaptor.forClass(Reimbursement.class);
        verify(repository).insert(inserted.capture());
        assertThat(inserted.getValue().status()).isEqualTo(ReimbursementStatus.PENDING);
        assertThat(inserted.getValue().paymentReference()).startsWith("PAY-");
        assertThat(inserted.getValue().amountInr()).isEqualByComparingTo("1200.00");

        verify(expenseClient).markReimbursed(expenseId);

        var updated = ArgumentCaptor.forClass(Reimbursement.class);
        verify(repository).update(updated.capture());
        assertThat(updated.getValue().status()).isEqualTo(ReimbursementStatus.COMPLETED);
        assertThat(updated.getValue().processedAt()).isNotNull();
    }

    @Test
    void isIdempotentWhenAlreadyCompleted() {
        var expenseId = UUID.randomUUID();
        when(repository.findByExpenseId(expenseId))
                .thenReturn(Optional.of(reimbursement(expenseId, ReimbursementStatus.COMPLETED)));

        service.processApprovalApproved(event(expenseId));

        verify(repository, never()).insert(any());
        verify(repository, never()).update(any());
        verify(expenseClient, never()).markReimbursed(any());
    }

    @Test
    void resumesPendingReimbursementWithoutDuplicating() {
        var expenseId = UUID.randomUUID();
        when(repository.findByExpenseId(expenseId))
                .thenReturn(Optional.of(reimbursement(expenseId, ReimbursementStatus.PENDING)));
        when(repository.update(any())).thenAnswer(i -> i.getArgument(0));

        service.processApprovalApproved(event(expenseId));

        verify(repository, never()).insert(any());
        verify(expenseClient).markReimbursed(expenseId);
        var updated = ArgumentCaptor.forClass(Reimbursement.class);
        verify(repository).update(updated.capture());
        assertThat(updated.getValue().status()).isEqualTo(ReimbursementStatus.COMPLETED);
    }

    @Test
    void getByExpenseIdMissingThrows() {
        var expenseId = UUID.randomUUID();
        when(repository.findByExpenseId(expenseId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getByExpenseId(expenseId))
                .isInstanceOf(ReimbursementService.ReimbursementNotFoundException.class);
    }
}
