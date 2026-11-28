package com.yourname.napthe.manager;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.yourname.napthe.NapThePlugin;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import org.bukkit.Bukkit;
import org.bukkit.entity.Player;
import org.bukkit.scheduler.BukkitTask;

/**
 * Polls the self-hosted NapThe backend away from the server main thread.
 * Reward commands are always dispatched on the Bukkit main thread.
 */
public final class BackendBridge {
    private final NapThePlugin plugin;
    private final Set<String> inFlight = Collections.synchronizedSet(new HashSet<String>());
    private final AtomicBoolean polling = new AtomicBoolean(false);
    private BukkitTask task;
    private String baseUrl;
    private String token;

    public BackendBridge(NapThePlugin plugin) {
        this.plugin = plugin;
    }

    public void start() {
        if (!plugin.getConfig().getBoolean("backend.enabled", false)) {
            plugin.getLogger().info("Backend bridge is disabled.");
            return;
        }

        baseUrl = trimSlash(plugin.getConfig().getString("backend.url", ""));
        token = plugin.getConfig().getString("backend.token", "");
        if (baseUrl.length() == 0 || token.length() < 32) {
            plugin.getLogger().severe("Backend bridge disabled: set backend.url and a token of at least 32 characters.");
            return;
        }
        if (!baseUrl.startsWith("https://")
                && !baseUrl.startsWith("http://localhost")
                && !baseUrl.startsWith("http://127.0.0.1")) {
            plugin.getLogger().severe("Backend bridge requires HTTPS except for localhost testing.");
            return;
        }

        long seconds = Math.max(15L, plugin.getConfig().getLong("backend.poll-seconds", 30L));
        task = Bukkit.getScheduler().runTaskTimerAsynchronously(plugin, new Runnable() {
            @Override
            public void run() {
                poll();
            }
        }, 40L, seconds * 20L);
        plugin.getLogger().info("Backend bridge enabled. Poll interval: " + seconds + " seconds.");
    }

    public void stop() {
        if (task != null) {
            task.cancel();
            task = null;
        }
    }

    private void poll() {
        if (!polling.compareAndSet(false, true)) return;
        try {
            String body = request("GET", "/api/v1/plugin/rewards/pending", null);
            JsonObject root = new JsonParser().parse(body).getAsJsonObject();
            JsonArray rewards = root.getAsJsonArray("rewards");
            if (rewards == null) return;

            for (JsonElement element : rewards) {
                if (!element.isJsonObject()) continue;
                JsonObject reward = element.getAsJsonObject();
                String id = stringValue(reward, "id");
                String playerName = stringValue(reward, "player_name");
                long points = longValue(reward, "reward_points");
                long creditedAmount = longValue(reward, "credited_amount");

                if (!validReward(id, playerName, points, creditedAmount)) {
                    plugin.getLogger().warning("Skipped malformed backend reward record.");
                    continue;
                }
                if (!inFlight.add(id)) continue;
                deliverOnMainThread(id, playerName, points, creditedAmount);
            }
        } catch (Exception ex) {
            plugin.getLogger().warning("Backend poll failed: " + safeMessage(ex));
        } finally {
            polling.set(false);
        }
    }

    private void deliverOnMainThread(final String id, final String playerName,
                                     final long points, final long creditedAmount) {
        Bukkit.getScheduler().runTask(plugin, new Runnable() {
            @Override
            public void run() {
                try {
                    boolean commandsSucceeded = true;
                    for (String template : plugin.getConfig().getStringList("rewards")) {
                        String command = template
                                .replace("%player%", playerName)
                                .replace("%amount_fixed%", String.valueOf(points))
                                .replace("%value%", String.valueOf(creditedAmount));
                        if (!Bukkit.dispatchCommand(Bukkit.getConsoleSender(), command)) {
                            commandsSucceeded = false;
                            plugin.getLogger().warning("Reward command returned false for transaction " + id);
                        }
                    }

                    if (!commandsSucceeded) {
                        inFlight.remove(id);
                        return;
                    }

                    Player player = Bukkit.getPlayerExact(playerName);
                    if (player != null) {
                        String message = plugin.getConfig().getString("messages.success",
                                "&aNạp thành công: %points% points.")
                                .replace("%points%", String.valueOf(points))
                                .replace("&", "§");
                        player.sendMessage(message);
                    }

                    Bukkit.getScheduler().runTaskAsynchronously(plugin, new Runnable() {
                        @Override
                        public void run() {
                            acknowledge(id);
                        }
                    });
                } catch (Exception ex) {
                    inFlight.remove(id);
                    plugin.getLogger().severe("Reward execution failed for transaction " + id
                            + ": " + safeMessage(ex));
                }
            }
        });
    }

    private void acknowledge(String id) {
        try {
            request("POST", "/api/v1/plugin/rewards/" + id + "/ack", "{}");
            inFlight.remove(id);
        } catch (Exception ex) {
            // Backend will offer the record again. Reward commands should therefore
            // be idempotent in production to avoid duplicate effects after a crash.
            inFlight.remove(id);
            plugin.getLogger().warning("Could not acknowledge reward " + id
                    + "; it will be retried: " + safeMessage(ex));
        }
    }

    private String request(String method, String route, String payload) throws Exception {
        HttpURLConnection connection = null;
        try {
            URL url = new URL(baseUrl + route);
            connection = (HttpURLConnection) url.openConnection();
            connection.setRequestMethod(method);
            connection.setConnectTimeout(5000);
            connection.setReadTimeout(8000);
            connection.setUseCaches(false);
            connection.setRequestProperty("Accept", "application/json");
            connection.setRequestProperty("Authorization", "Bearer " + token);
            if (payload != null) {
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                byte[] bytes = payload.getBytes(StandardCharsets.UTF_8);
                connection.setFixedLengthStreamingMode(bytes.length);
                OutputStream output = connection.getOutputStream();
                try {
                    output.write(bytes);
                } finally {
                    output.close();
                }
            }

            int status = connection.getResponseCode();
            InputStream stream = status >= 200 && status < 300
                    ? connection.getInputStream() : connection.getErrorStream();
            String response = readAll(stream);
            if (status < 200 || status >= 300) {
                throw new IllegalStateException("Backend HTTP " + status);
            }
            return response;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private String readAll(InputStream stream) throws Exception {
        if (stream == null) return "";
        BufferedReader reader = new BufferedReader(
                new InputStreamReader(stream, StandardCharsets.UTF_8));
        StringBuilder result = new StringBuilder();
        try {
            String line;
            while ((line = reader.readLine()) != null) result.append(line);
        } finally {
            reader.close();
        }
        return result.toString();
    }

    private boolean validReward(String id, String player, long points, long amount) {
        return id != null && id.matches("[A-Za-z0-9_-]{1,120}")
                && player != null && player.matches("[A-Za-z0-9_]{1,16}")
                && points >= 0L && amount >= 0L;
    }

    private String stringValue(JsonObject object, String key) {
        JsonElement value = object.get(key);
        return value == null || value.isJsonNull() ? null : value.getAsString();
    }

    private long longValue(JsonObject object, String key) {
        JsonElement value = object.get(key);
        return value == null || value.isJsonNull() ? -1L : value.getAsLong();
    }

    private String trimSlash(String value) {
        if (value == null) return "";
        String result = value.trim();
        while (result.endsWith("/")) result = result.substring(0, result.length() - 1);
        return result;
    }

    private String safeMessage(Exception ex) {
        String message = ex.getMessage();
        if (message == null || message.length() == 0) return ex.getClass().getSimpleName();
        return message.length() > 160 ? message.substring(0, 160) : message;
    }
}
