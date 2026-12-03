#!/usr/bin/env bash
# ExpenseShield — Circuit Breaker Demo
#
# Demonstrates Resilience4j circuit breaker on the Expense→Policy gRPC call.
#
# Phases:
#   1. Baseline  — policy-service UP,  submit succeeds (PENDING_APPROVAL)
#   2. Failure   — policy-service DOWN, 5 submits → 503, circuit opens (OPEN)
#   3. Open      — circuit OPEN, calls fail fast without touching gRPC
#   4. Recovery  — restart policy-service, circuit moves HALF-OPEN → CLOSED
#
# Requires: all services running via Docker Compose, curl, python3

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

EXPENSE_URL="http://localhost:8081"
POLICY_CONTAINER="es-policy-service"
POLICY_HEALTH_URL="http://localhost:8082/actuator/health"

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

banner()  { echo -e "\n${BOLD}${BLUE}╔══════════════════════════════════════════╗${NC}"; \
            echo -e "${BOLD}${BLUE}║  $1${NC}"; \
            echo -e "${BOLD}${BLUE}╚══════════════════════════════════════════╝${NC}"; }
step()    { echo -e "\n${CYAN}▶ $1${NC}"; }
ok()      { echo -e "  ${GREEN}✓${NC} $1"; }
fail()    { echo -e "  ${RED}✗${NC} $1"; }
info()    { echo -e "  ${YELLOW}→${NC} $1"; }

# Locate the docker binary (not always on PATH in every shell)
DOCKER=$(command -v docker 2>/dev/null \
  || ls ~/.docker/bin/docker /usr/local/bin/docker /usr/bin/docker 2>/dev/null | head -1 \
  || true)
[[ -z "$DOCKER" ]] && { echo "docker not found — install Docker Desktop"; exit 1; }

jget() { echo "$1" | python3 -c "import sys,json; print(json.load(sys.stdin).get('$2',''))" 2>/dev/null || true; }

cb_state() {
  curl -sf "$EXPENSE_URL/actuator/circuitbreakers" 2>/dev/null | python3 -c "
import sys,json
print(json.load(sys.stdin).get('circuitBreakers',{}).get('policy-service',{}).get('state','UNKNOWN'))
" 2>/dev/null || echo "UNKNOWN"
}

cb_stats() {
  curl -sf "$EXPENSE_URL/actuator/circuitbreakers" 2>/dev/null | python3 -c "
import sys,json
ps=json.load(sys.stdin).get('circuitBreakers',{}).get('policy-service',{})
print('state={state}  buffered={bufferedCalls}  failed={failedCalls}  notPermitted={notPermittedCalls}  failureRate={failureRate}'.format(**ps))
" 2>/dev/null || echo "(unavailable)"
}

policy_running() {
  # Returns 0 (true) if the container is running, 1 otherwise
  [[ "$("$DOCKER" inspect -f '{{.State.Running}}' "$POLICY_CONTAINER" 2>/dev/null)" == "true" ]]
}

policy_healthy() {
  local status
  status=$(curl -sf "$POLICY_HEALTH_URL" 2>/dev/null \
    | python3 -c "import sys,json; print(json.load(sys.stdin).get('status','DOWN'))" 2>/dev/null \
    || echo "DOWN")
  [[ "$status" == "UP" ]]
}

TS=$(date +%s)
IDX=0
new_draft() {
  curl -sf -X POST "$EXPENSE_URL/api/expenses" \
    -H "Content-Type: application/json" \
    -d "{\"employeeId\":\"CB-DEMO\",\"category\":\"TRAVEL\",\"amountInr\":5000,\"description\":\"CB demo $IDX\",\"receiptReference\":\"RCPT-CB-$TS-$IDX\"}" \
    2>/dev/null || echo "{}"
}

