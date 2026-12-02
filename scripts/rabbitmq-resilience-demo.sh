#!/usr/bin/env bash
# ExpenseShield — RabbitMQ Failure Resilience Demo
#
# Demonstrates durable queue resilience: messages published while the consumer
# (reimbursement-service) is down are retained in RabbitMQ and processed after restart.
#
# Phases:
#   1. Baseline  — all services UP, full happy path: submit → approve → REIMBURSED
#   2. Failure   — stop reimbursement-service, approve a new expense
#                  → event sits in durable queue, expense stuck at APPROVED
#   3. Queue     — verify undelivered message in RabbitMQ management API
#   4. Recovery  — restart reimbursement-service, queued event consumed
#                  → expense transitions to REIMBURSED
#
# Queue: approval.approved.reimbursement  (durable, bound to expense.events / approval.approved)
# Requires: all 4 services + RabbitMQ running, curl, python3

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

EXPENSE_URL="http://localhost:8081"
APPROVAL_URL="http://localhost:8083"
REIMB_URL="http://localhost:8084"
RABBITMQ_API="http://localhost:15672/api"
RABBITMQ_USER="guest"
RABBITMQ_PASS="guest"
REIMB_PORT=8084
QUEUE_NAME="approval.approved.reimbursement"

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

banner() { echo -e "\n${BOLD}${BLUE}╔══════════════════════════════════════════╗${NC}"; \
           echo -e "${BOLD}${BLUE}║  $1${NC}"; \
           echo -e "${BOLD}${BLUE}╚══════════════════════════════════════════╝${NC}"; }
step()   { echo -e "\n${CYAN}▶ $1${NC}"; }
ok()     { echo -e "  ${GREEN}✓${NC} $1"; }
fail()   { echo -e "  ${RED}✗${NC} $1"; }
info()   { echo -e "  ${YELLOW}→${NC} $1"; }

jget() { echo "$1" | python3 -c "import sys,json; print(json.load(sys.stdin).get('$2',''))" 2>/dev/null || true; }

reimb_pid() { lsof -ti tcp:$REIMB_PORT -sTCP:LISTEN 2>/dev/null || true; }

queue_stats() {
  curl -sf -u "$RABBITMQ_USER:$RABBITMQ_PASS" \
    "$RABBITMQ_API/queues/%2F/$QUEUE_NAME" 2>/dev/null | python3 -c "
import sys,json
q=json.load(sys.stdin)
print('messages={messages}  ready={messages_ready}  consumers={consumers}'.format(**q))
" 2>/dev/null || echo "(unavailable)"
}

exp_status() {
  curl -sf "$EXPENSE_URL/api/expenses/$1" 2>/dev/null | python3 -c "
import sys,json; print(json.load(sys.stdin).get('status','?'))" 2>/dev/null || echo "?"
}

TS=$(date +%s)
IDX=0

new_expense() {
  # IDX must be incremented before calling this
  curl -sf -X POST "$EXPENSE_URL/api/expenses" \
    -H "Content-Type: application/json" \
    -d "{\"employeeId\":\"RMQ-DEMO\",\"category\":\"TRAVEL\",\"amountInr\":5000,\"description\":\"RMQ demo $IDX\",\"receiptReference\":\"RCPT-RMQ-$TS-$IDX\"}" \
    2>/dev/null || echo "{}"
}

