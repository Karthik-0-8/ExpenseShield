FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app
COPY target/policy-service-1.0.0.jar app.jar
EXPOSE 8082 9090
ENTRYPOINT ["java", "-jar", "app.jar"]
