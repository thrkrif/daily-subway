FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app
COPY gradlew settings.gradle build.gradle ./
COPY gradle gradle
RUN ./gradlew dependencies --configuration runtimeClasspath --console=plain -q > /dev/null
COPY src/main src/main
RUN ./gradlew bootJar --console=plain -q

FROM eclipse-temurin:21-jre-alpine
RUN adduser -D app
USER app
COPY --from=build /app/build/libs/*-SNAPSHOT.jar /app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app.jar"]
