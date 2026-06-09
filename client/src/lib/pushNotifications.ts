/**
 * Push Notifications Utility
 * Uses @capacitor/push-notifications for Firebase Cloud Messaging
 * Gracefully degrades on web (non-native) environments
 */

import { Capacitor } from '@capacitor/core';

interface PushNotificationToken {
  value: string;
}

interface PushNotificationData {
  id: string;
  title?: string;
  body?: string;
  data?: Record<string, string>;
}

type NotificationHandler = (notification: PushNotificationData) => void;

const PUSH_TOKEN_KEY = 'nexor_push_token';
const PUSH_ENABLED_KEY = 'nexor_push_enabled';

// Notification category preferences
const PUSH_CATEGORIES_KEY = 'nexor_push_categories';

export interface PushCategories {
  trades: boolean;
  kyc: boolean;
  system: boolean;
  promotions: boolean;
}

const DEFAULT_CATEGORIES: PushCategories = {
  trades: true,
  kyc: true,
  system: true,
  promotions: true,
};

/**
 * Check if push notifications are supported
 */
export function isPushSupported(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * Initialize push notifications and request permission
 */
export async function initializePushNotifications(
  onTokenReceived?: (token: string) => void,
  onNotificationReceived?: NotificationHandler,
  onNotificationTapped?: NotificationHandler,
): Promise<boolean> {
  if (!isPushSupported()) {
    console.log('[Push] Not on native platform, skipping initialization');
    return false;
  }

  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');

    // Request permission
    const permResult = await PushNotifications.requestPermissions();
    if (permResult.receive !== 'granted') {
      console.log('[Push] Permission not granted');
      return false;
    }

    // Register for push notifications
    await PushNotifications.register();

    // Listen for token
    PushNotifications.addListener('registration', (token: PushNotificationToken) => {
      console.log('[Push] Token received:', token.value);
      localStorage.setItem(PUSH_TOKEN_KEY, token.value);
      localStorage.setItem(PUSH_ENABLED_KEY, 'true');
      onTokenReceived?.(token.value);
    });

    // Listen for registration errors
    PushNotifications.addListener('registrationError', (error: any) => {
      console.error('[Push] Registration error:', error);
    });

    // Listen for incoming notifications (foreground)
    PushNotifications.addListener('pushNotificationReceived', (notification: any) => {
      console.log('[Push] Notification received:', notification);
      onNotificationReceived?.({
        id: notification.id,
        title: notification.title,
        body: notification.body,
        data: notification.data,
      });
    });

    // Listen for notification taps (background/killed)
    PushNotifications.addListener('pushNotificationActionPerformed', (action: any) => {
      console.log('[Push] Notification tapped:', action);
      onNotificationTapped?.({
        id: action.notification.id,
        title: action.notification.title,
        body: action.notification.body,
        data: action.notification.data,
      });
    });

    return true;
  } catch (error) {
    console.error('[Push] Initialization failed:', error);
    return false;
  }
}

/**
 * Get the stored push token
 */
export function getStoredPushToken(): string | null {
  return localStorage.getItem(PUSH_TOKEN_KEY);
}

/**
 * Check if push notifications are enabled
 */
export function isPushEnabled(): boolean {
  return localStorage.getItem(PUSH_ENABLED_KEY) === 'true';
}

/**
 * Disable push notifications
 */
export async function disablePushNotifications(): Promise<void> {
  if (!isPushSupported()) return;

  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    await PushNotifications.removeAllListeners();
    localStorage.removeItem(PUSH_TOKEN_KEY);
    localStorage.setItem(PUSH_ENABLED_KEY, 'false');
  } catch (error) {
    console.error('[Push] Failed to disable:', error);
  }
}

/**
 * Get notification category preferences
 */
export function getPushCategories(): PushCategories {
  try {
    const stored = localStorage.getItem(PUSH_CATEGORIES_KEY);
    if (stored) return JSON.parse(stored);
  } catch {}
  return DEFAULT_CATEGORIES;
}

/**
 * Update notification category preferences
 */
export function setPushCategories(categories: Partial<PushCategories>): void {
  const current = getPushCategories();
  const updated = { ...current, ...categories };
  localStorage.setItem(PUSH_CATEGORIES_KEY, JSON.stringify(updated));
}

/**
 * Clear all push notification data
 */
export async function clearPushData(): Promise<void> {
  localStorage.removeItem(PUSH_TOKEN_KEY);
  localStorage.removeItem(PUSH_ENABLED_KEY);
  localStorage.removeItem(PUSH_CATEGORIES_KEY);

  if (isPushSupported()) {
    try {
      const { PushNotifications } = await import('@capacitor/push-notifications');
      await PushNotifications.removeAllDeliveredNotifications();
      await PushNotifications.removeAllListeners();
    } catch {}
  }
}
