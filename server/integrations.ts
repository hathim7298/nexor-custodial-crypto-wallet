/**
 * Optional integrations that gracefully degrade when secrets are missing.
 * Each integration checks for its required environment variable before operating.
 */

// ===== Circle API (USDC Custody) =====

export async function circleGetBalance(): Promise<{ available: boolean; balance?: string; error?: string }> {
  const apiKey = process.env.CIRCLE_API_KEY;
  if (!apiKey) return { available: false, error: "Circle API key not configured" };

  try {
    const res = await fetch("https://api.circle.com/v1/w3s/wallets", {
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    });
    if (!res.ok) return { available: true, error: `Circle API error: ${res.status}` };
    const data = await res.json();
    return { available: true, balance: JSON.stringify(data) };
  } catch (e: any) {
    return { available: true, error: e.message };
  }
}

// ===== SendGrid (Email) =====

export async function sendEmail(to: string, subject: string, html: string): Promise<{ sent: boolean; error?: string }> {
  const apiKey = process.env.SENDGRID_API_KEY;
  const fromEmail = process.env.SENDGRID_FROM_EMAIL || "noreply@chainvault.app";
  if (!apiKey) return { sent: false, error: "SendGrid API key not configured" };

  try {
    const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: to }] }],
        from: { email: fromEmail },
        subject,
        content: [{ type: "text/html", value: html }],
      }),
    });
    if (res.status === 202) return { sent: true };
    return { sent: false, error: `SendGrid error: ${res.status}` };
  } catch (e: any) {
    return { sent: false, error: e.message };
  }
}

// ===== CoinMarketCap (USDC Pricing) =====

export async function getUSDCPrice(): Promise<{ available: boolean; price?: number; error?: string }> {
  const apiKey = process.env.CMC_API_KEY;
  if (!apiKey) return { available: false, error: "CoinMarketCap API key not configured" };

  try {
    const res = await fetch(
      "https://pro-api.coinmarketcap.com/v1/cryptocurrency/quotes/latest?symbol=USDC",
      { headers: { "X-CMC_PRO_API_KEY": apiKey } }
    );
    if (!res.ok) return { available: true, error: `CMC API error: ${res.status}` };
    const data = await res.json();
    const price = data?.data?.USDC?.quote?.USD?.price;
    return { available: true, price };
  } catch (e: any) {
    return { available: true, error: e.message };
  }
}

// ===== Etherscan (ETH Tx Lookup) =====

export async function lookupEthTransaction(hash: string): Promise<{ available: boolean; tx?: any; error?: string }> {
  const apiKey = process.env.ETHERSCAN_API_KEY;
  if (!apiKey) return { available: false, error: "Etherscan API key not configured" };

  try {
    const res = await fetch(
      `https://api.etherscan.io/api?module=proxy&action=eth_getTransactionByHash&txhash=${hash}&apikey=${apiKey}`
    );
    if (!res.ok) return { available: true, error: `Etherscan API error: ${res.status}` };
    const data = await res.json();
    return { available: true, tx: data.result };
  } catch (e: any) {
    return { available: true, error: e.message };
  }
}

// ===== Integration Status =====

export function getIntegrationStatus() {
  return {
    circle: !!process.env.CIRCLE_API_KEY,
    sendgrid: !!process.env.SENDGRID_API_KEY,
    coinmarketcap: !!process.env.CMC_API_KEY,
    etherscan: !!process.env.ETHERSCAN_API_KEY,
  };
}
