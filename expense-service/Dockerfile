FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app
COPY target/expense-service-1.0.0.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java", "-jar", "app.jar"]
