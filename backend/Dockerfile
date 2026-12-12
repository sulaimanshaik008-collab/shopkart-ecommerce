# Stage 1: Build Spring Boot executable JAR
FROM maven:3.9-eclipse-temurin-21-alpine AS builder
WORKDIR /app

COPY pom.xml ./
RUN mvn -B dependency:go-offline

COPY src ./src
RUN mvn -B clean package -DskipTests

# Stage 2: Minimal Java 21 JRE runtime (non-root)
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -S shopkart && adduser -S shopkart -G shopkart
COPY --from=builder /app/target/shopkart-backend-1.0.0.jar /app/app.jar
RUN chown -R shopkart:shopkart /app

USER shopkart
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/api/health || exit 1

ENTRYPOINT ["java", "-jar", "/app/app.jar"]
