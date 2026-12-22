import crypto from "node:crypto";

const ACCOUNT_NUMBER = process.env.BANK_ACCOUNT_NUMBER || "";
const ACCOUNT_NAME = process.env.BANK_ACCOUNT_NAME || "";
const BANK_CODE = process.env.BANK_CODE || "TCB";
const API_KEY = process.env.SEPAY_WEBHOOK_API_KEY || "";

if (!/^\d{8,20}$/.test(ACCOUNT_NUMBER)) {
  throw new Error("BANK_ACCOUNT_NUMBER must be an 8-20 digit account number.");
}
if (!ACCOUNT_NAME.trim() || ACCOUNT_NAME.length > 100) {
  throw new Error("BANK_ACCOUNT_NAME must contain the verified account holder name.");
}
if (BANK_CODE !== "TCB") {
  throw new Error("This adapter is configured for Techcombank (TCB) only.");
}
if (API_KEY.length < 16) {
  throw new Error("SEPAY_WEBHOOK_API_KEY must be configured (minimum 16 characters).");
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left || ""));
  const b = Buffer.from(String(right || ""));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function readPayload(rawBody) {
  try {
    const text = Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : String(rawBody || "");
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const adapter = {
  id: "sepay",

  async createPayment({ nominalAmount, transferContent }) {
    if (!/^NAP[A-F0-9]{20}$/.test(String(transferContent || ""))) {
      throw new Error("Invalid NapThe transfer reference.");
    }

    const qr = new URL(`https://img.vietqr.io/image/970407-${ACCOUNT_NUMBER}-compact2.png`);
    qr.searchParams.set("amount", String(nominalAmount));
    qr.searchParams.set("addInfo", transferContent);
    qr.searchParams.set("accountName", ACCOUNT_NAME);

    return {
      checkoutUrl: qr.toString(),
      providerReference: transferContent,
      paymentDetails: {
        bankName: "Techcombank",
        bankCode: "TCB",
        accountNumber: ACCOUNT_NUMBER,
        accountName: ACCOUNT_NAME,
        amount: nominalAmount,
        transferContent,
        qrUrl: qr.toString()
      }
    };
  },

  async verifyWebhook({ headers }) {
    const authorization = headers?.authorization || headers?.Authorization || "";
    return safeEqual(authorization, `Apikey ${API_KEY}`);
  },

  async parseWebhook({ rawBody }) {
    const payload = readPayload(rawBody);
    if (!payload || String(payload.transferType || "").toLowerCase() !== "in") return null;
    if (String(payload.accountNumber || "").replace(/\D/g, "") !== ACCOUNT_NUMBER) return null;

    const content = [payload.content, payload.description, payload.code]
      .filter(Boolean)
      .join(" ")
      .toUpperCase();
    const match = content.match(/NAP[A-F0-9]{20}/);
    if (!match) return null;

    const amount = Number(payload.transferAmount);
    const providerTransactionId = String(payload.id || payload.referenceCode || "");
    if (!Number.isSafeInteger(amount) || amount <= 0 || !providerTransactionId) return null;

    return {
      transferContent: match[0],
      providerTransactionId,
      status: "confirmed",
      creditedAmount: amount
    };
  }
};

export default adapter;