submit_and_show() {
  local label=$1 exp_id=$2
  local t_start t_end elapsed http_code body
  t_start=$(date +%s%N)
  body=$(curl -s -o /tmp/cb_resp.json -w "%{http_code}" -X POST "$EXPENSE_URL/api/expenses/$exp_id/submit")
  http_code=$body
  t_end=$(date +%s%N)
  elapsed=$(( (t_end - t_start) / 1000000 ))
  body=$(cat /tmp/cb_resp.json 2>/dev/null || echo "{}")
  local status msg reason
  status=$(jget "$body" "status")
  msg=$(jget "$body" "message")
  reason=$(jget "$body" "policyViolationReason")
  if [[ "$http_code" == "200" ]]; then
    local detail="$status"
    [[ -n "$reason" ]] && detail="$status ($reason)"
    ok "$label → HTTP 200 | $detail | ${elapsed}ms"
  elif [[ "$http_code" == "503" ]]; then
    fail "$label → HTTP 503 | $msg | ${elapsed}ms  ← policy unavailable ✓"
  else
    fail "$label → HTTP $http_code | ${elapsed}ms"
  fi
  echo "    Circuit: $(cb_stats)"
}

# ─────────────────────────────────────────────────────────────────────────────
banner "Phase 1 — Baseline (policy-service UP)"

step "Checking expense-service health..."
H=$(curl -s "$EXPENSE_URL/actuator/health" 2>/dev/null | python3 -c "import sys,json; print(json.load(sys.stdin).get('status','DOWN'))" 2>/dev/null || echo "DOWN")
if [[ "$H" == "DOWN" ]]; then
  PING=$(curl -sf --connect-timeout 3 "$EXPENSE_URL/api/expenses" 2>/dev/null && echo "OK" || echo "FAIL")
  if [[ "$PING" == "FAIL" ]]; then
    fail "expense-service is not responding — start it first"
    exit 1
  fi
  info "expense-service responding but health=DOWN (circuit breaker may be OPEN from prior run)"
  info "Waiting up to 15s for circuit to recover..."
  for i in $(seq 1 15); do
    sleep 1
    H2=$(curl -s "$EXPENSE_URL/actuator/health" 2>/dev/null | python3 -c "import sys,json; print(json.load(sys.stdin).get('status','DOWN'))" 2>/dev/null || echo "DOWN")
    [[ "$H2" == "UP" ]] && { ok "expense-service is UP"; break; }
    echo "    ${i}s — health=$H2 circuit=$(cb_state)"
    [[ $i -eq 15 ]] && info "expense-service still $H2 — proceeding anyway"
  done
else
  ok "expense-service is UP"
fi

step "Checking policy-service container ($POLICY_CONTAINER)..."
if policy_running; then
  ok "Container $POLICY_CONTAINER is running"
else
  fail "Container $POLICY_CONTAINER is not running — start it with: docker compose up -d policy-service"
  exit 1
fi
if policy_healthy; then
  ok "policy-service health → UP"
else
  fail "policy-service health → DOWN (container is running but service not ready yet)"
  exit 1
fi

step "Circuit breaker state before demo..."
echo "    $(cb_stats)"
INIT_STATE=$(cb_state)
if [[ "$INIT_STATE" == "HALF_OPEN" ]]; then
  info "Circuit is HALF_OPEN — sending probe calls to push it to CLOSED..."
  for i in 1 2 3; do
    IDX=$((IDX + 1))
    _PROBE=$(curl -sf -X POST "$EXPENSE_URL/api/expenses" \
      -H "Content-Type: application/json" \
      -d "{\"employeeId\":\"CB-INIT\",\"category\":\"TRAVEL\",\"amountInr\":1000,\"description\":\"init probe $IDX\",\"receiptReference\":\"RCPT-INIT-$TS-$IDX\"}" 2>/dev/null || echo "{}")
    _PID=$(echo "$_PROBE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('id',''))" 2>/dev/null || true)
    [[ -n "$_PID" ]] && curl -sf -X POST "$EXPENSE_URL/api/expenses/$_PID/submit" > /dev/null 2>&1 || true
    sleep 1
    echo "    probe $i — $(cb_state)"
  done
  INIT_STATE=$(cb_state)
fi
if [[ "$INIT_STATE" == "OPEN" ]]; then
  info "Circuit is OPEN — waiting up to 15s for auto-transition to HALF_OPEN..."
  for i in $(seq 1 15); do
    sleep 1
    S=$(cb_state)
    [[ "$S" != "OPEN" ]] && { INIT_STATE=$S; break; }
    echo "    ${i}s — $S"
  done
fi
if [[ "$INIT_STATE" != "CLOSED" ]]; then
  fail "Circuit still $INIT_STATE — restart expense-service: docker compose restart expense-service"
  exit 1
fi
ok "Circuit is CLOSED — ready for demo"

