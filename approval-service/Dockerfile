FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app
COPY target/approval-service-1.0.0.jar app.jar
EXPOSE 8083
ENTRYPOINT ["java", "-jar", "app.jar"]
