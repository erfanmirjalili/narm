# web

اپ Next.js پروژهٔ «نارم».

راهنمای کامل اجرا، دیتابیس، migration و seed در [`../README.md`](../README.md) است.

```powershell
npm install
Copy-Item .env.example .env   # رمز دیتابیس را جایگزین کن
npx prisma migrate deploy
npm run db:seed
npm run dev
```
