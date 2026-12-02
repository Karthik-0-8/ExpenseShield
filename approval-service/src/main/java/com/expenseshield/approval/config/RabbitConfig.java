package com.expenseshield.approval.config;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.ExchangeBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.support.converter.DefaultJackson2JavaTypeMapper;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Declares the shared topic exchange and the two queues approval-service is responsible for:
 * <ul>
 *   <li>{@code expense.submitted.approval} — this service consumes EXPENSE_SUBMITTED events.</li>
 *   <li>{@code approval.approved.reimbursement} — reimbursement-service consumes APPROVAL_APPROVED
 *       events. Declared here (per the team contract) so the durable queue + binding exist before
 *       any approval is published; this is what lets reimbursement-service be offline during an
 *       approval and still process the queued message after it restarts.</li>
 * </ul>
 */
@Configuration
public class RabbitConfig {

    @Value("${messaging.exchange.expense-events}")
    private String expenseEventsExchange;

    @Value("${messaging.queue.expense-submitted}")
    private String expenseSubmittedQueue;

    @Value("${messaging.queue.approval-approved}")
    private String approvalApprovedQueue;

    @Value("${messaging.routing-key.expense-submitted}")
    private String expenseSubmittedKey;

    @Value("${messaging.routing-key.approval-approved}")
    private String approvalApprovedKey;

    @Bean
    public TopicExchange expenseEventsExchange() {
        return ExchangeBuilder.topicExchange(expenseEventsExchange).durable(true).build();
    }

    @Bean
    public Queue expenseSubmittedQueue() {
        return QueueBuilder.durable(expenseSubmittedQueue).build();
    }

    @Bean
    public Queue approvalApprovedQueue() {
        return QueueBuilder.durable(approvalApprovedQueue).build();
    }

    @Bean
    public Binding expenseSubmittedBinding() {
        return BindingBuilder.bind(expenseSubmittedQueue())
                .to(expenseEventsExchange())
                .with(expenseSubmittedKey);
    }

    @Bean
    public Binding approvalApprovedBinding() {
        return BindingBuilder.bind(approvalApprovedQueue())
                .to(expenseEventsExchange())
                .with(approvalApprovedKey);
    }

    /**
     * JSON converter configured to trust the listener method's parameter type (INFERRED) rather
     * than the {@code __TypeId__} header. The publisher (expense-service) sends a {@code Map}, so
     * the header would otherwise force a Map and our typed record listener would fail to bind.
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

    @Bean
    public RabbitTemplate rabbitTemplate(ConnectionFactory connectionFactory,
                                         Jackson2JsonMessageConverter converter) {
        var template = new RabbitTemplate(connectionFactory);
        template.setMessageConverter(converter);
        return template;
    }
}
