# SetuX — Next.js (Admin + Website + API + MySQL)

एक ही Next.js 15 प्रोजेक्ट में तीन चीज़ें:

| URL | क्या खुलेगा |
|---|---|
| `/` | यूज़र वेबसाइट (होम, परीक्षाएँ, परीक्षा विवरण, PYQ, लॉग-इन, भुगतान, मेरा खाता, संपर्क, नीतियाँ) |
| `/admin` | एडमिन पैनल (लॉग-इन ज़रूरी) |
| `/api/v1/...` | Flutter ऐप के लिए REST API |

## 1. सेटअप

```bash
npm install
cp .env.example .env          # DB, JWT, एडमिन, Fast2SMS (WhatsApp OTP) और Razorpay की वैल्यू भरें
# MySQL में डेटाबेस बनाएँ:
#   CREATE DATABASE setux_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
npm run db:setup              # टेबल + डिफ़ॉल्ट सेटिंग + एडमिन
npm run db:demo               # (वैकल्पिक) डेमो कैटेगरी/परीक्षा/प्रश्न भी
npm run dev                   # http://localhost:3000  और  /admin
```

प्रोडक्शन: `npm run build && npm start` (Node 18.18+ / 20+)। `uploads/` फ़ोल्डर लिखने योग्य होना चाहिए (या `UPLOAD_DIR` बदलें)।

## 2. एडमिन वर्कफ़्लो

1. **श्रेणियाँ** → श्रेणी बनाएँ (SSC, रेलवे, बैंक…)
2. **परीक्षाएँ** → परीक्षा बनाएँ (इमेज, नाम, कीमत, MRP, मुफ़्त टेस्ट की संख्या)
3. परीक्षा खोलें → **Pre/Mains टॉगल** (बंद = एक सिलेबस, चालू = Pre और Mains अलग)
4. हर चरण की सेटिंग: समय, डिफ़ॉल्ट अंक, डिफ़ॉल्ट नेगेटिव मार्किंग
5. **विषय जोड़ें** (सामान्य बुद्धि, सामान्य जागरूकता, मात्रात्मक योग्यता…) + हर टेस्ट में कितने प्रश्न
6. विषय खोलें → **MCQ जोड़ें** (प्रश्न और हर विकल्प में इमेज, हर प्रश्न के अपने अंक/नेगेटिव) या **JSON अपलोड**
7. **PYQ** → पेपर बनाएँ (वर्ष, शिफ्ट, चरण) → उसमें प्रश्न जोड़ें या JSON अपलोड
8. **होम मैनेजमेंट** → कौन-सी परीक्षा ट्रेंडिंग/नया बैनर, कौन-सी श्रेणियाँ किस क्रम में, होम पर कौन-सी परीक्षाएँ
9. **सेटिंग** → नाम, लोगो, सपोर्ट, टेस्ट नियम, ऐप (maintenance, min version), नीतियाँ, एडमिन यूज़र

**मॉक टेस्ट अपने-आप बनते हैं:** टेस्ट N = हर विषय के N-वें ब्लॉक के प्रश्न (`questions_per_test` के हिसाब से)। पहले `free_tests` टेस्ट मुफ़्त।

## 3. JSON फ़ॉर्मेट

डेमो फ़ाइल: `public/demo-questions.json` (एडमिन में "डेमो JSON डाउनलोड" बटन)।

```json
[
  {
    "question": "प्रश्न का टेक्स्ट",
    "question_image": "https://.../fig.png",
    "options": [
      { "text": "विकल्प A", "image": null },
      { "text": "विकल्प B" }, { "text": "विकल्प C" }, { "text": "विकल्प D" }
    ],
    "correct": "B",
    "marks": 2,
    "negative_marks": 0.5,
    "explanation": "हल",
    "difficulty": "medium",
    "topic": "प्रतिशत"
  }
]
```
`option_a … option_d` भी चलते हैं; `correct` = A–D या 1–4; `marks`/`negative_marks` न दें तो चरण के डिफ़ॉल्ट लगेंगे।

## 4. API (base `/api/v1`, लॉग-इन के बाद `Authorization: Bearer <token>`)

| Method | Path | काम |
|---|---|---|
| POST | `/auth/send-otp` | `{phone}` → WhatsApp पर 6 अंकों का OTP (Fast2SMS) |
| POST | `/auth/verify-otp` | `{phone, otp}` → `{token, user, is_new}` (पहली बार में खाता अपने-आप बनता है) |
| GET | `/auth/me` | लॉग-इन यूज़र |
| GET | `/home` | ऐप सेटिंग, फ़ीचर्ड बैनर, श्रेणियाँ, होम परीक्षाएँ, नवीनतम |
| GET | `/categories` | सभी श्रेणियाँ |
| GET | `/exams?category=&q=&page=` | परीक्षा सूची |
| GET | `/exams/:id` | विवरण: चरण, विषय, टेस्ट (free/unlocked), PYQ |
| GET | `/exams/:id/tests/:stage/:no` | टेस्ट के प्रश्न (stage = single/pre/mains) |
| POST | `/exams/:id/tests/:stage/:no/submit` | `{answers:{"<qid>":"A"}, time_taken_sec}` → परिणाम |
| GET / POST | `/pyq/:id`, `/pyq/:id/submit` | PYQ पेपर |
| POST | `/payments/create-order` | `{exam_id}` → Razorpay order (मुफ़्त हो तो सीधे enroll) |
| POST | `/payments/verify` | Razorpay handler का response |
| POST | `/payments/webhook` | Razorpay webhook |
| GET | `/attempts`, `/attempts/:id` | परिणाम + हल (images सहित) |
| GET | `/my/exams` | खरीदी गई परीक्षाएँ |

## 5. Razorpay

- `.env` में `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (secret सिर्फ़ सर्वर पर रहता है)।
- Dashboard → Webhooks → URL `https://your-domain/api/v1/payments/webhook`, events: `payment.captured`, `order.paid`, `payment.failed`, secret = `RAZORPAY_WEBHOOK_SECRET`।
- वेबसाइट पर Checkout पेज और ऐप दोनों यही API इस्तेमाल करते हैं; भुगतान होते ही परीक्षा दोनों जगह खुल जाती है।

## 6. सुरक्षा नोट

- `JWT_SECRET` लंबा और रैंडम रखें; पहले लॉग-इन के बाद एडमिन पासवर्ड बदलें।
- `.env` कभी Git/ZIP में न डालें।
