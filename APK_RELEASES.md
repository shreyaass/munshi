# Munshi Android APK Releases, Checksums & VirusTotal Record

Permanent reference for Munshi's signed Android APK releases, VirusTotal scan hashes, and signing certificate fingerprints.

> **Security note:** Never store `.jks` keystore files or keystore passwords inside git. The release keystore (`munshi-release.jks`, alias `munshi-release`) is backed up outside the repository at `C:\Users\Shreyas\.munshi-keys\` and stored in GitHub Repository Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`).

---

## Signing Certificate (V2 / Release Keystore)

- **Distinguished Name:** `CN=Munshi App, OU=Mobile, O=Munshi, L=Bengaluru, ST=KA, C=IN`
- **Serial Number:** `d6c275b7e1beb8ea`
- **Validity:** `2026-12-07 14:37:05 UTC` → `2054-04-24 14:37:05 UTC`
- **Certificate SHA-256:** `6eea40471ced999d4ee9556e61f4ee47be3abe5ef70cb92f3229fd6980075f3e`
- **Certificate SHA-1:** `b8c1422eac9b9ed09a523a66e5f4e0ea283693c4`

---

## `v1.1.0` — Signed Release APK (With `BIND_NOTIFICATION_LISTENER_SERVICE`)

- **Package Name:** `com.munshi.app` (`versionCode 3`, `versionName 1.1.0`, `minSdk 24`, `targetSdk 36`, `debuggable = false`)
- **File Name:** `munshi-app-release.apk`
- **Size:** `55,630,479` bytes (`53.05 MB`)
- **GitHub Release Page:** https://github.com/shreyaass/munshi/releases/tag/v1.1.0
- **Direct Download URL:** https://github.com/shreyaass/munshi/releases/download/v1.1.0/munshi-app-release.apk

### VirusTotal Record
- **Detection Link:** https://www.virustotal.com/gui/file/ea5cf0c9e06075102a9e47444376cd82095eb1df1ada124a54b6b581e21dc554/detection
- **Details Link:** https://www.virustotal.com/gui/file/ea5cf0c9e06075102a9e47444376cd82095eb1df1ada124a54b6b581e21dc554/details
- **Vendor Score (2026-12-07 15:03:35 UTC):** `0 / 66` (*No security vendors flagged this file as malicious*)

### File Checksums
| Algorithm | Value |
|---|---|
| **SHA-256** | `ea5cf0c9e06075102a9e47444376cd82095eb1df1ada124a54b6b581e21dc554` |
| **SHA-1** | `06e5789450709512deca465ab3554123a8104874` |
| **MD5** | `b6ed95d786fd50506c291237e5a93476` |
| **Vhash** | `a4607af72df2d372b47f552c8e5155c4` |
| **Permhash** | `855ca860b05d6bc21026352d4a44190c8e53c3f14457b383ebb6980511b3daa4` |

### Play Protect Appeal History
- **Submitted:** `2026-12-07` via `https://support.google.com/googleplay/android-developer/contact/protectappeals` for `BIND_NOTIFICATION_LISTENER_SERVICE` (`MunshiNotificationListener`).
- **Status (`2026-12-25`):** Retested on Android after running Play Protect Scan — still blocked by Play Protect Enhanced Fraud Protection (`App blocked to protect your device`) when sideloaded from Chrome.
