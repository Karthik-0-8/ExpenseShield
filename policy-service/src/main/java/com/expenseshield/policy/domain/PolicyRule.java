package com.expenseshield.policy.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record PolicyRule(
        UUID id,
        ExpenseCategory category,
        BigDecimal maxAmountInr,
        boolean active,
        Instant createdAt,
        Instant updatedAt
) {}
