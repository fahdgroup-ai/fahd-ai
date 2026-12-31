# fahd-ai

مساعد فهد — تطبيق محادثة عربي على Cloudflare Workers + Workers AI.

- `worker.js` — الـWorker: `/api/chat` و`/api/health`، ويستخدم binding اسمه `AI`.
- `public/index.html` — واجهة المحادثة (عربي RTL، تعمل على الموبايل).
- `wrangler.toml` — الإعدادات (Workers AI + static assets).

## محلياً
    npm install
    npx wrangler dev

## النشر
أي push على `main` بينشر تلقائياً عبر Cloudflare Workers Builds، أو يدوياً `npx wrangler deploy`.

---
آخر تحديث: 2026-12-31 00:31 UTC
