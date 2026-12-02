#!/usr/bin/env bash
# ExpenseShield — End-to-End Test Script
# Tests the full claim lifecycle across all 4 services.
# Prerequisites: all 4 services running, PostgreSQL, RabbitMQ active.
# Run from any directory: ./scripts/e2e-test.sh

set -uo pipefail   # -e omitted: test failures continue; critical ones use explicit exit 1

EXPENSE_URL="http://localhost:8081"
POLICY_URL="http://localhost:8082"
APPROVAL_URL="http://localhost:8083"
REIMB_URL="http://localhost:8084"

GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

PASS=0
FAIL=0

pass() { echo -e "${GREEN}  PASS${NC} $1"; PASS=$((PASS + 1)); }
fail() { echo -e "${RED}  FAIL${NC} $1 — $2"; FAIL=$((FAIL + 1)); }
section() { echo -e "\n${BLUE}══ $1 ══${NC}"; }

jget() {
  # jget <json-string> <field>  — returns field value or empty string
  echo "$1" | python3 -c "import sys,json; print(json.load(sys.stdin).get('$2',''))" 2>/dev/null || true
}

jget_list_match() {
  # jget_list_match <json-array-string> <field> <value>  — returns id of first matching object
  echo "$1" | python3 -c "
import sys,json
items=json.load(sys.stdin)
match=[t for t in items if str(t.get('$2',''))=='$3']
print(match[0]['id'] if match else '')
" 2>/dev/null || true
}

# ── Health checks ─────────────────────────────────────────────────────────────
section "Health Checks"
ALL_UP=true
for entry in "expense-service:$EXPENSE_URL" "policy-service:$POLICY_URL" "approval-service:$APPROVAL_URL" "reimbursement-service:$REIMB_URL"; do
  name="${entry%%:*}"; url="${entry#*:}"
  status=$(curl -sf "$url/actuator/health" | python3 -c "import sys,json; print(json.load(sys.stdin).get('status','DOWN'))" 2>/dev/null || echo "DOWN")
  if [[ "$status" == "UP" ]]; then
    pass "$name is UP"
  else
    fail "$name health" "got '$status' — is the service running?"
    ALL_UP=false
  fi
done
if [[ "$ALL_UP" == "false" ]]; then
  echo -e "\n${RED}One or more services are down. Start them and retry.${NC}"
  exit 1
fi

TS=$(date +%s)

# ── Test 1: Happy path — TRAVEL ₹5000 → ELIGIBLE → APPROVED → REIMBURSED ────
section "Test 1: Happy Path (TRAVEL ₹5000, within ₹15000 limit → REIMBURSED)"

echo "  Creating draft expense..."
RESP=$(curl -sf -X POST "$EXPENSE_URL/api/expenses" \
  -H "Content-Type: application/json" \
  -d "{\"employeeId\":\"EMP-$TS\",\"category\":\"TRAVEL\",\"amountInr\":5000,\"description\":\"Client visit\",\"receiptReference\":\"RCPT-$TS-1\"}") || { fail "Create draft" "curl failed"; exit 1; }
EXP_ID=$(jget "$RESP" "id")
[[ -n "$EXP_ID" ]] && pass "Draft created ($EXP_ID)" || { fail "Create draft" "empty id in: $RESP"; exit 1; }

echo "  Submitting expense (triggers gRPC → Policy → RabbitMQ publish)..."
SUBMIT=$(curl -sf -X POST "$EXPENSE_URL/api/expenses/$EXP_ID/submit") || { fail "Submit" "curl failed"; }
ST=$(jget "$SUBMIT" "status")
OUTCOME=$(jget "$SUBMIT" "policyOutcome")
[[ "$ST" == "PENDING_APPROVAL" ]] && pass "Submitted → PENDING_APPROVAL (policy=$OUTCOME)" || fail "Submit" "status=$ST outcome=$OUTCOME"

echo "  Waiting for RabbitMQ consumer (approval-service creates task)..."
sleep 4
TASKS=$(curl -sf "$APPROVAL_URL/api/approvals") || TASKS="[]"
TASK_ID=$(jget_list_match "$TASKS" "expenseId" "$EXP_ID")
[[ -n "$TASK_ID" ]] && pass "Approval task created ($TASK_ID)" || fail "Approval task" "not found for expenseId=$EXP_ID"