wait_approval_task() {
  local exp_id=$1 task_id=""
  for i in $(seq 1 10); do
    sleep 1
    local tasks
    tasks=$(curl -sf "$APPROVAL_URL/api/approvals" 2>/dev/null || echo "[]")
    task_id=$(echo "$tasks" | python3 -c "
import sys,json
items=json.load(sys.stdin)
match=[t for t in items if str(t.get('expenseId',''))=='$exp_id' and t.get('status')=='PENDING']
print(match[0]['id'] if match else '')" 2>/dev/null || true)
    [[ -n "$task_id" ]] && { echo "$task_id"; return; }
  done
  echo ""
}

# ─────────────────────────────────────────────────────────────────────────────
banner "Phase 1 — Baseline (all services UP)"

step "Checking all services are healthy..."
ALL_UP=true
for entry in "expense-service:$EXPENSE_URL" "approval-service:$APPROVAL_URL" "reimbursement-service:$REIMB_URL"; do
  name="${entry%%:*}"; url="${entry#*:}"
  status=$(curl -s "$url/actuator/health" 2>/dev/null | python3 -c "
import sys,json; print(json.load(sys.stdin).get('status','DOWN'))" 2>/dev/null || echo "DOWN")
  if [[ "$status" == "UP" ]]; then ok "$name UP"
  else fail "$name DOWN — start it first"; ALL_UP=false; fi
done
# Check RabbitMQ management API
rmq=$(curl -sf -u "$RABBITMQ_USER:$RABBITMQ_PASS" "$RABBITMQ_API/overview" 2>/dev/null | python3 -c "
import sys,json; print(json.load(sys.stdin).get('rabbitmq_version','?'))" 2>/dev/null || echo "")
[[ -n "$rmq" ]] && ok "RabbitMQ management API (v$rmq)" || { fail "RabbitMQ management API not reachable — is RabbitMQ running?"; ALL_UP=false; }
[[ "$ALL_UP" == "false" ]] && exit 1

step "Queue state before demo..."
echo "    $QUEUE_NAME: $(queue_stats)"

step "Baseline: submit → approve → verify REIMBURSED (proves full pipeline works)..."
IDX=$((IDX + 1)); DRAFT=$(new_expense); EXP1_ID=$(jget "$DRAFT" "id")
[[ -n "$EXP1_ID" ]] && ok "Draft created ($EXP1_ID)" || { fail "Could not create draft"; exit 1; }

SUBMIT=$(curl -sf -X POST "$EXPENSE_URL/api/expenses/$EXP1_ID/submit" 2>/dev/null || echo "{}")
ST=$(jget "$SUBMIT" "status")
[[ "$ST" == "PENDING_APPROVAL" || "$ST" == "FLAGGED" ]] && ok "Submitted → $ST" || { fail "Submit failed: $ST"; exit 1; }

info "Waiting for approval task (RabbitMQ → approval-service)..."
TASK1_ID=$(wait_approval_task "$EXP1_ID")
[[ -n "$TASK1_ID" ]] && ok "Approval task created ($TASK1_ID)" || { fail "No approval task found"; exit 1; }

curl -sf -X POST "$APPROVAL_URL/api/approvals/$TASK1_ID/approve" \
  -H "Content-Type: application/json" -d '{"comment":"Baseline approval"}' > /dev/null
info "Approved. Waiting for reimbursement (RabbitMQ → reimbursement-service)..."
for i in $(seq 1 10); do
  sleep 1
  FINAL=$(exp_status "$EXP1_ID")
  [[ "$FINAL" == "REIMBURSED" ]] && { ok "Expense → REIMBURSED ✓ (full pipeline confirmed)"; break; }
  echo "    ${i}s — $FINAL"
  [[ $i -eq 10 ]] && fail "Not reimbursed after 10s — got $FINAL"
done

# ─────────────────────────────────────────────────────────────────────────────
banner "Phase 2 — Failure (stop reimbursement-service)"

REIMB_PIDS=$(reimb_pid)
[[ -z "$REIMB_PIDS" ]] && { fail "reimbursement-service not found on :$REIMB_PORT"; exit 1; }

step "Stopping reimbursement-service (PIDs: $(echo $REIMB_PIDS | tr '\n' ' '))..."
echo "$REIMB_PIDS" | xargs kill 2>/dev/null || true
sleep 2
NEW_PIDS=$(reimb_pid)
[[ -z "$NEW_PIDS" ]] && ok "reimbursement-service stopped" || fail "Still running (PIDs $NEW_PIDS)"

info "RabbitMQ queue now has 0 consumers — messages will accumulate"
echo "    $QUEUE_NAME: $(queue_stats)"

step "Submitting a new expense while reimbursement-service is DOWN..."
IDX=$((IDX + 1)); DRAFT=$(new_expense); EXP2_ID=$(jget "$DRAFT" "id")
[[ -n "$EXP2_ID" ]] && ok "Draft created ($EXP2_ID)" || { fail "Could not create draft"; exit 1; }

SUBMIT2=$(curl -sf -X POST "$EXPENSE_URL/api/expenses/$EXP2_ID/submit" 2>/dev/null || echo "{}")
ST2=$(jget "$SUBMIT2" "status")
[[ "$ST2" == "PENDING_APPROVAL" || "$ST2" == "FLAGGED" ]] && ok "Submitted → $ST2" || { fail "Submit failed: $ST2"; exit 1; }

info "Waiting for approval task..."
TASK2_ID=$(wait_approval_task "$EXP2_ID")
[[ -n "$TASK2_ID" ]] && ok "Approval task created ($TASK2_ID)" || { fail "No approval task found"; exit 1; }

step "Approving the task (approval-service publishes to RabbitMQ)..."
curl -sf -X POST "$APPROVAL_URL/api/approvals/$TASK2_ID/approve" \
  -H "Content-Type: application/json" -d '{"comment":"Approved while reimb is down"}' > /dev/null
sleep 2

STUCK=$(exp_status "$EXP2_ID")
if [[ "$STUCK" == "APPROVED" ]]; then
  ok "Expense is APPROVED — reimbursement event is queued, not yet consumed ✓"
else
  info "Expense status: $STUCK (expected APPROVED while service is down)"
fi

# ─────────────────────────────────────────────────────────────────────────────
banner "Phase 3 — Verify message is queued in RabbitMQ"

step "RabbitMQ queue stats (should show 1+ ready message, 0 consumers)..."
QSTATS=$(curl -sf -u "$RABBITMQ_USER:$RABBITMQ_PASS" "$RABBITMQ_API/queues/%2F/$QUEUE_NAME" 2>/dev/null || echo "{}")
MSG_COUNT=$(echo "$QSTATS" | python3 -c "import sys,json; print(json.load(sys.stdin).get('messages_ready',0))" 2>/dev/null || echo "?")
CONSUMERS=$(echo "$QSTATS" | python3 -c "import sys,json; print(json.load(sys.stdin).get('consumers',0))" 2>/dev/null || echo "?")
echo "    $QUEUE_NAME: $(queue_stats)"

if [[ "$MSG_COUNT" -ge 1 ]] 2>/dev/null; then
  ok "$MSG_COUNT message(s) waiting in durable queue — will survive even a broker restart ✓"
else
  info "messages_ready=$MSG_COUNT (may already be 0 if approval-service pre-acked)"
fi
[[ "$CONSUMERS" == "0" ]] && ok "0 consumers — no one is reading the queue right now ✓" || info "consumers=$CONSUMERS"

info "Expense $EXP2_ID is still: $(exp_status "$EXP2_ID")"

# ─────────────────────────────────────────────────────────────────────────────
banner "Phase 4 — Recovery (restart reimbursement-service)"

step "Restarting reimbursement-service..."
nohup mvn -f "$PROJECT_DIR/pom.xml" -pl reimbursement-service spring-boot:run -q >> /tmp/reimb.log 2>&1 &
RESTART_PID=$!
info "reimbursement-service restarting (PID $RESTART_PID) — waiting for it to come up..."

for i in $(seq 1 15); do
  sleep 2
  NEW_PIDS=$(reimb_pid)
  if [[ -n "$NEW_PIDS" ]]; then
    ok "reimbursement-service back up (PIDs: $(echo $NEW_PIDS | tr '\n' ' ')) after $((i*2))s"
    break
  fi
  echo "    ... still starting ($((i*2))s)"
  [[ $i -eq 15 ]] && { fail "reimbursement-service did not come back — start it manually"; exit 1; }
done

info "Service reconnected to RabbitMQ — consuming queued messages..."
echo "    $QUEUE_NAME: $(queue_stats)"

step "Waiting for queued event to be consumed → expense REIMBURSED (up to 20s)..."
for i in $(seq 1 20); do
  sleep 1
  STATUS=$(exp_status "$EXP2_ID")
  QSTATS_NOW=$(queue_stats)
  echo "    ${i}s — expense=$STATUS  queue=$QSTATS_NOW"
  if [[ "$STATUS" == "REIMBURSED" ]]; then
    ok "Expense → REIMBURSED ✓  (queued event processed after restart)"
    break
  fi
  [[ $i -eq 20 ]] && fail "Expense still $STATUS after 20s — check reimb service logs: tail /tmp/reimb.log"
done

REIMB=$(curl -sf "$REIMB_URL/api/reimbursements/expense/$EXP2_ID" 2>/dev/null || echo "{}")
PAY_REF=$(jget "$REIMB" "paymentReference")
[[ -n "$PAY_REF" ]] && ok "Reimbursement record created (paymentRef=$PAY_REF)" || info "No reimbursement record yet"

echo -e "\n${BOLD}${GREEN}Demo complete.${NC}"
echo -e "${YELLOW}Summary:${NC}"
echo -e "  Durable queue    → messages survive consumer restarts (RabbitMQ persists them)"
echo -e "  At-least-once    → message delivered when consumer comes back online"
echo -e "  Loose coupling   → approval-service unaware reimbursement-service was down"
echo -e "  Zero data loss   → no manual intervention needed after restart"
