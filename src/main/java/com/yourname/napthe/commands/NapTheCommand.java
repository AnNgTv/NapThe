package com.yourname.napthe.commands;

import com.yourname.napthe.NapThePlugin;
import org.bukkit.command.Command;
import org.bukkit.command.CommandExecutor;
import org.bukkit.command.CommandSender;

public class NapTheCommand implements CommandExecutor {
    private final NapThePlugin plugin;

    public NapTheCommand(NapThePlugin plugin) {
        this.plugin = plugin;
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        sender.sendMessage("§eNạp thẻ trực tiếp trong game hiện đã tắt. Vui lòng dùng website của máy chủ.");
        return true;
    }
}
