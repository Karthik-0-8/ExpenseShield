#!/usr/bin/env bash
# ExpenseShield — gRPC Demo
#
# Demonstrates the synchronous gRPC call from expense-service → policy-service.
#
# Phases:
#   1. Eligible  — TRAVEL ₹3,000  → policyOutcome: ELIGIBLE  → status: PENDING_APPROVAL
#   2. Flagged   — MEALS  ₹50,000 → policyOutcome: FLAGGED   → status: FLAGGED
#   3. Rejected  — duplicate receipt reference → status: REJECTED (expense-service guard)
#
# Key files shown:
#   contracts/src/main/proto/policy_evaluation.proto          (gRPC contract)
#   expense-service/.../grpc/PolicyGrpcClient.java            (@GrpcClient + @CircuitBreaker)
#   policy-service/.../grpc/PolicyEvaluationGrpcService.java  (server implementation)
#
# Requires: all services running via Docker Compose, curl, python3

set -uo pipefail

EXPENSE_URL="http://localhost:8081"
CB_URL="$EXPENSE_URL/actuator/circuitbreakers"

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
BOLD='\033[1m'
NC='\033[0m'

banner() { echo -e "\n${BOLD}${BLUE}╔══════════════════════════════════════════╗${NC}"
           echo -e "${BOLD}${BLUE}║  $1${NC}"
           echo -e "${BOLD}${BLUE}╚══════════════════════════════════════════╝${NC}"; }
phase()  { echo -e "\n${BOLD}${MAGENTA}━━━  $1  ━━━${NC}"; }
step()   { echo -e "\n${CYAN}▶ $1${NC}"; }
ok()     { echo -e "  ${GREEN}✓${NC} $1"; }
fail()   { echo -e "  ${RED}✗${NC} $1"; }
info()   { echo -e "  ${YELLOW}→${NC} $1"; }
code()   { echo -e "  ${BOLD}$1${NC}"; }

pause() { echo -e "\n${YELLOW}  [ press Enter to continue ]${NC}"; read -r; }

# ── helpers ────────────────────────────────────────────────────────────────────

create_expense() {
  local emp="$1" cat="$2" amt="$3" desc="$4" rcpt="$5"
  curl -sf -X POST "$EXPENSE_URL/api/expenses" \
    -H "Content-Type: application/json" \
    -d "{\"employeeId\":\"$emp\",\"category\":\"$cat\",\"amountInr\":$amt,\"description\":\"$desc\",\"receiptReference\":\"$rcpt\"}"
}

submit_expense() {
  curl -sf -X POST "$EXPENSE_URL/api/expenses/$1/submit"
}

extract() { python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('$1','—'))" 2>/dev/null; }

