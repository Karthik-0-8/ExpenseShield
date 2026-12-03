# ExpenseShield

A microservices-based employee **expense validation & reimbursement** platform
(BITS Scalable Services Assignment-2). Four Spring Boot services, each with its own
PostgreSQL database, communicating over gRPC and RabbitMQ, deployable with Docker Compose
or Kubernetes.

## Architecture

```
          ┌─────────────┐   gRPC    ┌──────────────┐
  client → │   gateway   │  expense ─────────────→ │ policy-service│ (rules, 8082/9090)
  (NGINX)  │  (port 80)  │  service                └──────────────┘
          └─────────────┘  (8081) ──┐  RabbitMQ: expense.submitted
                                      ↓
                              ┌───────────────┐  RabbitMQ: approval.approved
                              │ approval-service│ (8083) ──────────────┐
                              └───────────────┘   REST /decision        ↓
                                      ↑ REST /decision        ┌──────────────────────┐
                                      └──────────────────────│ reimbursement-service │ (8084)
                                                              └──────────────────────┘
```

Claim lifecycle: `DRAFT → PENDING_APPROVAL | FLAGGED → APPROVED | REJECTED → REIMBURSED`.

| Service | Responsibility | Port(s) | Store |
|---------|----------------|---------|-------|
| expense-service | Expense CRUD, submit, policy check (gRPC), publishes events | 8081 | expensedb |
| policy-service | Category spend-limit rules; gRPC evaluation | 8082, gRPC 9090 | policydb |
| approval-service | Reviewer approve/reject of submitted expenses | 8083 | approvaldb |
| reimbursement-service | Pays approved expenses (simulated), idempotent | 8084 | reimbursementdb |

**Architectural components:** API Gateway (NGINX), Service Registry (Compose/K8s DNS),
Message Queue (RabbitMQ topic exchange `expense.events`), Circuit Breaker (Resilience4j on
the expense→policy gRPC call).

## Prerequisites
- Docker + Docker Compose (the only requirement to run — images build inside Docker).
- Optional for local dev: JDK 21 + Maven.

## Run with Docker Compose (one command)

```bash
cp .env.example .env          # optional — compose falls back to the same defaults
docker compose up --build      # builds all 4 images (multi-stage) and starts the stack
```

Compose starts databases + RabbitMQ first and waits for them to be **healthy** (health-based
start order) before the services. Wait until all containers are healthy:

```bash
docker compose ps
```

### Endpoints
| Via | URL |
|-----|-----|
| Gateway | http://localhost/api/expenses, /api/policies, /api/approvals, /api/reimbursements |
| expense-service | http://localhost:8081 |
| policy-service | http://localhost:8082 (gRPC 9090) |
| approval-service | http://localhost:8083 |
| reimbursement-service | http://localhost:8084 |
| RabbitMQ management | http://localhost:15672 (guest/guest) |

Each service exposes `/actuator/health` and OpenAPI at `/api-docs` (+ `/swagger-ui.html`).

> macOS note: if the `gateway` container fails to start with a mount/permission error,
> grant Docker Desktop access to this folder (System Settings → Privacy & Security →
> Files and Folders), or clone the project outside `~/Downloads`. The services are
> unaffected and reachable on their direct ports.

### Quick smoke test
```bash
./scripts/e2e-test.sh                 # full lifecycle across all 4 services (25 checks)
```

## Demos (assignment failure demonstrations)

```bash
./scripts/circuit-breaker-demo.sh         # (a) Resilience4j: policy-service down → 503 → OPEN → recover
./scripts/rabbitmq-resilience-demo.sh      # (b) durable queue: reimbursement down → event queued → auto-process
```

Both drive the containers via `docker compose stop/start` and read live state from the
RabbitMQ management API and the service REST endpoints.

## Run on Kubernetes
See [`k8s/README.md`](k8s/README.md) — manifests for all services, PostgreSQL (PVCs),
RabbitMQ, ConfigMap/Secret, probes, resource limits, NGINX gateway, and the pod self-healing demo.

## Local build (without Docker)
```bash
mvn clean package            # requires JDK 21; builds all modules + runs unit tests
```

## Stop / clean up
```bash
docker compose down           # stop and remove containers
docker compose down -v        # also remove the database/broker volumes (fresh start)
```

## Tech stack
Java 21 · Spring Boot 3.2.5 · Spring JDBC · Flyway · PostgreSQL 16 · RabbitMQ 3.13 ·
gRPC · Resilience4j · NGINX · Docker · Kubernetes · Maven (multi-module).
