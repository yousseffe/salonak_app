# حجوزات وحماية صالونك

| الفولدر | هو إيه |
|---|---|
| `salonak-backend` | السيرفر: الحجوزات + لوحة الأجهزة `/admin` |
| `salonak-web` | موقع الحجز ولوحة تحكم الصالون |
| `salonak-app` | تطبيق الديسكتوب |

**سيرفر وقاعدة بيانات لكل صالون.** البيانات مفيهاش فصل بين صالون والتاني.

## التشغيل على جهازك

```bash
npm install
npm run setup -- --email you@example.com
npm start
```

`setup` بيعمل `.env` (الأسرار وباسوردات الدخول) و `../salonak-app/electron/config/cloud.json`. محتاج MongoDB شغال.

الموقع:

```bash
cd ../salonak-web && npm install && npm run dev
```

التطبيق:

```bash
cd ../salonak-app && npm run demo
```

أول مرة التطبيق هيقفل ويعرض معرف الجهاز. انسخه، افتح `http://localhost:3000/admin`، اضغط Add Device، والتطبيق هيفتح لوحده خلال 30 ثانية.

## النشر لعميل

1. اعمل قاعدة MongoDB Atlas جديدة للعميل.
2. `npm run setup -- --url https://<السيرفر>` (امسح `.env` و `cloud.json` القدام الأول)، وبعدين حط رابط Atlas في `MONGODB_URI` ورابط الموقع في `FRONTEND_URL`.
3. ارفع السيرفر على Vercel وحط كل متغيرات `.env` هناك.
4. ارفع `salonak-web` ومعاه `VITE_API_URL=https://<السيرفر>/api`.
5. ابني التطبيق و `cloud.json` موجود.

رفع صور الخدمات محتاج حساب Cloudinary (`CLOUDINARY_*`).

## الحماية

- التطبيق بيسأل السيرفر عند الفتح وكل 30 ثانية، والرد موقَّع فمينفعش يتزوّر.
- من غير إنترنت بيشتغل 7 أيام (`offlineGraceDays`)، والجهاز المقفول بيفضل مقفول.
- من غير `cloud.json` التطبيق بيرجع للقفل المحلي القديم والحجوزات بتختفي.
