# مستندات پروژه

سند تحلیل و طراحی، نمودارهای UML، ERD، تصمیم‌های معماری و سند طراحی AI.

## فهرست

| فایل | وضعیت | توضیح |
|---|---|---|
| [`requirements.md`](./requirements.md) | ✅ v1.0 | چشم‌انداز، محدوده، بازیگران، ۳۸ نیازمندی کارکردی، ۱۴ غیرکارکردی، قواعد کسب‌وکار |
| [`use-cases.md`](./use-cases.md) | ✅ v1.0 | ۸ یوزکیس الزامی PDF + ۷ یوزکیس خودمان با جریان اصلی/جایگزین و تست پذیرش |
| [`uml/use-case.md`](./uml/use-case.md) | ✅ | نمودار یوزکیس، روابط include/extend، مرز سیستم |
| [`uml/class.md`](./uml/class.md) | ✅ | نمودار کلاس دامنه + سرویس‌های منطقی |
| [`uml/sequence-quiz.md`](./uml/sequence-quiz.md) | ✅ | توالی ارسال کوییز، نمره‌دهی سمت سرور، XP و پت |
| [`uml/sequence-ai-tutor.md`](./uml/sequence-ai-tutor.md) | ✅ | توالی Tutor با cache، سقف هزینه، guardrail و fallback |
| [`database.md`](./database.md) | ✅ v1.0 | ERD پیاده‌شده، جدول‌های آینده، ناورداها، ایندکس و migration |
| [`decisions.md`](./decisions.md) | ✅ | ۱۲ ADR (پلتفرم، دیتابیس، ORM، Auth، LLM، پت، دامنه، Cache، guard) |
| [`architecture.md`](./architecture.md) | ✅ | لایه‌ها، مسیر فایل‌ها، جریان ثبت پاسخ، امنیت، تست |
| [`sprint-1.md`](./sprint-1.md) | ✅ | محدوده، کارهای انجام‌شده، قواعد XP، DoD، دمو، ریسک‌ها |
| [`phase-0.md`](./phase-0.md) | ✅ | خروجی فاز ۰ و تأیید نهایی |
| `ai-design.md` | ⬜ | سند پنج‌سؤالی هر فیچر AI (اسپرینت ۲) |

## اصول مستندسازی

- هر یوزکیس الزامی PDF باید در `use-cases.md` و ماتریس ردیابی `requirements.md` ردیف داشته باشد.
- برای هر فیچر AI، پنج بخش نوشته می‌شود: **problem / contract / checks / failure plan / proof**.
- نمودارها با Mermaid درون فایل‌های Markdown هستند تا در GitHub هم خوانا باشند.
- تغییر در تصمیم‌ها = افزودن ADR جدید، نه بازنویسی ADR قبلی.

## نقشهٔ ردیابی

```
PDF (UC1..UC8)  →  requirements §8.1  →  use-cases UC-01..UC-08  →  FRها §5  →  تست‌های پذیرش
بک‌لاگ PBها     →  requirements §9    →  اسپرینت‌ها
```
