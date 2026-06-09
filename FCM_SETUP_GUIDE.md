# Firebase Cloud Messaging (FCM) Setup Guide

This guide walks you through configuring push notifications for Nexor Wallet using Firebase Cloud Messaging.

---

## Prerequisites

- A Google account
- Access to [Firebase Console](https://console.firebase.google.com/)
- Android Studio (for Android) or Xcode (for iOS)

---

## Step 1: Create a Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click **Add project**
3. Name it "Nexor Wallet" (or your preferred name)
4. Disable Google Analytics if not needed, then click **Create project**

---

## Step 2: Register Your Apps

### Android

1. In Firebase Console, click **Add app** → **Android**
2. Package name: `com.nexor.wallet`
3. App nickname: "Nexor Wallet"
4. Download `google-services.json`
5. Place it in: `android/app/google-services.json`

### iOS

1. In Firebase Console, click **Add app** → **iOS**
2. Bundle ID: `com.nexor.wallet`
3. Download `GoogleService-Info.plist`
4. Place it in: `ios/App/App/GoogleService-Info.plist`

---

## Step 3: Android Configuration

### Add Firebase SDK to Android

Edit `android/build.gradle` (project-level):
```gradle
buildscript {
    dependencies {
        classpath 'com.google.gms:google-services:4.4.0'
    }
}
```

Edit `android/app/build.gradle` (app-level):
```gradle
apply plugin: 'com.google.gms.google-services'

dependencies {
    implementation platform('com.google.firebase:firebase-bom:32.7.0')
    implementation 'com.google.firebase:firebase-messaging'
}
```

### Add notification icons

The app icons have already been generated. Android uses `ic_launcher` as the default notification icon. For a custom small notification icon, create a white-on-transparent version:

```xml
<!-- android/app/src/main/res/values/strings.xml -->
<resources>
    <string name="app_name">Nexor Wallet</string>
</resources>
```

---

## Step 4: iOS Configuration

### Enable Push Notifications capability

1. Open `ios/App/App.xcworkspace` in Xcode
2. Select the App target → **Signing & Capabilities**
3. Click **+ Capability** → **Push Notifications**
4. Click **+ Capability** → **Background Modes** → check **Remote notifications**

### Upload APNs Key to Firebase

1. Go to [Apple Developer Portal](https://developer.apple.com/) → **Keys**
2. Create a new key with **Apple Push Notifications service (APNs)** enabled
3. Download the `.p8` key file
4. In Firebase Console → **Project Settings** → **Cloud Messaging** → **iOS app configuration**
5. Upload the APNs key, enter Key ID and Team ID

---

## Step 5: Server-Side FCM Integration

### Get your FCM Server Key

1. Firebase Console → **Project Settings** → **Cloud Messaging**
2. Copy the **Server key** (or use the newer Firebase Admin SDK)

### Set the environment variable

Add your FCM server key as a secret in the project:

```
FCM_SERVER_KEY=your-fcm-server-key-here
```

### Server-side sending (already configured)

The push notification infrastructure is already set up in the codebase:

- `client/src/lib/pushNotifications.ts` — Client-side registration and permission handling
- `server/routers.ts` — `pushTokens.register` endpoint stores device tokens
- `server/db.ts` — Device token CRUD operations

To send push notifications from the server, add this utility:

```typescript
// server/fcm.ts
import axios from "axios";
import { getActiveTokensForUser, getAllActiveTokens } from "./db";

const FCM_URL = "https://fcm.googleapis.com/fcm/send";
const FCM_KEY = process.env.FCM_SERVER_KEY;

interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export async function sendPushToUser(userId: number, payload: PushPayload) {
  if (!FCM_KEY) return; // Graceful degradation
  
  const tokens = await getActiveTokensForUser(userId);
  if (tokens.length === 0) return;

  for (const { token } of tokens) {
    try {
      await axios.post(FCM_URL, {
        to: token,
        notification: { title: payload.title, body: payload.body },
        data: payload.data || {},
      }, {
        headers: {
          Authorization: `key=${FCM_KEY}`,
          "Content-Type": "application/json",
        },
      });
    } catch (err) {
      console.warn(`FCM send failed for token ${token}:`, err);
    }
  }
}

export async function sendPushBroadcast(payload: PushPayload) {
  if (!FCM_KEY) return;
  
  const tokens = await getAllActiveTokens();
  // FCM supports up to 500 tokens per multicast
  const tokenStrings = tokens.map(t => t.token);
  
  try {
    await axios.post(FCM_URL, {
      registration_ids: tokenStrings.slice(0, 500),
      notification: { title: payload.title, body: payload.body },
      data: payload.data || {},
    }, {
      headers: {
        Authorization: `key=${FCM_KEY}`,
        "Content-Type": "application/json",
      },
    });
  } catch (err) {
    console.warn("FCM broadcast failed:", err);
  }
}
```

---

## Step 6: Test Push Notifications

### Using Firebase Console

1. Go to Firebase Console → **Messaging** → **Create your first campaign**
2. Select **Firebase Notification messages**
3. Enter a title and body
4. Target your app
5. Click **Send test message** and enter a device token

### Using the Admin Panel

1. Log in as admin
2. Go to **Admin → Notifications**
3. Send a notification — it will create an in-app notification AND trigger a push notification (once FCM is configured)

---

## Architecture Overview

```
User's Device
  └─ Capacitor App
       └─ @capacitor/push-notifications
            └─ Registers with FCM/APNs
                 └─ Gets device token
                      └─ Sends to server via tRPC pushTokens.register
                           └─ Stored in device_tokens table

Server (on event: trade, KYC update, admin broadcast)
  └─ Creates in-app notification (notifications table)
  └─ Sends FCM push via server/fcm.ts
       └─ FCM delivers to device
            └─ Native notification shown
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| No notifications on Android | Check `google-services.json` is in `android/app/` |
| No notifications on iOS | Verify APNs key is uploaded to Firebase |
| Token registration fails | Ensure push permissions are granted |
| Notifications arrive but no sound | Check device notification settings |
| FCM sends fail silently | Verify `FCM_SERVER_KEY` env variable is set |
