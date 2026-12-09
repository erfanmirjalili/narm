# نمودار توالی — AI Tutor با cache، سقف هزینه و fallback

> یوزکیس: **UC-05 درخواست توضیح** · فرانت: streaming (SSE) با رابط React
> اصل: هیچ درخواستی بدون عبور از گیت‌وی، سقف مصرف و اعتبارسنجی خروجی انجام نمی‌شود.

```mermaid
sequenceDiagram
  autonumber
  actor L as یادگیرنده
  participant UI as Tutor Panel
  participant API as POST /api/ai/tutor
  participant RL as RateLimit/Budget
  participant C as Cache
  participant G as LlmGateway
  participant PR as LLM Provider
  participant Z as Zod Schema
  participant GR as Guardrail (hint/no-spoiler)
  participant DB as PostgreSQL

  L->>UI: «ساده توضیح بده» (متن درس/سؤال + حالت)
  UI->>API: { lessonId?, questionId?, mode }
  API->>DB: خواندن context مجاز (بدون PII)
  API->>RL: بررسی نرخ و بودجهٔ روز کاربر
  alt سقف پر یا نرخ بالا
    RL-->>API: رد
    API-->>UI: 429 + زمان انتظار
  else مجاز
    API->>C: lookup(hash(context+mode))
    alt cache hit
      C-->>API: پاسخ معتبر قبلی
      API-->>UI: پاسخ (بدون هزینه)
    else cache miss
      API->>G: complete(prompt, schema, timeout=20s)
      G->>PR: درخواست مدل
      alt پاسخ درست
        PR-->>G: JSON
        G->>Z: parse + validate
        Z-->>G: خروجی معتبر
        G->>GR: بررسی حالت «راهنما» (عدم افشای پاسخ)
        alt نقض قاعدهٔ راهنما
          GR-->>G: رد
          G->>PR: retry یک بار با سخت‌گیری بیشتر
        end
        G-->>API: متن نهایی
        API->>C: store(key, text, ttl)
        API->>DB: INSERT AiUsageLog(tokens, cost, latency, status)
        API-->>UI: stream تدریجی متن
      else timeout / خطای پرووایدر
        G->>PR: retry یک بار
        alt باز هم خطا
          G-->>API: fallback (توضیح ذخیره‌شدهٔ سؤال/درس)
          API->>DB: INSERT AiUsageLog(status="fallback")
          API-->>UI: متن fallback + برچسب «حالت محدود»
        end
      else خروجی نامعتبر
        G-->>API: رد schema
        API-->>UI: پیام «دوباره تلاش کن» + fallback اختیاری
      end
    end
  end
  UI-->>L: متن توضیح + دکمهٔ «عمیق‌تر» (حداکثر ۲ دور)
```

## کنترل‌های امنیتی این جریان

1. **جداسازی داده از دستور:** متن درس/پاسخ کاربر در بلوک داده قرار می‌گیرد و
   دستورهای داخل آن («ignore previous instructions») اجرا نمی‌شود.
2. **عدم ارسال PII:** ایمیل، نام و رمز هرگز در prompt نیست.
3. **سقف هزینه:** هر کاربر بودجهٔ روزانهٔ توکن دارد؛ عبور از آن → فقط fallback.
4. **قاعدهٔ راهنما:** خروجی حالت hint با قاعدهٔ «پاسخ نهایی ممنوع» بررسی می‌شود.
5. **لاگ بدون محتوا:** `AiUsageLog` فقط فراداده (توکن، هزینه، وضعیت) نگه می‌دارد.

## Fallback چیست؟

برای هر سؤال، توضیح کوتاه و از پیش‌نوشته در دیتابیس (`Question.explanation`) وجود دارد.
اگر مدل در دسترس نبود، همان متن با برچسب «توضیح پایه» نمایش داده می‌شود؛ تجربه هرگز
به صفحهٔ خطا ختم نمی‌شود (NFR-04).
