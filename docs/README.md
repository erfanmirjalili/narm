# مستندات پروژه

سند تحلیل و طراحی، نمودارهای UML، ERD، تصمیم‌های معماری و سند طراحی AI.

## فهرست

| فایل | وضعیت | توضیح |
|---|---|---|
| [`requirements.md`](./requirements.md) | ✅ v1.2 | چشم‌انداز، محدوده، بازیگران، FRها، NFRها، قواعد کسب‌وکار و وضعیت Sprint 2 تا 6 |
| [`use-cases.md`](./use-cases.md) | ✅ v1.1 | ۸ یوزکیس الزامی PDF + ۸ یوزکیس خودمان با جریان اصلی/جایگزین و تست پذیرش |
| [`uml/use-case.md`](./uml/use-case.md) | ✅ | نمودار یوزکیس، روابط include/extend، مرز سیستم |
| [`uml/class.md`](./uml/class.md) | ✅ | نمودار کلاس دامنه + سرویس‌های منطقی |
| [`uml/sequence-quiz.md`](./uml/sequence-quiz.md) | ✅ | توالی ارسال کوییز، نمره‌دهی سمت سرور، XP و پت |
| [`uml/sequence-ai-tutor.md`](./uml/sequence-ai-tutor.md) | ✅ | توالی Tutor با cache، سقف هزینه، guardrail و fallback (طرح آینده) |
| [`database.md`](./database.md) | ✅ v1.2 | ERD، جدول‌های Sprint 2 تا 6، ناورداها، ایندکس و migration |
| [`decisions.md`](./decisions.md) | ✅ | ۵۱ ADR (پلتفرم، دیتابیس، ORM، Auth، LLM، تعیین سطح، مرور، AI تألیف، همراه یادگیری، شواهد و پروندهٔ بسته، CSP، …) |
| [`architecture.md`](./architecture.md) | ✅ | لایه‌ها، جریان ثبت پاسخ، تعیین سطح، مرور، AI، امنیت، Sprint 6، تست |
| [`sprint-1.md`](./sprint-1.md) | ✅ | محدوده، کارهای انجام‌شده، قواعد XP، DoD، دمو، ریسک‌ها |
| [`sprint-2.md`](./sprint-2.md) | ✅ | چرخش نسخه، تعیین سطح، مرور، ۶ درس جدید، AI تألیف، تست و دمو |
| [`ai.md`](./ai.md) | ✅ | مسئله/قرارداد/اعتبارسنجی/شکست/شاهد برای قابلیت‌های AI و مرز پیاده‌نشده‌ها |
| [`phase-0.md`](./phase-0.md) | ✅ | خروجی فاز ۰ و تأیید نهایی |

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
