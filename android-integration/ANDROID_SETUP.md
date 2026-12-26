# MY LIFE OS — Android 16 / HyperOS 3 (POCO X6 Pro) Oʻrnatish va APK Yigʻish Qoʻllanmasi

> **Muhim aniqlik:** Ushbu bulut muhiti **React + TypeScript + Vite + PWA** loyihasidir. Bu yerda toʻgʻridan-toʻgʻri `.apk` fayl kompilyatsiya qilinmaydi. Quyidagi qadamlar orqali oʻz kompyuteringizda **Android Studio** yordamida haqiqiy `.apk` yigʻishingiz mumkin.

---

## 1. Hozirgi PWA versiyasini POCO X6 Pro'ga oʻrnatish (eng tez usul)
1. Ilova havolasini telefon **Chrome** brauzerida oching.
2. Yuqori oʻng menyu (`⋮`) → **Ilovani oʻrnatish (Install app / Add to Home screen)**.
3. Oflayn rejimda saqlash (IndexedDB v4), Qazo hisobi, Xavfsiz rejim matn tekshiruvi, Raqamli farovonlik (oʻz vaqtini avtomatik + boshqa ilovalarni qoʻlda kiritish) va Bildirishnomalar markazi darhol ishlaydi.

---

## 2. Haqiqiy Android APK yigʻish (Capacitor + Android Studio)
1. Kompyuterda **Node.js (20+)** va **Android Studio (SDK 36 / Android 16)** oʻrnating.
2. Loyiha ildizida:
   ```bash
   npm install
   npm run build
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap init "MY LIFE OS" uz.mylifeos.app --web-dir dist
   npx cap add android
   npx cap sync android
   ```
3. `android-integration/` papkasidagi fayllarni koʻchiring:
   - `AndroidManifest.xml` → kerakli ruxsatlar va `<service>` qismini `android/app/src/main/AndroidManifest.xml` ga qoʻshing.
   - `res/xml/accessibility_service_config.xml` → `android/app/src/main/res/xml/`
   - `kotlin/uz/mylifeos/app/*.kt` → `android/app/src/main/java/uz/mylifeos/app/`
   - `android/app/src/main/res/values/strings.xml` ga qoʻshing:
     ```xml
     <string name="safe_mode_accessibility_description">Qurilma ichida kalit soʻzlarni tekshirish (maʼlumotlar hech qayerga yuborilmaydi, parollar oʻqilmaydi).</string>
     ```
4. Android Studio'da `npx cap open android` → **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

---

## 3. Kerakli Android Ruxsatlari va Cheklovlar
| Ruxsat | Maqsadi | Cheklov |
|---|---|---|
| `POST_NOTIFICATIONS` | 14 toifadagi eslatmalar | Android 13+ da foydalanuvchi ruxsati kerak |
| `PACKAGE_USAGE_STATS` | Boshqa ilovalarning haqiqiy ekran vaqti | Sozlamalar → Usage Access'dan qoʻlda yoqiladi |
| `BIND_ACCESSIBILITY_SERVICE` | Boshqa ilovalardagi koʻrinadigan matnni tekshirish | Rasm, video, `FLAG_SECURE`, parol maydonlarini oʻqimaydi |
| `RECEIVE_BOOT_COMPLETED` | Telefon oʻchib-yonganda eslatmalarni tiklash | HyperOS 3 Avto-ishga tushirish (Autostart) kerak |
| `SCHEDULE_EXACT_ALARM` | Aniq vaqtdagi namoz/qazo eslatmalari | Ixtiyoriy |

## 4. POCO X6 Pro (HyperOS 3) Batareya Sozlamalari
Yopiq ilovada eslatmalar kechikmasligi uchun:
- **Sozlamalar → Ilovalar → MY LIFE OS → Batareya tejash → Cheklovsiz (No restrictions)**
- **Avto-ishga tushirish (Autostart)** → Yoqish
- Oxirgi ilovalar (Recents) oynasida ilovani qulflash (Lock)

---

