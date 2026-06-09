/**
 * Email notification helpers for key user events
 * Integrates with SendGrid for transactional emails
 */

import { sendEmail } from "./integrations";

const BRAND_NAME = "Nexor Wallet";
const BRAND_COLOR = "#00D9FF";
const SUPPORT_EMAIL = "support@nexorcircle.com";

/**
 * Send login notification email
 */
export async function sendLoginEmail(
  userEmail: string,
  userName: string,
  loginTime: Date,
  ipAddress?: string
): Promise<{ sent: boolean; error?: string }> {
  const timeStr = loginTime.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #00D9FF 0%, #7C3AED 100%); color: white; padding: 30px; border-radius: 8px 8px 0 0; text-align: center; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .alert { background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; border-radius: 4px; }
          .button { display: inline-block; background: ${BRAND_COLOR}; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; margin: 20px 0; }
          .footer { color: #666; font-size: 12px; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; }
          .info-row { margin: 15px 0; padding: 10px; background: white; border-radius: 4px; }
          .label { font-weight: bold; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${BRAND_NAME}</h1>
            <p>Login Notification</p>
          </div>
          <div class="content">
            <p>Hello ${userName},</p>
            <p>We detected a login to your ${BRAND_NAME} account.</p>
            
            <div class="info-row">
              <div class="label">Login Time (UTC):</div>
              <div>${timeStr}</div>
            </div>
            ${ipAddress ? `<div class="info-row">
              <div class="label">IP Address:</div>
              <div>${ipAddress}</div>
            </div>` : ""}
            
            <div class="alert">
              <strong>⚠️ Security Reminder:</strong> If this wasn't you, please change your password immediately and contact support.
            </div>
            
            <p>Your account is secured with:</p>
            <ul>
              <li>AES-256-GCM encryption for your wallet keys</li>
              <li>PBKDF2 key derivation with 200,000 iterations</li>
              <li>Client-side key management (keys never leave your browser)</li>
            </ul>
            
            <p style="color: #666; font-size: 14px;">
              If you have any questions or concerns, please contact our support team at ${SUPPORT_EMAIL}.
            </p>
          </div>
          <div class="footer">
            <p>&copy; 2026 ${BRAND_NAME}. All rights reserved.</p>
            <p>This is an automated message. Please do not reply to this email.</p>
          </div>
        </div>
      </body>
    </html>
  `;

  return sendEmail(userEmail, `${BRAND_NAME} - Login Notification`, html);
}

/**
 * Send trade execution confirmation email
 */
export async function sendTradeConfirmationEmail(
  userEmail: string,
  userName: string,
  tradeData: {
    id: string;
    type: "buy" | "sell";
    baseSymbol: string;
    quoteSymbol: string;
    amount: number;
    price: number;
    total: number;
    timestamp: Date;
  }
): Promise<{ sent: boolean; error?: string }> {
  const timeStr = tradeData.timestamp.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });

  const isBuy = tradeData.type === "buy";
  const tradeColor = isBuy ? "#10B981" : "#EF4444";
  const tradeLabel = isBuy ? "BUY" : "SELL";

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #00D9FF 0%, #7C3AED 100%); color: white; padding: 30px; border-radius: 8px 8px 0 0; text-align: center; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .trade-badge { display: inline-block; background: ${tradeColor}; color: white; padding: 8px 16px; border-radius: 6px; font-weight: bold; margin: 20px 0; }
          .trade-details { background: white; border: 2px solid ${tradeColor}; border-radius: 8px; padding: 20px; margin: 20px 0; }
          .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
          .detail-row:last-child { border-bottom: none; }
          .label { font-weight: 600; color: #666; }
          .value { color: #333; font-weight: 500; }
          .total-row { background: #f0f9ff; padding: 15px; border-radius: 6px; margin-top: 15px; }
          .total-label { font-size: 14px; color: #666; }
          .total-value { font-size: 24px; font-weight: bold; color: ${tradeColor}; }
          .footer { color: #666; font-size: 12px; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${BRAND_NAME}</h1>
            <p>Trade Confirmation</p>
          </div>
          <div class="content">
            <p>Hello ${userName},</p>
            <p>Your trade has been executed successfully.</p>
            
            <div style="text-align: center;">
              <span class="trade-badge">${tradeLabel}</span>
            </div>
            
            <div class="trade-details">
              <div class="detail-row">
                <span class="label">Trade ID:</span>
                <span class="value">${tradeData.id}</span>
              </div>
              <div class="detail-row">
                <span class="label">Type:</span>
                <span class="value">${tradeLabel}</span>
              </div>
              <div class="detail-row">
                <span class="label">Pair:</span>
                <span class="value">${tradeData.baseSymbol}/${tradeData.quoteSymbol}</span>
              </div>
              <div class="detail-row">
                <span class="label">Amount:</span>
                <span class="value">${tradeData.amount.toLocaleString(undefined, { maximumFractionDigits: 8 })} ${tradeData.baseSymbol}</span>
              </div>
              <div class="detail-row">
                <span class="label">Price:</span>
                <span class="value">$${tradeData.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
              </div>
              
              <div class="total-row">
                <div class="total-label">Total Value</div>
                <div class="total-value">$${tradeData.total.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
              </div>
              
              <div class="detail-row" style="border-bottom: none; margin-top: 15px;">
                <span class="label">Timestamp (UTC):</span>
                <span class="value">${timeStr}</span>
              </div>
            </div>
            
            <p style="color: #666; font-size: 14px; margin-top: 20px;">
              Your trade has been recorded and your wallet balances have been updated. You can view your complete trade history in your dashboard.
            </p>
            
            <p style="color: #666; font-size: 14px;">
              Questions? Contact support at ${SUPPORT_EMAIL}.
            </p>
          </div>
          <div class="footer">
            <p>&copy; 2026 ${BRAND_NAME}. All rights reserved.</p>
            <p>This is an automated message. Please do not reply to this email.</p>
          </div>
        </div>
      </body>
    </html>
  `;

  return sendEmail(
    userEmail,
    `${BRAND_NAME} - Trade Confirmation: ${tradeLabel} ${tradeData.baseSymbol}`,
    html
  );
}

/**
 * Send KYC status update email
 */
export async function sendKycStatusEmail(
  userEmail: string,
  userName: string,
  status: "approved" | "rejected",
  reason?: string
): Promise<{ sent: boolean; error?: string }> {
  const isApproved = status === "approved";
  const statusColor = isApproved ? "#10B981" : "#EF4444";
  const statusLabel = isApproved ? "APPROVED" : "REJECTED";

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #00D9FF 0%, #7C3AED 100%); color: white; padding: 30px; border-radius: 8px 8px 0 0; text-align: center; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .status-badge { display: inline-block; background: ${statusColor}; color: white; padding: 10px 20px; border-radius: 6px; font-weight: bold; font-size: 16px; margin: 20px 0; }
          .message { background: white; border-left: 4px solid ${statusColor}; padding: 20px; margin: 20px 0; border-radius: 4px; }
          .button { display: inline-block; background: ${BRAND_COLOR}; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; margin: 20px 0; }
          .footer { color: #666; font-size: 12px; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${BRAND_NAME}</h1>
            <p>KYC Verification Update</p>
          </div>
          <div class="content">
            <p>Hello ${userName},</p>
            
            <div style="text-align: center;">
              <span class="status-badge">${statusLabel}</span>
            </div>
            
            ${
              isApproved
                ? `
              <div class="message">
                <p><strong>Great news!</strong> Your KYC verification has been approved. Your account is now fully activated and you can:</p>
                <ul>
                  <li>Execute trades on all supported pairs</li>
                  <li>Manage your multi-chain wallet</li>
                  <li>Access all ${BRAND_NAME} features</li>
                </ul>
              </div>
              <p style="text-align: center;">
                <a href="https://nexorcircle.com/dashboard" class="button">Go to Dashboard</a>
              </p>
            `
                : `
              <div class="message">
                <p><strong>KYC Verification Status:</strong> Your verification was not approved at this time.</p>
                ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ""}
                <p>Please review your submission and try again, or contact our support team for assistance.</p>
              </div>
              <p style="text-align: center;">
                <a href="https://nexorcircle.com/kyc" class="button">Resubmit KYC</a>
              </p>
            `
            }
            
            <p style="color: #666; font-size: 14px;">
              If you have any questions, please contact our support team at ${SUPPORT_EMAIL}.
            </p>
          </div>
          <div class="footer">
            <p>&copy; 2026 ${BRAND_NAME}. All rights reserved.</p>
            <p>This is an automated message. Please do not reply to this email.</p>
          </div>
        </div>
      </body>
    </html>
  `;

  return sendEmail(
    userEmail,
    `${BRAND_NAME} - KYC Verification ${statusLabel}`,
    html
  );
}

/**
 * Send compliance alert email (when account is blocked)
 */
export async function sendComplianceAlertEmail(
  userEmail: string,
  userName: string,
  reason: string
): Promise<{ sent: boolean; error?: string }> {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #00D9FF 0%, #7C3AED 100%); color: white; padding: 30px; border-radius: 8px 8px 0 0; text-align: center; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .alert { background: #fee; border-left: 4px solid #f44; padding: 20px; margin: 20px 0; border-radius: 4px; }
          .footer { color: #666; font-size: 12px; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${BRAND_NAME}</h1>
            <p>Account Alert</p>
          </div>
          <div class="content">
            <p>Hello ${userName},</p>
            
            <div class="alert">
              <p><strong>⚠️ Your account has been temporarily restricted.</strong></p>
              <p><strong>Reason:</strong> ${reason}</p>
            </div>
            
            <p>This action was taken to comply with our compliance and regulatory requirements. Your account access has been limited while we review your status.</p>
            
            <p>Please contact our support team immediately to resolve this issue:</p>
            <p><strong>Email:</strong> ${SUPPORT_EMAIL}</p>
            
            <p style="color: #666; font-size: 14px; margin-top: 20px;">
              We take compliance seriously to protect our users and maintain the integrity of our platform.
            </p>
          </div>
          <div class="footer">
            <p>&copy; 2026 ${BRAND_NAME}. All rights reserved.</p>
            <p>This is an automated message. Please do not reply to this email.</p>
          </div>
        </div>
      </body>
    </html>
  `;

  return sendEmail(userEmail, `${BRAND_NAME} - Account Alert`, html);
}
