const serverName = document.querySelector("#server-name");
const serverDescription = document.querySelector("#server-description");
const paymentNotice = document.querySelector("#payment-notice");
const leaderboard = document.querySelector("#leaderboard");
const period = document.querySelector("#period");

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

async function loadServer() {
  try {
    const response = await fetch("/api/v1/server", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("Không thể tải cấu hình server");
    const data = await response.json();
    serverName.textContent = data.name || "Minecraft Server";
    serverDescription.textContent = data.description || "Cổng thông tin của máy chủ Minecraft.";
    paymentNotice.textContent = data.notice || "Hãy kiểm tra trạng thái thanh toán với quản trị viên.";
  } catch {
    serverName.textContent = "NapThe";
    serverDescription.textContent = "Không thể kết nối backend.";
  }
}

async function loadLeaderboard() {
  leaderboard.replaceChildren(element("p", "muted", "Đang tải dữ liệu..."));
  try {
    const response = await fetch("/api/v1/leaderboard?period=" + encodeURIComponent(period.value));
    if (!response.ok) throw new Error("leaderboard unavailable");
    const data = await response.json();
    leaderboard.replaceChildren();
    if (!data.entries.length) {
      leaderboard.append(element("p", "muted", "Chưa có giao dịch được xác nhận."));
      return;
    }
    data.entries.forEach((entry, index) => {
      const row = element("div", "rank-row");
      const rank = element("span", "rank-number", String(index + 1).padStart(2, "0"));
      const player = element("span", "rank-player", entry.player_name);
      const points = element("strong", "rank-points", Number(entry.points).toLocaleString("vi-VN") + " xu");
      row.append(rank, player, points);
      leaderboard.append(row);
    });
  } catch {
    leaderboard.replaceChildren(element("p", "muted", "Chưa thể tải bảng xếp hạng. Vui lòng thử lại sau."));
  }
}

period.addEventListener("change", loadLeaderboard);
loadServer();
loadLeaderboard();