echo "  Approving task..."
APPROVED=$(curl -sf -X POST "$APPROVAL_URL/api/approvals/$TASK_ID/approve" \
  -H "Content-Type: application/json" \
  -d '{"comment":"Looks good"}') || APPROVED="{}"
TASK_ST=$(jget "$APPROVED" "status")
[[ "$TASK_ST" == "APPROVED" ]] && pass "Task approved" || fail "Approve task" "status=$TASK_ST"

echo "  Waiting for expense-service REST callback (expense → APPROVED or quickly REIMBURSED)..."
sleep 2
EXP_ST=$(curl -sf "$EXPENSE_URL/api/expenses/$EXP_ID" | python3 -c "import sys,json; print(json.load(sys.stdin)['status'])" 2>/dev/null || echo "ERROR")
[[ "$EXP_ST" == "APPROVED" || "$EXP_ST" == "REIMBURSED" ]] && pass "Expense → $EXP_ST (approval callback worked)" || fail "Expense after approval" "status=$EXP_ST"

echo "  Waiting for reimbursement-service (RabbitMQ approval.approved event)..."
sleep 5
REIMB=$(curl -sf "$REIMB_URL/api/reimbursements/expense/$EXP_ID") || REIMB="{}"
REIMB_ST=$(jget "$REIMB" "status")
PAY_REF=$(jget "$REIMB" "paymentReference")
[[ "$REIMB_ST" == "COMPLETED" ]] && pass "Reimbursement COMPLETED (ref=$PAY_REF)" || fail "Reimbursement" "status=$REIMB_ST"

echo "  Waiting for expense-service callback (expense → REIMBURSED)..."
sleep 2
FINAL=$(curl -sf "$EXPENSE_URL/api/expenses/$EXP_ID" | python3 -c "import sys,json; print(json.load(sys.stdin)['status'])" 2>/dev/null || echo "ERROR")
[[ "$FINAL" == "REIMBURSED" ]] && pass "Expense → REIMBURSED ✓" || fail "Final status" "got $FINAL"

# ── Test 2: Over-limit — TRAVEL ₹20000 → FLAGGED → approved → REIMBURSED ────
section "Test 2: Over-limit (TRAVEL ₹20000 > ₹15000 limit → FLAGGED, then manager override → REIMBURSED)"

RESP2=$(curl -sf -X POST "$EXPENSE_URL/api/expenses" \
  -H "Content-Type: application/json" \
  -d "{\"employeeId\":\"EMP-$TS\",\"category\":\"TRAVEL\",\"amountInr\":20000,\"description\":\"Over-budget trip\",\"receiptReference\":\"RCPT-$TS-2\"}") || RESP2="{}"
EXP2_ID=$(jget "$RESP2" "id")

SUBMIT2=$(curl -sf -X POST "$EXPENSE_URL/api/expenses/$EXP2_ID/submit") || SUBMIT2="{}"
ST2=$(jget "$SUBMIT2" "status")
REASON2=$(jget "$SUBMIT2" "policyViolationReason")
[[ "$ST2" == "FLAGGED" ]] && pass "Over-limit → FLAGGED ($REASON2)" || fail "Over-limit flag" "status=$ST2"

sleep 4
TASKS2=$(curl -sf "$APPROVAL_URL/api/approvals") || TASKS2="[]"
TASK2_ID=$(jget_list_match "$TASKS2" "expenseId" "$EXP2_ID")
[[ -n "$TASK2_ID" ]] && pass "Approval task created for FLAGGED expense" || fail "Approval task (flagged)" "not found"

curl -sf -X POST "$APPROVAL_URL/api/approvals/$TASK2_ID/approve" \
  -H "Content-Type: application/json" \
  -d '{"comment":"Manager override — business critical"}' > /dev/null || true
sleep 7
FINAL2=$(curl -sf "$EXPENSE_URL/api/expenses/$EXP2_ID" | python3 -c "import sys,json; print(json.load(sys.stdin)['status'])" 2>/dev/null || echo "ERROR")
[[ "$FINAL2" == "REIMBURSED" ]] && pass "FLAGGED → approved → REIMBURSED ✓" || fail "Flagged claim reimbursement" "status=$FINAL2"

