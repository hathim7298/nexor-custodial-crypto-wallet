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
// Legacy key written by an older version of this module that insecurely stored the
// wallet password as base64 in localStorage. The key is never written again; it is
// scrubbed unconditionally below and in every mutating entry point so that existing
// installs are cleaned up immediately, regardless of the biometric toggle state.
const BIOMETRIC_LEGACY_PASSWORD_KEY = 'nexor_biometric_password';

// Run once at module load: remove any previously stored plaintext credential so
// that existing users are protected as soon as this code is first executed.
localStorage.removeItem(BIOMETRIC_LEGACY_PASSWORD_KEY);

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
 * Enable biometric unlock.
 *
 * NOTE: The wallet password is intentionally NOT stored here. Biometrics
 * verify the user's identity via the OS prompt; the password must still be
 * supplied separately so that no unlock secret is held in JavaScript-readable
 * storage.
 */
export function enableBiometric(): void {
  // Scrub again defensively in case the module-level removal was bypassed
  // (e.g. server-side rendering or a test environment without full init).
  localStorage.removeItem(BIOMETRIC_LEGACY_PASSWORD_KEY);
  localStorage.setItem(BIOMETRIC_ENABLED_KEY, 'true');
}

/**
 * Disable biometric unlock and scrub any legacy stored values.
 */
export function disableBiometric(): void {
  localStorage.removeItem(BIOMETRIC_ENABLED_KEY);
  // Remove any password value that may have been written by an older version
  // of this code to prevent stale plaintext credentials from persisting.
  localStorage.removeItem(BIOMETRIC_LEGACY_PASSWORD_KEY);
}

/**
 * Perform a biometric authentication challenge.
 *
 * Returns true when the OS biometric prompt succeeds, false otherwise.
 * The wallet password is never stored or returned by this function; callers
 * must obtain the password through a separate, explicit user input.
 */
export async function getPasswordWithBiometrics(): Promise<boolean> {
  if (!isBiometricEnabled()) return false;

  const authResult = await authenticateWithBiometrics('Authenticate to unlock your wallet');
  return authResult.success;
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
