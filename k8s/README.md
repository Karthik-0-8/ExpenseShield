# ExpenseShield on Kubernetes

Manifests to deploy all four microservices, their PostgreSQL databases, RabbitMQ, and an NGINX
API gateway to a Kubernetes cluster — with ConfigMap/Secret, probes, resource limits, PVCs, and
a 2-replica Deployment for the self-healing demo.

## Contents (applied in order by filename)

| File | Resources |
|------|-----------|
| `00-namespace.yaml` | `expenseshield` namespace |
| `01-secret.yaml` | DB + RabbitMQ credentials (Secret) |
| `02-configmap.yaml` | app config: JDBC URLs, service DNS names, gRPC host (ConfigMap) |
| `10-databases.yaml` | 4× PostgreSQL (PVC + Deployment + Service) — one per service |
| `11-rabbitmq.yaml` | RabbitMQ broker (PVC + Deployment + Service) |
| `20-policy-service.yaml` | policy-service (REST 8082 + gRPC 9090) |
| `21-expense-service.yaml` | expense-service (8081) — **2 replicas** |
| `22-approval-service.yaml` | approval-service (8083) — **2 replicas** (self-healing target) |
| `23-reimbursement-service.yaml` | reimbursement-service (8084) |
| `30-gateway.yaml` | NGINX gateway (ConfigMap + Deployment + NodePort Service :30080) |

Architectural components demonstrated: **API Gateway** (NGINX), **Service Registry** (Kubernetes
DNS — services find each other by name), **Message Queue** (RabbitMQ), **Circuit Breaker**
(resilience4j in expense-service).

## Prerequisites

- A cluster: Docker Desktop Kubernetes, `minikube`, or `kind`.
- Images built and available to the cluster (see below). Manifests pin **`:1.0.0`** (never
  `latest`) with `imagePullPolicy: IfNotPresent`.

## 1. Build & publish images

From the repo root (needs JDK 21):

```bash
mvn clean package                       # builds the runnable fat jars into each target/

for s in policy-service expense-service approval-service reimbursement-service; do
  docker build -t expenseshield/$s:1.0.0 ./$s
done
```

Then make them reachable by the cluster — pick one:

- **Docker Desktop**: nothing to do (cluster uses the local image store).
- **kind**: `for s in ...; do kind load docker-image expenseshield/$s:1.0.0; done`
- **minikube**: `for s in ...; do minikube image load expenseshield/$s:1.0.0; done`
- **Docker Hub / registry**: retag to `<your-user>/$s:1.0.0`, `docker push`, and update the
  `image:` fields (or your namespace) in the service manifests.

## 2. Deploy

```bash
kubectl apply -f k8s/
kubectl get pods -n expenseshield -w        # wait until all are Running/Ready
```

## 3. Use it (via the gateway)

```bash
# Docker Desktop: NodePort is on localhost. (minikube: `minikube service gateway -n expenseshield`)
BASE=http://localhost:30080

curl -s -X POST $BASE/api/expenses -H 'Content-Type: application/json' -d '{
  "employeeId":"EMP-1","category":"TRAVEL","amountInr":1200.00,
  "description":"Taxi","receiptReference":"RCPT-001"}'
# then POST /api/expenses/{id}/submit, GET /api/approvals, POST /api/approvals/{id}/approve,
# GET /api/reimbursements
```

## 4. Self-healing demo (assignment requirement)

`approval-service` runs 2 replicas, so deleting one pod keeps the service available while the
ReplicaSet restores the desired count automatically.

```bash
kubectl get pods -n expenseshield -w         # terminal 1: watch

# terminal 2: delete one replica and confirm the API still answers through the gateway
kubectl delete pod -n expenseshield -l app=approval-service --field-selector 'status.phase=Running' \
  $(kubectl get pod -n expenseshield -l app=approval-service -o jsonpath='{.items[0].metadata.name}')
curl -s http://localhost:30080/api/approvals     # still 200 — served by the surviving replica
```

Watch a replacement pod appear and go Ready: the Deployment's ReplicaSet continuously reconciles
actual vs. desired replica count, so a deleted/crashed pod is recreated with no manual action.

## Notes

- Health: every service exposes `/actuator/health` (used by liveness/readiness/startup probes).
- API docs per service at `/api-docs` (and `/swagger-ui.html`).
- DB credentials live in the Secret; all non-secret wiring in the ConfigMap. Databases use PVCs,
  so data survives pod restarts/rescheduling.
