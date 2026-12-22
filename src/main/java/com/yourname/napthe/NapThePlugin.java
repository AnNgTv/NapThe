package com.yourname.napthe;

import org.bukkit.plugin.java.JavaPlugin;
import com.yourname.napthe.database.DatabaseManager;
import com.yourname.napthe.api.CardProvider;
import com.yourname.napthe.api.implementations.DisabledCardProvider;
import com.yourname.napthe.manager.CardManager;
import com.yourname.napthe.manager.GuiManager;
import com.yourname.napthe.manager.WebManager;
import com.yourname.napthe.listeners.GuiListener;

public class NapThePlugin extends JavaPlugin {
    private DatabaseManager db;
    private CardProvider provider;
    private CardManager cardManager;
    private GuiManager guiManager;
    private WebManager webManager;
    private com.yourname.napthe.manager.BackendBridge backendBridge;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        saveResource("napthe.html", false);
        this.db = new DatabaseManager();
        try {
            this.db.connect(this);
        } catch (RuntimeException ex) {
            getLogger().severe("NapThe database initialization failed (" + ex.getClass().getSimpleName()
                    + "). Disabling plugin to avoid running without persistent storage.");
            getServer().getPluginManager().disablePlugin(this);
            return;
        }

        if (getCommand("napthe") == null) {
            getLogger().severe("Required command 'napthe' is missing from plugin.yml. Disabling plugin.");
            getServer().getPluginManager().disablePlugin(this);
            return;
        }

        this.provider = new DisabledCardProvider();
        this.cardManager = new CardManager(this);
        this.guiManager = new GuiManager(this);
        this.webManager = new WebManager(this);
        this.webManager.start();
        this.backendBridge = new com.yourname.napthe.manager.BackendBridge(this);
        this.backendBridge.start();
        
        getCommand("napthe").setExecutor(new com.yourname.napthe.commands.NapTheCommand(this));
        getServer().getPluginManager().registerEvents(new GuiListener(this), this);
        
        getLogger().info("NapThe Plugin đã khởi động!");
    }

    @Override
    public void onDisable() {
        if (webManager != null) webManager.stop();
        if (backendBridge != null) backendBridge.stop();
        if (db != null) db.close();
    }

    public CardProvider getProvider() { return provider; }
    public CardManager getCardManager() { return cardManager; }
    public GuiManager getGuiManager() { return guiManager; }
}
