const serverName = document.querySelector("#server-name");
const serverDescription = document.querySelector("#server-description");
const paymentNotice = document.querySelector("#payment-notice");
const leaderboard = document.querySelector("#leaderboard");
const period = document.querySelector("#period");
const topupForm = document.querySelector("#topup-form");
const topupResult = document.querySelector("#topup-result");
const topupSubmit = document.querySelector("#topup-submit");
let paymentsEnabled = false;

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
    paymentsEnabled = Boolean(data.payments?.enabled);
    topupSubmit.disabled = !paymentsEnabled;
    if (!data.payments?.enabled) topupResult.textContent = "Chủ server chưa cấu hình nhà cung cấp thanh toán.";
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


topupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  topupSubmit.disabled = true;
  topupResult.textContent = "Đang tạo yêu cầu thanh toán...";
  const form = new FormData(topupForm);
  try {
    const response = await fetch("/api/v1/topups", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        player_name: String(form.get("player_name") || "").trim(),
        amount: Number(form.get("amount"))
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Không thể tạo giao dịch.");
    topupResult.replaceChildren();
    if (data.payment_details?.qr_url || data.payment_details?.qrUrl) {
      const details = data.payment_details;
      const qrUrl = details.qr_url || details.qrUrl;
      const paymentBox = element("div", "payment-details");
      const qr = element("img", "payment-qr");
      qr.src = qrUrl;
      qr.alt = "Mã QR chuyển khoản Techcombank";
      qr.loading = "lazy";
      paymentBox.append(qr);
      const info = element("div", "payment-info");
      info.append(element("strong", "", details.bank_name || details.bankName || "Techcombank"));
      info.append(element("p", "muted", "Chủ tài khoản: " + (details.account_name || details.accountName || "")));
      info.append(element("p", "muted", "Số tài khoản: " + (details.account_number || details.accountNumber || "")));
      info.append(element("p", "muted", "Số tiền: " + Number(details.amount).toLocaleString("vi-VN") + " VND"));
      info.append(element("p", "muted", "Nội dung chuyển khoản: " + (details.transfer_content || details.transferContent || "")));
      info.append(element("p", "payment-warning", "Chuyển đúng số tiền và nội dung. Hệ thống chỉ cộng xu sau khi nhận được xác nhận giao dịch hợp lệ."));
      paymentBox.append(info);
      topupResult.append(paymentBox);
    } else {
      const link = element("a", "checkout-link", "Mở trang thanh toán");
      link.href = data.checkout_url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      topupResult.append(link);
    }
    topupResult.append(element("p", "muted", "Mã giao dịch NapThe: " + data.id));
  } catch (error) {
    topupResult.textContent = error.message || "Có lỗi xảy ra.";
  } finally {
    topupSubmit.disabled = !paymentsEnabled;
  }
});