step "Baseline submit (should succeed → PENDING_APPROVAL)..."
IDX=$((IDX + 1)); DRAFT=$(new_draft); EXP_ID=$(jget "$DRAFT" "id")
submit_and_show "Baseline" "$EXP_ID"

# ─────────────────────────────────────────────────────────────────────────────
banner "Phase 2 — Failure (stop policy-service, trip the circuit)"

step "Stopping container $POLICY_CONTAINER..."
"$DOCKER" stop "$POLICY_CONTAINER" > /dev/null
sleep 1
policy_running \
  && fail "$POLICY_CONTAINER still running" \
  || ok "$POLICY_CONTAINER stopped"

info "Circuit breaker config: minimumNumberOfCalls=5, failureRateThreshold=50%"
info "Need 5 failed calls to open the circuit (all 5 failures = 100% > 50%)"

step "Submitting 5 expenses with policy-service DOWN..."
for i in 1 2 3 4 5; do
  IDX=$((IDX + 1)); DRAFT=$(new_draft); EXP_ID=$(jget "$DRAFT" "id")
  submit_and_show "Attempt $i/5" "$EXP_ID"
  sleep 1
done

# ─────────────────────────────────────────────────────────────────────────────
banner "Phase 3 — Circuit OPEN (fail-fast, no gRPC attempt)"

CIRCUIT=$(cb_state)
if [[ "$CIRCUIT" == "OPEN" ]]; then
  ok "Circuit is OPEN ✓"
else
  info "Circuit state: $CIRCUIT (may still be CLOSED if gRPC timeout < threshold — continuing anyway)"
fi

step "2 more calls while circuit is OPEN — should fail fast (no network timeout)..."
for i in 1 2; do
  IDX=$((IDX + 1)); DRAFT=$(new_draft); EXP_ID=$(jget "$DRAFT" "id")
  submit_and_show "Fast-fail $i/2" "$EXP_ID"
  sleep 1
done

info "Compare elapsed time: CLOSED→OPEN calls wait for gRPC timeout; OPEN calls return instantly"

# ─────────────────────────────────────────────────────────────────────────────
banner "Phase 4 — Recovery (restart policy-service)"

step "Starting container $POLICY_CONTAINER..."
"$DOCKER" start "$POLICY_CONTAINER" > /dev/null
info "Waiting for policy-service to become healthy (up to 30s)..."
for i in $(seq 1 15); do
  sleep 2
  if policy_healthy; then
    ok "$POLICY_CONTAINER healthy after $((i*2))s"
    break
  fi
  echo "    ... still starting ($((i*2))s)"
  [[ $i -eq 15 ]] && { fail "$POLICY_CONTAINER did not become healthy — check: docker logs $POLICY_CONTAINER"; exit 1; }
done

info "waitDurationInOpenState=10s — circuit will auto-transition OPEN→HALF-OPEN"
info "permittedNumberOfCallsInHalfOpenState=3 — 3 probe calls needed to close circuit"
step "Waiting for circuit to transition to HALF-OPEN (up to 20s)..."
for i in $(seq 1 20); do
  sleep 1
  CIRCUIT=$(cb_state)
  STATS=$(cb_stats)
  echo "    ${i}s — $STATS"
  [[ "$CIRCUIT" == "HALF_OPEN" || "$CIRCUIT" == "CLOSED" ]] && break
done

step "Submitting 3 probe calls (circuit HALF-OPEN → expects success → CLOSED)..."
for i in 1 2 3; do
  IDX=$((IDX + 1)); DRAFT=$(new_draft); EXP_ID=$(jget "$DRAFT" "id")
  submit_and_show "Probe $i/3" "$EXP_ID"
  sleep 1
done

FINAL_STATE=$(cb_state)
step "Final circuit breaker stats:"
echo "    $(cb_stats)"
if [[ "$FINAL_STATE" == "CLOSED" ]]; then
  ok "Circuit CLOSED — service fully recovered ✓"
else
  info "Circuit state: $FINAL_STATE (may need one more successful call to fully close)"
fi

echo -e "\n${BOLD}${GREEN}Demo complete.${NC}"
echo -e "${YELLOW}Summary:${NC}"
echo -e "  CLOSED  → normal operation, calls go through to policy-service via gRPC"
echo -e "  OPEN    → all calls fail fast (no gRPC attempt), 503 returned immediately"
echo -e "  HALF-OPEN → probe calls sent; success closes circuit, failure keeps it open"
