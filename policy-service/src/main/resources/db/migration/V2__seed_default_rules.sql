INSERT INTO policy_rules (id, category, max_amount_inr, active)
VALUES
    (gen_random_uuid(), 'TRAVEL',         15000.00, true),
    (gen_random_uuid(), 'ACCOMMODATION',  10000.00, true),
    (gen_random_uuid(), 'MEALS',           2000.00, true),
    (gen_random_uuid(), 'OFFICE_SUPPLIES', 5000.00, true);
