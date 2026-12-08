# Promptها

از اسپرینت ۲، همهٔ promptها اینجا و در فایل نگهداری می‌شوند؛ نه پراکنده در کد.

## قواعد

- نام‌گذاری: `<feature>.<version>.md` — مثلاً `quiz-generator.v1.md`
- هر prompt شامل: نقش، ورودی، قرارداد خروجی (JSON schema)، محدودیت‌ها، مثال
- تغییر prompt = تغییر نسخه + ثبت در تاریخچه
- برای هر prompt، حداقل یک تست با ورودی ثابت در `web/src/**/*.test.ts` یا `prompts/tests/`
- خروجی LLM همیشه با Zod/JSON schema اعتبارسنجی شود
- دادهٔ حساس کاربر در prompt قرار نگیرد

## فیچرهای AI پروژه

1. Quiz generator
2. AI Tutor (حالت ساده/عمیق/راهنما)
3. Adaptive daily quests
4. Authoring assistant (پیش‌نویس معلم)
5. Written-answer feedback