# ── Test 3: Duplicate receipt ─────────────────────────────────────────────────
section "Test 3: Duplicate Receipt (same receiptReference as Test 1 → REJECTED immediately)"

RESP3=$(curl -sf -X POST "$EXPENSE_URL/api/expenses" \
  -H "Content-Type: application/json" \
  -d "{\"employeeId\":\"EMP-$TS\",\"category\":\"MEALS\",\"amountInr\":500,\"description\":\"Dup claim\",\"receiptReference\":\"RCPT-$TS-1\"}") || RESP3="{}"
DUP_ID=$(jget "$RESP3" "id")

DUP_SUBMIT=$(curl -sf -X POST "$EXPENSE_URL/api/expenses/$DUP_ID/submit") || DUP_SUBMIT="{}"
DUP_ST=$(jget "$DUP_SUBMIT" "status")
DUP_REASON=$(jget "$DUP_SUBMIT" "policyViolationReason")
if [[ "$DUP_ST" == "REJECTED" && "$DUP_REASON" == *"Duplicate"* ]]; then
  pass "Duplicate receipt → REJECTED ($DUP_REASON)"
else
  fail "Duplicate rejection" "status=$DUP_ST reason=$DUP_REASON"
fi

# ── Test 4: Reject flow ───────────────────────────────────────────────────────
section "Test 4: Reviewer rejects claim → expense REJECTED"

RESP4=$(curl -sf -X POST "$EXPENSE_URL/api/expenses" \
  -H "Content-Type: application/json" \
  -d "{\"employeeId\":\"EMP-$TS\",\"category\":\"MEALS\",\"amountInr\":800,\"description\":\"Team lunch\",\"receiptReference\":\"RCPT-$TS-4\"}") || RESP4="{}"
EXP4_ID=$(jget "$RESP4" "id")

curl -sf -X POST "$EXPENSE_URL/api/expenses/$EXP4_ID/submit" > /dev/null || true
sleep 4

TASKS4=$(curl -sf "$APPROVAL_URL/api/approvals") || TASKS4="[]"
TASK4_ID=$(jget_list_match "$TASKS4" "expenseId" "$EXP4_ID")
[[ -n "$TASK4_ID" ]] && pass "Approval task created for reject test" || fail "Approval task (reject)" "not found"

curl -sf -X POST "$APPROVAL_URL/api/approvals/$TASK4_ID/reject" \
  -H "Content-Type: application/json" \
  -d '{"reason":"Missing original receipt"}' > /dev/null || true
sleep 2

FINAL4=$(curl -sf "$EXPENSE_URL/api/expenses/$EXP4_ID" | python3 -c "import sys,json; print(json.load(sys.stdin)['status'])" 2>/dev/null || echo "ERROR")
[[ "$FINAL4" == "REJECTED" ]] && pass "Reviewer rejection → expense REJECTED ✓" || fail "Reject flow" "status=$FINAL4"

# ── Test 5: Draft CRUD ────────────────────────────────────────────────────────
section "Test 5: Draft CRUD (create / read / update / delete)"

DRAFT=$(curl -sf -X POST "$EXPENSE_URL/api/expenses" \
  -H "Content-Type: application/json" \
  -d "{\"employeeId\":\"EMP-CRUD\",\"category\":\"OFFICE_SUPPLIES\",\"amountInr\":1000,\"description\":\"Pens\",\"receiptReference\":\"RCPT-CRUD-$TS\"}") || DRAFT="{}"
DRAFT_ID=$(jget "$DRAFT" "id")
[[ -n "$DRAFT_ID" ]] && pass "CREATE draft ($DRAFT_ID)" || fail "CREATE" "empty id"

GET=$(curl -sf "$EXPENSE_URL/api/expenses/$DRAFT_ID") || GET="{}"
GET_ST=$(jget "$GET" "status")
[[ "$GET_ST" == "DRAFT" ]] && pass "READ → status=DRAFT" || fail "READ" "status=$GET_ST"