## 5. Firebase Authentication & Bulut Sinxronizatsiyasi (Web + Android Capacitor)
- **Web Loyiha:** `primeval-math-9bcxw`
- **Firestore Enterprise Database ID:** `ai-studio-mylifeos-d677791a-90fa-4d50-bf7a-2ac797ccc401`
- **Email/Parol kirishni yoqish:** Firebase Console → **Authentication → Sign-in method → Email/Password → Enable**.
- **Authorized Domains:** Firebase Console → **Authentication → Settings → Authorized domains** roʻyxatiga ishlab chiqarish (production) domeningizni qoʻshing.
- **Native Android (Capacitor APK) Google Sign-In:**
  1. Firebase Console → **Project Settings → Add app → Android** (`uz.mylifeos.app`).
  2. Debug va Release keystore **SHA-1** va **SHA-256** barmoq izlarini (`./gradlew signingReport`) qoʻshing.
  3. `google-services.json` faylini `android/app/` papkasiga joylashtiring.
  4. Native Google Credential Manager / `@capacitor-firebase/authentication` plaginidan foydalaning (WebView ichidagi `signInWithPopup` Google OAuth siyosati tufayli native APKda cheklanishi mumkin).
- **Xarajat va Bepul Kvota (Enterprise Spark bepul reja):** Kuniga **50,000 read units**, **40,000 write units**, **50,000 real-time update units** (Tinch okeani yarim tunda yangilanadi). Katta video/audio/PDF fayllar Firestorega yuklanmaydi.

---

## 6. Fondagi Audio Ijro Tizimi (AndroidX Media3 Foreground Service — Issue #14)
Qurʼon va Musiqa ijrosi ekran almashganda, bosh ekranga chiqqanda, boshqa ilova ochilganda yoki ekran qulflanganda uzluksiz davom etishi uchun `android-integration/kotlin/uz/mylifeos/app/media/` ichida toʻliq native stek qoʻshilgan:
- `PlaybackService.kt` — `MediaSessionService` + `ExoPlayer` + `DefaultMediaNotificationProvider` + `AudioAttributes` (`handleAudioFocus = true`) + `setHandleAudioBecomingNoisy(true)` + `C.WAKE_MODE_NETWORK` + avtomatik qayta ulanish (3 urinish).
- `PlaybackStateStore.kt` — Qurʼon va Musiqa navbatlarini alohida-alohida `SharedPreferences` da saqlaydi (sovuq ishga tushganda avtomatik ijroni boshlamaydi).
- `MediaPlaybackPlugin.kt` — `MediaController` orqali Capacitor Web UI (`src/lib/playback/nativeAudioBridge.ts`) ni `PlaybackService` ga ulaydi.

### Qoʻshimcha qadamlar (`MainActivity.kt` va `AndroidManifest.xml`):
1. `android-integration/kotlin/uz/mylifeos/app/media/*.kt` fayllarini `android/app/src/main/java/uz/mylifeos/app/media/` ga koʻchiring.
2. `android-integration/build.gradle.kts` dagi `media3-*` va `kotlinx-coroutines-android` kutubxonalarini `android/app/build.gradle.kts` ga qoʻshing.
3. `android-integration/AndroidManifest.xml` dagi `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `WAKE_LOCK`, `INTERNET`, `ACCESS_NETWORK_STATE`, `BLUETOOTH_CONNECT`, `.media.PlaybackService` va `MediaButtonReceiver` qismlarini koʻchiring.
4. `MainActivity.kt` ichida `super.onCreate(savedInstanceState)` dan **oldin** plagini roʻyxatdan oʻtkazing:
   ```kotlin
   import uz.mylifeos.app.media.MediaPlaybackPlugin

   class MainActivity : BridgeActivity() {
       override fun onCreate(savedInstanceState: Bundle?) {
           registerPlugin(MediaPlaybackPlugin::class.java)
           super.onCreate(savedInstanceState)
       }
   }
   ```
5. Android 13+ da birinchi marta audio yoqilganda `POST_NOTIFICATIONS` ruxsatini bering va **HyperOS 3** uchun **Batareya tejash → Cheklovsiz** rejimini yoqing.
