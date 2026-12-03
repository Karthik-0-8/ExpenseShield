# ── Build stage ──────────────────────────────────────────────────────────────
# Full Maven + JDK 21 image: compiles this service and its internal modules
# (common, contracts) from the multi-module project. Context is the repo root.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY . .
RUN mvn -q -pl policy-service -am -DskipTests clean package

# ── Runtime stage ────────────────────────────────────────────────────────────
# Slim JRE-only Alpine image: no Maven/JDK/build tools — smaller and less surface.
FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app
COPY --from=build /build/policy-service/target/policy-service-1.0.0.jar app.jar
EXPOSE 8082 9090
ENTRYPOINT ["java", "-jar", "app.jar"]