UPD=$(curl -sf -X PUT "$EXPENSE_URL/api/expenses/$DRAFT_ID" \
  -H "Content-Type: application/json" \
  -d "{\"category\":\"OFFICE_SUPPLIES\",\"amountInr\":1200,\"description\":\"Pens and notebooks\",\"receiptReference\":\"RCPT-CRUD-$TS\"}") || UPD="{}"
UPD_AMT=$(jget "$UPD" "amountInr")
UPD_AMT_INT=$(echo "$UPD_AMT" | python3 -c "import sys; print(int(float(sys.stdin.read().strip() or 0)))" 2>/dev/null || echo "0")
[[ "$UPD_AMT_INT" == "1200" ]] && pass "UPDATE → amountInr=1200" || fail "UPDATE" "amountInr=$UPD_AMT"

DEL_CODE=$(curl -sf -o /dev/null -w "%{http_code}" -X DELETE "$EXPENSE_URL/api/expenses/$DRAFT_ID") || DEL_CODE="000"
[[ "$DEL_CODE" == "204" ]] && pass "DELETE → 204 No Content" || fail "DELETE" "HTTP $DEL_CODE"

# ── Test 6: Policy rules CRUD ─────────────────────────────────────────────────
section "Test 6: Policy-service rules API (list, get, update, reset)"

RULES=$(curl -sf "$POLICY_URL/api/policies") || RULES="[]"
RULE_COUNT=$(echo "$RULES" | python3 -c "import sys,json; print(len(json.load(sys.stdin)))" 2>/dev/null || echo "0")
[[ "$RULE_COUNT" -ge 4 ]] && pass "Policy rules seeded ($RULE_COUNT rules)" || fail "Policy rules" "expected ≥4, got $RULE_COUNT"

# Find the MEALS rule id for update/reset test
MEALS_ID=$(echo "$RULES" | python3 -c "
import sys,json
rules=json.load(sys.stdin)
match=[r for r in rules if r.get('category')=='MEALS']
print(match[0]['id'] if match else '')
" 2>/dev/null || true)
[[ -n "$MEALS_ID" ]] && pass "GET MEALS rule by list ($MEALS_ID)" || fail "GET MEALS rule" "not found in list"

# Update MEALS limit to 2500
UPD_RULE=$(curl -sf -X PUT "$POLICY_URL/api/policies/$MEALS_ID" \
  -H "Content-Type: application/json" \
  -d '{"category":"MEALS","maxAmountInr":2500,"active":true}') || UPD_RULE="{}"
NEW_LIMIT=$(jget "$UPD_RULE" "maxAmountInr")
NEW_LIMIT_INT=$(echo "$NEW_LIMIT" | python3 -c "import sys; print(int(float(sys.stdin.read().strip() or 0)))" 2>/dev/null || echo "0")
[[ "$NEW_LIMIT_INT" == "2500" ]] && pass "UPDATE MEALS limit → ₹2500" || fail "UPDATE policy rule" "maxAmountInr=$NEW_LIMIT"

# Reset MEALS limit back to 2000
RESET_RULE=$(curl -sf -X PUT "$POLICY_URL/api/policies/$MEALS_ID" \
  -H "Content-Type: application/json" \
  -d '{"category":"MEALS","maxAmountInr":2000,"active":true}') || RESET_RULE="{}"
RESET_LIMIT=$(jget "$RESET_RULE" "maxAmountInr")
RESET_LIMIT_INT=$(echo "$RESET_LIMIT" | python3 -c "import sys; print(int(float(sys.stdin.read().strip() or 0)))" 2>/dev/null || echo "0")
[[ "$RESET_LIMIT_INT" == "2000" ]] && pass "RESET MEALS limit → ₹2000" || fail "RESET policy rule" "maxAmountInr=$RESET_LIMIT"

# ── Summary ───────────────────────────────────────────────────────────────────
echo -e "\n${BLUE}══ Results ══${NC}"
echo -e "${GREEN}Passed: $PASS${NC}   ${RED}Failed: $FAIL${NC}   Total: $((PASS + FAIL))"
if [[ $FAIL -eq 0 ]]; then
  echo -e "${GREEN}All tests passed ✓${NC}"
else
  echo -e "${RED}$FAIL test(s) failed${NC}"
fi
exit $FAIL
