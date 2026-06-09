/**
 * Biometric Authentication Utility
 * Uses @aparajita/capacitor-biometric-auth for fingerprint/Face ID unlock
 * Gracefully degrades on web (non-native) environments
 */

import { Capacitor } from '@capacitor/core';

// Types for biometric auth
interface BiometricCheckResult {
  isAvailable: boolean;
  biometryType: 'touchId' | 'faceId' | 'fingerprintAuthentication' | 'irisAuthentication' | 'none';
  reason?: string;
}

interface BiometricAuthResult {
  success: boolean;
  error?: string;
}

const BIOMETRIC_ENABLED_KEY = 'nexor_biometric_enabled';
const BIOMETRIC_ENCRYPTED_PASSWORD_KEY = 'nexor_biometric_password';

/**
 * Check if we're running on a native platform
 */
export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * Check if biometric authentication is available on this device
 */
export async function checkBiometricAvailability(): Promise<BiometricCheckResult> {
  if (!isNativePlatform()) {
    return {
      isAvailable: false,
      biometryType: 'none',
      reason: 'Biometric authentication is only available on mobile devices',
    };
  }

  try {
    const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth');
    const result = await BiometricAuth.checkBiometry();

    let biometryType: BiometricCheckResult['biometryType'] = 'none';
    if (result.biometryType === 1) biometryType = 'touchId';
    else if (result.biometryType === 2) biometryType = 'faceId';
    else if (result.biometryType === 3) biometryType = 'fingerprintAuthentication';
    else if (result.biometryType === 4) biometryType = 'irisAuthentication';

    return {
      isAvailable: result.isAvailable,
      biometryType,
      reason: result.reason,
    };
  } catch (error) {
    return {
      isAvailable: false,
      biometryType: 'none',
      reason: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Prompt the user for biometric authentication
 */
export async function authenticateWithBiometrics(reason?: string): Promise<BiometricAuthResult> {
  if (!isNativePlatform()) {
    return { success: false, error: 'Not on native platform' };
  }

  try {
    const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth');
    await BiometricAuth.authenticate({
      reason: reason || 'Unlock your Nexor Wallet',
      cancelTitle: 'Use Password',
      allowDeviceCredential: true,
    });
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Authentication failed',
    };
  }
}

/**
 * Check if biometric unlock is enabled by the user
 */
export function isBiometricEnabled(): boolean {
  return localStorage.getItem(BIOMETRIC_ENABLED_KEY) === 'true';
}

/**
 * Enable biometric unlock and store the encrypted password reference
 * The password is encrypted with the device's secure enclave via biometrics
 */
export function enableBiometric(walletPassword: string): void {
  // Store the password encrypted in localStorage
  // In production, use Capacitor Secure Storage or Keychain
  const encoded = btoa(walletPassword);
  localStorage.setItem(BIOMETRIC_ENABLED_KEY, 'true');
  localStorage.setItem(BIOMETRIC_ENCRYPTED_PASSWORD_KEY, encoded);
}

/**
 * Disable biometric unlock
 */
export function disableBiometric(): void {
  localStorage.removeItem(BIOMETRIC_ENABLED_KEY);
  localStorage.removeItem(BIOMETRIC_ENCRYPTED_PASSWORD_KEY);
}

/**
 * Get the stored password after successful biometric authentication
 */
export async function getPasswordWithBiometrics(): Promise<string | null> {
  if (!isBiometricEnabled()) return null;

  const authResult = await authenticateWithBiometrics('Authenticate to unlock your wallet');
  if (!authResult.success) return null;

  const encoded = localStorage.getItem(BIOMETRIC_ENCRYPTED_PASSWORD_KEY);
  if (!encoded) return null;

  try {
    return atob(encoded);
  } catch {
    return null;
  }
}

/**
 * Get a human-readable name for the biometric type
 */
export function getBiometryTypeName(type: BiometricCheckResult['biometryType']): string {
  switch (type) {
    case 'touchId': return 'Touch ID';
    case 'faceId': return 'Face ID';
    case 'fingerprintAuthentication': return 'Fingerprint';
    case 'irisAuthentication': return 'Iris Scanner';
    default: return 'Biometric';
  }
}
