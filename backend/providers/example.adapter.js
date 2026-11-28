/**
 * NapThe payment adapter contract.
 *
 * Copy this file to a new adapter and implement the selected provider's
 * official API and signed webhook protocol. Never trust a "success" field
 * without verifying the provider signature and matching transaction ID.
 */
export default {
  id: "example",

  async createPayment({ transactionId, playerName, nominalAmount, currency, returnUrl }) {
    // Call the provider's official HTTPS API from the backend.
    // Keep API credentials in environment variables, never in frontend code.
    // Return the provider's HTTPS checkout URL and optional reference.
    throw new Error("Implement createPayment using your provider's official API.");
  },

  async verifyWebhook({ rawBody, headers, query }) {
    // Verify the exact raw request body using the provider's documented
    // signature algorithm, secret, timestamp and replay protection.
    // Return true only after cryptographic verification succeeds.
    return false;
  },

  async parseWebhook({ rawBody, headers, query }) {
    // Map a verified provider event to this normalized NapThe contract:
    // { transactionId, providerTransactionId, status, creditedAmount }
    throw new Error("Implement parseWebhook for the verified provider event.");
  }
};
