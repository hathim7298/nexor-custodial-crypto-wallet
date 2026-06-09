# Nexor Wallet — Mobile App Build Guide

This guide explains how to build Nexor Wallet as a native Android and iOS app using Capacitor.

---

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | 18+ | Build tooling |
| pnpm | 10+ | Package manager |
| Android Studio | Latest | Android builds |
| Xcode | 15+ | iOS builds (macOS only) |
| JDK | 17 | Android compilation |

---

## Project Configuration

The Capacitor config is in `capacitor.config.ts`:

- **App ID:** `com.nexor.wallet`
- **App Name:** Nexor Wallet
- **Web Directory:** `dist/public` (Vite build output)

---

## Quick Start

### 1. Install dependencies

```bash
pnpm install
```

### 2. Build the web app and sync to native platforms

```bash
pnpm mobile:build
```

This runs `vite build` and then `cap sync` to copy web assets into the native projects.

---

## Android

### Open in Android Studio

```bash
pnpm mobile:android
```

This builds the web app, syncs it, and opens Android Studio.

### Build APK manually

1. Open Android Studio
2. Go to **Build > Build Bundle(s) / APK(s) > Build APK(s)**
3. The APK will be in `android/app/build/outputs/apk/debug/`

### Build Release APK (for Play Store)

1. In Android Studio: **Build > Generate Signed Bundle / APK**
2. Create or select a keystore
3. Choose **Android App Bundle (AAB)** for Play Store upload
4. Build as **release**

### Key files

```
android/
├── app/
│   ├── src/main/
│   │   ├── AndroidManifest.xml    ← Permissions & app config
│   │   ├── res/                   ← Icons, splash screens
│   │   └── java/.../MainActivity.java
│   └── build.gradle               ← Dependencies & SDK versions
└── build.gradle                    ← Project-level config
```

### Change app icon

Replace the icon files in:
```
android/app/src/main/res/mipmap-*/ic_launcher.png
android/app/src/main/res/mipmap-*/ic_launcher_round.png
```

Or use Android Studio's **Image Asset Studio** (right-click `res` > New > Image Asset).

---

## iOS

### Open in Xcode

```bash
pnpm mobile:ios
```

### Build for device/simulator

1. Select your target device in Xcode
2. Press **Cmd + R** to build and run
3. For App Store: **Product > Archive**

### Key files

```
ios/
├── App/
│   ├── App/
│   │   ├── Info.plist              ← App configuration
│   │   ├── Assets.xcassets/        ← App icons
│   │   └── AppDelegate.swift
│   └── App.xcodeproj
└── Podfile                         ← CocoaPods dependencies
```

### Change app icon

Replace icons in `ios/App/App/Assets.xcassets/AppIcon.appiconset/`

---

## Development Workflow

### Live reload during development

Edit `capacitor.config.ts` and uncomment the server URL:

```ts
server: {
  url: 'http://192.168.x.x:5173',  // Your local IP
  cleartext: true,
}
```

Then run:
```bash
pnpm dev          # Start the web dev server
npx cap run android  # Run on connected device with live reload
```

Remember to comment out the `url` before building for production.

### Sync after web changes

After making changes to the web app:

```bash
pnpm cap:sync
```

---

## API Server Configuration

The mobile app needs to connect to your deployed backend. Update the API base URL:

1. Deploy your backend to your production server (e.g., `https://nexor.manus.space`)
2. The app will automatically use relative URLs which resolve to the deployed domain

For development with a local server, use the `server.url` config in `capacitor.config.ts`.

---

## Google Play Store Submission

| Field | Value |
|-------|-------|
| Package name | `com.nexor.wallet` |
| App name | Nexor Wallet |
| Category | Finance |
| Content rating | Everyone |

### Required assets for Play Store

- App icon: 512x512 PNG
- Feature graphic: 1024x500 PNG
- Screenshots: minimum 2, recommended 8 (phone + tablet)
- Short description: max 80 chars
- Full description: max 4000 chars

### Suggested short description

> Secure multi-chain HD wallet. Trade, invest, and grow across 12 blockchains.

---

## Apple App Store Submission

| Field | Value |
|-------|-------|
| Bundle ID | `com.nexor.wallet` |
| App name | Nexor Wallet |
| Category | Finance |
| Subcategory | Cryptocurrency |

### Requirements

- Apple Developer account ($99/year)
- App icons in all required sizes (use Xcode Asset Catalog)
- Screenshots for all supported device sizes
- Privacy policy URL (already at `/privacy`)

---

## Troubleshooting

### "dist/public directory missing"

Run `pnpm build` first to generate the web build, then `npx cap sync`.

### White screen on mobile

Check the browser console via Chrome DevTools (Android) or Safari Web Inspector (iOS). Common causes:
- API URL not reachable from device
- CORS issues with your backend

### Keyboard pushing content up

Already configured in `capacitor.config.ts` with `Keyboard.resize: 'body'`.

---

## Security Notes

- All wallet cryptography (BIP39, key derivation, AES-256-GCM) runs in the WebView's Web Crypto API
- Private keys never leave the device
- Consider adding biometric authentication via `@capacitor/biometrics` for wallet unlock
- The app uses HTTPS scheme by default (`androidScheme: 'https'`)
