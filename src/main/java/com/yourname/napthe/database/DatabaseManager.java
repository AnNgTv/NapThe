package com.yourname.napthe.database;

import org.bukkit.plugin.java.JavaPlugin;

import java.io.File;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Statement;

public class DatabaseManager {
    private Connection connection;

    public synchronized void connect(JavaPlugin plugin) {
        if (connection != null) {
            throw new IllegalStateException("Database is already initialized.");
        }
        try {
            if (!plugin.getDataFolder().exists() && !plugin.getDataFolder().mkdirs()) {
                throw new SQLException("Could not create plugin data directory.");
            }

            File dataFile = new File(plugin.getDataFolder(), "data.db");
            connection = DriverManager.getConnection("jdbc:sqlite:" + dataFile.getAbsolutePath());
            try (Statement statement = connection.createStatement()) {
                statement.execute("PRAGMA busy_timeout = 5000");
                statement.execute("CREATE TABLE IF NOT EXISTS logs ("
                        + "id INTEGER PRIMARY KEY AUTOINCREMENT,"
                        + "player TEXT NOT NULL,"
                        + "seri TEXT,"
                        + "status TEXT NOT NULL,"
                        + "created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')))");
            }
            // Clear legacy card serials from earlier versions; never retain card credentials.
            try (PreparedStatement statement = connection.prepareStatement(
                    "UPDATE logs SET seri = NULL WHERE seri IS NOT NULL")) {
                statement.executeUpdate();
            }
        } catch (SQLException ex) {
            close();
            throw new IllegalStateException("Could not initialize SQLite database.", ex);
        }
    }

    public synchronized void close() {
        if (connection != null) {
            try {
                connection.close();
            } catch (SQLException ignored) {
                // Shutdown is best-effort; never print database credentials or file paths.
            } finally {
                connection = null;
            }
        }
    }
}
