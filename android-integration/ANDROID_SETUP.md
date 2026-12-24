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
