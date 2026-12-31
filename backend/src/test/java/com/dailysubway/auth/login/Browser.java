package com.dailysubway.auth.login;

import java.io.IOException;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.Map;
import java.util.stream.Collectors;

/** 쿠키를 기억하는 브라우저 흉내. 크롬처럼 localhost 에는 http 여도 Secure 쿠키를 보낸다. */
final class Browser {

    /** 이름이 같은 쿠키는 나중 것이 이긴다. */
    final Map<String, HttpCookie> cookies = new HashMap<>();

    private final HttpClient http = HttpClient.newHttpClient();
    private URI server;

    Browser(int port) {
        connectTo(port);
    }

    /** 쿠키를 그대로 가지고 다른 서버를 본다. */
    void connectTo(int port) {
        server = URI.create("http://localhost:" + port);
    }

    /** 로그인을 시작하고 공급자를 거쳐 돌아온다. 마지막으로 이동하라고 한 주소를 돌려준다. */
    String login(String provider) {
        String toProvider = location(get("/oauth2/authorization/" + provider));
        String back = location(send(HttpRequest.newBuilder(URI.create(toProvider))));
        return location(send(request(back)));
    }

    HttpResponse<String> get(String path) {
        return send(request(path));
    }

    HttpResponse<String> post(String path, boolean withCsrf) {
        HttpRequest.Builder request = request(path).POST(HttpRequest.BodyPublishers.noBody());
        if (withCsrf) {
            request.header("X-XSRF-TOKEN", cookies.get("XSRF-TOKEN").getValue());
        }
        return send(request);
    }

    HttpResponse<String> put(String path, String json) {
        return write("PUT", path, json);
    }

    HttpResponse<String> post(String path, String json) {
        return write("POST", path, json);
    }

    HttpResponse<String> delete(String path) {
        return write("DELETE", path, "");
    }

    private HttpResponse<String> write(String method, String path, String json) {
        HttpRequest.Builder request = request(path)
                .method(method, HttpRequest.BodyPublishers.ofString(json))
                .header("Content-Type", "application/json");
        if (cookies.containsKey("XSRF-TOKEN")) {
            request.header("X-XSRF-TOKEN", cookies.get("XSRF-TOKEN").getValue());
        }
        return send(request);
    }

    String sessionCookie() {
        return cookies.containsKey("SESSION") ? cookies.get("SESSION").getValue() : null;
    }

    private HttpRequest.Builder request(String path) {
        HttpRequest.Builder request = HttpRequest.newBuilder(server.resolve(path));
        if (!cookies.isEmpty()) {
            request.header("Cookie", cookies.values().stream()
                    .map(cookie -> cookie.getName() + "=" + cookie.getValue())
                    .collect(Collectors.joining("; ")));
        }
        return request;
    }

    private HttpResponse<String> send(HttpRequest.Builder builder) {
        HttpRequest request = builder.build();
        HttpResponse<String> response;
        try {
            response = http.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (IOException e) {
            throw new IllegalStateException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
        if (request.uri().getAuthority().equals(server.getAuthority())) {
            response.headers().allValues("Set-Cookie").stream()
                    .flatMap(header -> HttpCookie.parse(header).stream())
                    .forEach(cookie -> {
                        cookies.remove(cookie.getName());
                        if (cookie.getMaxAge() != 0) {
                            cookies.put(cookie.getName(), cookie);
                        }
                    });
        }
        return response;
    }

    private static String location(HttpResponse<String> response) {
        return response.headers().firstValue("Location")
                .orElseThrow(() -> new AssertionError("이동하지 않음: " + response.statusCode() + " " + response.body()));
    }
}