cb_state() {
  curl -sf "$CB_URL" | python3 -c "
import sys, json
d = json.load(sys.stdin)['circuitBreakers']['policy-service']
print(f\"  state={d['state']}  bufferedCalls={d['bufferedCalls']}  failedCalls={d['failedCalls']}\")" 2>/dev/null
}

TS=$(date +%s)

# ── intro ──────────────────────────────────────────────────────────────────────

banner "ExpenseShield — gRPC Demo"

echo ""
echo -e "  ${BOLD}What this shows:${NC}"
echo "  When an employee submits an expense, expense-service makes a"
echo "  synchronous gRPC call to policy-service on port 9090."
echo "  The policyOutcome field in the response is the direct gRPC return value."
echo ""
echo -e "  ${BOLD}Contract:${NC}  contracts/src/main/proto/policy_evaluation.proto"
echo -e "  ${BOLD}Client:${NC}    expense-service/.../grpc/PolicyGrpcClient.java"
echo -e "  ${BOLD}Server:${NC}    policy-service/.../grpc/PolicyEvaluationGrpcService.java"

pause

# ── circuit breaker state before ──────────────────────────────────────────────

step "Circuit breaker state BEFORE any calls"
cb_state
info "bufferedCalls will increase by 1 for each gRPC call we make"

pause

# ── phase 1: eligible ─────────────────────────────────────────────────────────

phase "Phase 1 — ELIGIBLE expense (TRAVEL ₹3,000)"

step "Creating draft expense…"
RESP=$(create_expense "EMP-GRPC-DEMO" "TRAVEL" 3000 "Client visit Bangalore" "RCPT-GRPC-$TS")
ID=$(echo "$RESP" | extract id)
ok "Draft created  id=${ID:0:8}…  status=$(echo "$RESP" | extract status)"

step "Submitting → triggers gRPC call to policy-service…"
RESP=$(submit_expense "$ID")
STATUS=$(echo "$RESP" | extract status)
OUTCOME=$(echo "$RESP" | extract policyOutcome)
REASON=$(echo "$RESP" | extract policyViolationReason)

echo ""
echo -e "  ${BOLD}Response:${NC}"
code "    status            → $STATUS"
code "    policyOutcome     → $OUTCOME"
code "    policyViolation   → $REASON"
echo ""

if [[ "$OUTCOME" == "ELIGIBLE" ]]; then
  ok "gRPC returned ELIGIBLE — expense moved to PENDING_APPROVAL"
  info "expense-service has zero policy logic; the outcome came entirely from policy-service over gRPC"
else
  fail "Unexpected outcome: $OUTCOME"
fi

step "Circuit breaker state AFTER first gRPC call"
cb_state

pause

# ── phase 2: flagged ──────────────────────────────────────────────────────────

phase "Phase 2 — FLAGGED expense (MEALS ₹50,000)"

step "Creating high-value MEALS expense…"
RESP=$(create_expense "EMP-GRPC-DEMO" "MEALS" 50000 "Team dinner" "RCPT-GRPC-MEALS-$TS")
ID2=$(echo "$RESP" | extract id)
ok "Draft created  id=${ID2:0:8}…"

step "Submitting → gRPC call will return FLAGGED…"
RESP=$(submit_expense "$ID2")
STATUS2=$(echo "$RESP" | extract status)
OUTCOME2=$(echo "$RESP" | extract policyOutcome)
REASON2=$(echo "$RESP" | extract policyViolationReason)

echo ""
echo -e "  ${BOLD}Response:${NC}"
code "    status            → $STATUS2"
code "    policyOutcome     → $OUTCOME2"
code "    policyViolation   → $REASON2"
echo ""

if [[ "$OUTCOME2" == "FLAGGED" ]]; then
  ok "gRPC returned FLAGGED — policy-service evaluated the amount against MEALS limit"
  info "The violation reason was constructed inside policy-service and returned over gRPC"
else
  info "Outcome: $OUTCOME2 (policy rules may differ in your environment)"
fi

step "Circuit breaker state AFTER second gRPC call"
cb_state

pause

# ── phase 3: rejected (duplicate receipt) ─────────────────────────────────────

phase "Phase 3 — REJECTED (duplicate receipt reference)"

step "Submitting a second expense with the SAME receipt reference as Phase 1…"
RESP=$(create_expense "EMP-GRPC-DEMO" "TRAVEL" 3000 "Duplicate receipt test" "RCPT-GRPC-$TS")
ID3=$(echo "$RESP" | extract id)
RESP=$(submit_expense "$ID3")
STATUS3=$(echo "$RESP" | extract status)
OUTCOME3=$(echo "$RESP" | extract policyOutcome)

echo ""
echo -e "  ${BOLD}Response:${NC}"
code "    status            → $STATUS3"
code "    policyOutcome     → $OUTCOME3"
echo ""

if [[ "$STATUS3" == "REJECTED" ]]; then
  ok "Rejected by expense-service's duplicate receipt guard — gRPC was NOT called"
  info "expense-service checks duplicates before making the gRPC call (saves a network hop)"
else
  info "Status: $STATUS3"
fi

pause

# ── summary ───────────────────────────────────────────────────────────────────

banner "Summary"

echo ""
echo -e "  ${BOLD}gRPC contract${NC}   contracts/src/main/proto/policy_evaluation.proto"
echo "  EvaluateExpense RPC — request carries category + amount + receiptRef"
echo "  Response carries outcome (ELIGIBLE | FLAGGED | REJECTED) + reason"
echo ""
echo -e "  ${BOLD}Client side${NC}     expense-service/.../grpc/PolicyGrpcClient.java"
echo "  @GrpcClient injects a type-safe blocking stub (no REST, no JSON)"
echo "  @CircuitBreaker wraps the call — policy-service outage won't hang submits"
echo ""
echo -e "  ${BOLD}Server side${NC}     policy-service/.../grpc/PolicyEvaluationGrpcService.java"
echo "  @GrpcService registers the handler on port 9090"
echo "  Delegates to PolicyService.evaluate() for the actual rule check"
echo ""
step "Final circuit breaker state"
cb_state
echo ""
ok "Demo complete"
