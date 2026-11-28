package com.yourname.napthe.manager;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;
import com.yourname.napthe.NapThePlugin;

import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/**
 * Legacy embedded web page server.
 * Payment submission and provider callbacks are intentionally disabled here.
 */
public class WebManager {
    private final NapThePlugin plugin;
    private HttpServer server;

    public WebManager(NapThePlugin plugin) {
        this.plugin = plugin;
    }

    public void start() {
        if (!plugin.getConfig().getBoolean("web.enabled", false)) {
            return;
        }

        int port = plugin.getConfig().getInt("web.port", 8080);
        String bindAddress = plugin.getConfig().getString("web.bind-address", "127.0.0.1");

        try {
            InetAddress address = InetAddress.getByName(bindAddress);
            server = HttpServer.create(new InetSocketAddress(address, port), 0);
            server.createContext("/", new StaticFileHandler());
            server.createContext("/submit", new DisabledEndpointHandler(
                    503, "Website nạp thẻ chưa được kết nối backend. Vui lòng thử lại sau."));
            server.createContext(plugin.getConfig().getString("web.path", "/callback"),
                    new DisabledEndpointHandler(
                            410, "Callback cũ đã bị vô hiệu hóa. Hãy cấu hình NapThe backend mới."));
            server.setExecutor(null);
            server.start();

            plugin.getLogger().info("Legacy web page đang chạy tại "
                    + bindAddress + ":" + port
                    + ". Endpoint nạp thẻ/callback cũ đã bị vô hiệu hóa.");
        } catch (IOException e) {
            plugin.getLogger().severe("Không thể khởi động web page: " + e.getMessage());
        }
    }

    public void stop() {
        if (server != null) {
            server.stop(0);
            server = null;
        }
    }

    private class StaticFileHandler implements HttpHandler {
        @Override
        public void handle(HttpExchange exchange) throws IOException {
            String method = exchange.getRequestMethod();
            if (!"GET".equalsIgnoreCase(method) && !"HEAD".equalsIgnoreCase(method)) {
                sendText(exchange, 405, "Method Not Allowed");
                return;
            }

            String path = exchange.getRequestURI().getPath();
            if (!"/".equals(path) && !"/index.html".equals(path)) {
                sendText(exchange, 404, "Not Found");
                return;
            }

            File file = new File(plugin.getDataFolder(), "napthe.html");
            if (!file.isFile()) {
                sendText(exchange, 404, "Not Found");
                return;
            }

            byte[] bytes = Files.readAllBytes(file.toPath());
            exchange.getResponseHeaders().set("Content-Type", "text/html; charset=UTF-8");
            exchange.getResponseHeaders().set("Cache-Control", "no-store");
            exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
            exchange.sendResponseHeaders(200, "HEAD".equalsIgnoreCase(method) ? -1 : bytes.length);
            if (!"HEAD".equalsIgnoreCase(method)) {
                try (OutputStream output = exchange.getResponseBody()) {
                    output.write(bytes);
                }
            } else {
                exchange.close();
            }
        }
    }

    private static class DisabledEndpointHandler implements HttpHandler {
        private final int status;
        private final String message;

        private DisabledEndpointHandler(int status, String message) {
            this.status = status;
            this.message = message;
        }

        @Override
        public void handle(HttpExchange exchange) throws IOException {
            sendText(exchange, status, message);
        }
    }

    private static void sendText(HttpExchange exchange, int status, String message) throws IOException {
        byte[] bytes = message.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "text/plain; charset=UTF-8");
        exchange.getResponseHeaders().set("Cache-Control", "no-store");
        exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream output = exchange.getResponseBody()) {
            output.write(bytes);
        }
    }
}
