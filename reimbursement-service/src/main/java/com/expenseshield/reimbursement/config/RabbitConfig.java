package com.expenseshield.reimbursement.config;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.ExchangeBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.DefaultJackson2JavaTypeMapper;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Declares the shared topic exchange and the {@code approval.approved.reimbursement} queue this
 * service consumes. The queue is durable and bound to {@code expense.events} on key
 * {@code approval.approved}; declaring it here (idempotent — approval-service declares the same)
 * guarantees the queue exists on this side, so APPROVAL_APPROVED messages published while this
 * service is down are retained and processed after it restarts.
 */
@Configuration
public class RabbitConfig {

    @Value("${messaging.exchange.expense-events}")
    private String expenseEventsExchange;

    @Value("${messaging.queue.approval-approved}")
    private String approvalApprovedQueue;

    @Value("${messaging.routing-key.approval-approved}")
    private String approvalApprovedKey;

    @Bean
    public TopicExchange expenseEventsExchange() {
        return ExchangeBuilder.topicExchange(expenseEventsExchange).durable(true).build();
    }

    @Bean
    public Queue approvalApprovedQueue() {
        return QueueBuilder.durable(approvalApprovedQueue).build();
    }

    @Bean
    public Binding approvalApprovedBinding() {
        return BindingBuilder.bind(approvalApprovedQueue())
                .to(expenseEventsExchange())
                .with(approvalApprovedKey);
    }

    /**
     * JSON converter that trusts the listener parameter type (INFERRED) rather than the
     * {@code __TypeId__} header, so events (published as records by approval-service) bind to
     * {@code ApprovalApprovedEvent} on this side.
     */
    @Bean
    public Jackson2JsonMessageConverter messageConverter() {
        var converter = new Jackson2JsonMessageConverter();
        var typeMapper = new DefaultJackson2JavaTypeMapper();
        typeMapper.setTypePrecedence(DefaultJackson2JavaTypeMapper.TypePrecedence.INFERRED);
        typeMapper.setTrustedPackages("com.expenseshield.common.events", "java.util", "java.lang");
        converter.setJavaTypeMapper(typeMapper);
        return converter;
    }
}
