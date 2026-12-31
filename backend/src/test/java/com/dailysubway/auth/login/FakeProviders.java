package com.dailysubway.auth.login;

import static java.nio.charset.StandardCharsets.UTF_8;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URLEncoder;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.web.util.UriComponentsBuilder;

/** 카카오와 구글 흉내. 로그인 화면은 묻지 않고 바로 {@link #account} 로 로그인해 돌려보낸다. */
final class FakeProviders {

    /** 지금 로그인할 계정의 번호. */
    volatile String account = "1";

    /** 로그인 화면에서 취소를 누르는지. */
    volatile boolean cancel;

    /** 로그인 화면이 받은 값. 공급자마다 마지막 것. */
    final Map<String, Map<String, String>> authorizeRequests = new ConcurrentHashMap<>();

    /** 서버가 부른 경로. */
    final List<String> calls = new CopyOnWriteArrayList<>();

    private final Map<String, String> nonceByCode = new ConcurrentHashMap<>();
    private final HttpServer server;
    private final RSAKey key;

    FakeProviders() {
        try {
            key = new RSAKeyGenerator(2048).keyID("test").generate();
            server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        } catch (IOException | JOSEException e) {
            throw new IllegalStateException(e);
        }
        server.createContext("/", this::handle);
        server.start();
    }

    void register(DynamicPropertyRegistry registry) {
        String url = "http://localhost:" + server.getAddress().getPort();
        for (String provider : List.of("kakao", "google")) {
            String prefix = "spring.security.oauth2.client.provider." + provider;
            registry.add(prefix + ".authorization-uri", () -> url + "/" + provider + "/authorize");
            registry.add(prefix + ".token-uri", () -> url + "/" + provider + "/token");
            registry.add(prefix + ".user-info-uri", () -> url + "/" + provider + "/me");
        }
        registry.add("spring.security.oauth2.client.provider.google.jwk-set-uri", () -> url + "/google/keys");
    }

    void stop() {
        server.stop(0);
    }

    private void handle(HttpExchange exchange) throws IOException {
        try (exchange) {
            String path = exchange.getRequestURI().getPath();
            calls.add(path);
            switch (path) {
                case "/kakao/authorize", "/google/authorize" -> authorize(exchange, path.split("/")[1]);
                case "/kakao/token" -> json(exchange, token(""));
                case "/google/token" -> json(exchange, token(", \"id_token\": \"" + idToken(exchange) + "\""));
                case "/kakao/me" -> json(exchange, "{\"id\": " + account + ", \"expires_in\": 7199, \"app_id\": 1}");
                case "/google/keys" -> json(exchange, new JWKSet(key.toPublicJWK()).toString());
                default -> exchange.sendResponseHeaders(404, -1);
            }
        }
    }

    private void authorize(HttpExchange exchange, String provider) throws IOException {
        Map<String, String> query = parse(exchange.getRequestURI().getRawQuery());
        authorizeRequests.put(provider, query);
        String code = "code-" + System.nanoTime();
        nonceByCode.put(code, query.getOrDefault("nonce", ""));
        String answer = cancel ? "error=access_denied" : "code=" + code;
        exchange.getResponseHeaders().add("Location",
                query.get("redirect_uri") + "?" + answer + "&state=" + URLEncoder.encode(query.get("state"), UTF_8));
        exchange.sendResponseHeaders(302, -1);
    }

    private String idToken(HttpExchange exchange) throws IOException {
        Map<String, String> form = parse(new String(exchange.getRequestBody().readAllBytes(), UTF_8));
        Instant now = Instant.now();
        SignedJWT jwt = new SignedJWT(
                new JWSHeader.Builder(JWSAlgorithm.RS256).keyID("test").build(),
                new JWTClaimsSet.Builder()
                        .issuer("https://accounts.google.com")
                        .audience(authorizeRequests.get("google").get("client_id"))
                        .subject(account)
                        .claim("nonce", nonceByCode.get(form.get("code")))
                        .issueTime(Date.from(now))
                        .expirationTime(Date.from(now.plusSeconds(300)))
                        .build());
        try {
            jwt.sign(new RSASSASigner(key));
        } catch (JOSEException e) {
            throw new IOException(e);
        }
        return jwt.serialize();
    }

    private static String token(String extra) {
        return "{\"access_token\": \"provider-token\", \"token_type\": \"bearer\", \"expires_in\": 7199" + extra + "}";
    }

    private static void json(HttpExchange exchange, String body) throws IOException {
        byte[] bytes = body.getBytes(UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json");
        exchange.sendResponseHeaders(200, bytes.length);
        exchange.getResponseBody().write(bytes);
    }

    private static Map<String, String> parse(String query) {
        Map<String, String> values = new ConcurrentHashMap<>();
        UriComponentsBuilder.newInstance().query(query).build(true).getQueryParams().toSingleValueMap()
                .forEach((name, value) -> values.put(name, java.net.URLDecoder.decode(value, UTF_8)));
        return values;
    }
}
