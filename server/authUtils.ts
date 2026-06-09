import crypto from 'crypto';
import { promisify } from 'util';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';

const scrypt = promisify(crypto.scrypt);

/**
 * Strong password validation rules:
 * - Minimum 12 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 * - At least one special character
 */
export function validatePassword(password: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (password.length < 12) {
    errors.push('Password must be at least 12 characters long');
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }

  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Hash password using scrypt with salt
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${derivedKey.toString('hex')}`;
}

/**
 * Verify password against hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const [salt, key] = hash.split(':');
  const derivedKey = (await scrypt(password, salt, 64)) as Buffer;
  return derivedKey.toString('hex') === key;
}

/**
 * Generate TOTP secret for 2FA with QR code
 */
export async function generateTOTPSecret(email: string): Promise<{ secret: string; qrCode: string }> {
  const secret = crypto.randomBytes(32).toString('base64');
  const otpauthURI = generateOTPAuthURI(email, secret);
  const qrCode = await QRCode.toDataURL(otpauthURI);
  return { secret, qrCode };
}

/**
 * Generate backup codes for 2FA recovery
 */
export function generateBackupCodes(count: number = 10): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    codes.push(crypto.randomBytes(4).toString('hex').toUpperCase());
  }
  return codes;
}

/**
 * Verify TOTP code using speakeasy library
 */
export function verifyTOTPCode(code: string, secret: string): boolean {
  try {
    const verified = speakeasy.totp.verify({
      secret: secret,
      encoding: 'base64',
      token: code,
      window: 2,
    });
    return !!verified;
  } catch (error) {
    return false;
  }
}

/**
 * Generate otpauth URI for QR code
 */
export function generateOTPAuthURI(email: string, secret: string, issuer: string = 'Nexor Wallet'): string {
  return speakeasy.otpauthURL({
    secret: secret,
    label: email,
    issuer: issuer,
    encoding: 'base64',
  });
}
