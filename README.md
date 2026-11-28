# Mini Instagram

Telegram Mini App барои акс, видеои кӯтоҳ, сториз, обуна, шарҳ ва огоҳӣ.

## Оғоз дар компютер

```bash
npm install
npm run install:all
npm run dev
```

Браузер: [http://localhost:5173](http://localhost:5173)

Бе `BOT_TOKEN` барнома бо ҳисоби намоишии `@shumo` кушода мешавад. Дар профил метавонед ба ҳисобҳои дигар гузаред ва обунаро санҷед.

## Дар Telegram

1. Аз @BotFather бот созед ва токенро гиред.
2. `.env.example`-ро ба `.env` нусха кунед.
3. `BOT_TOKEN` ва `WEBAPP_URL` (суроғаи HTTPS, масалан Cloudflare Tunnel ба порт 5173) гузоред.
4. `npm run dev` ё `npm start`.
5. Ба бот `/start` фиристед ва тугмаи «Кушодани барнома»-ро пахш кунед.

`initData` дар сервер бо HMAC санҷида мешавад. Вақте `BOT_TOKEN` ҳаст, вуруди намоишӣ хомӯш аст. Барои ҳар ду якҷоя: `DEMO_LOGIN=true`.

Огоҳиҳои лайк, шарҳ ва обуна, агар корбар ботро `/start` карда бошад, ба чати Telegram низ мераванд.

## База дар Neon

1. Дар [console.neon.tech](https://console.neon.tech) лоиҳа созед.
2. Connect → **Pooled connection** нусха кунед. Дар суроға калимаи `-pooler` ҳаст.
3. Дар `.env` гузоред: `POSTGRES_URL=postgresql://...`
4. Ҷадвалҳо ва маълумоти намоиширо созед:

```bash
npm run db:setup
```

5. `npm run dev`. Дар `http://localhost:4000/api/health` бояд `"db":"neon"` бошад.

Бе `POSTGRES_URL` барнома бо SQLite мемонад. Ҳамин сатрро дар Vercel → Environment Variables низ гузоред. Ҷадвалҳо ҳангоми аввалин дархост худашон сохта мешаванд.

## Дар Vercel

Фронтенд статикӣ, backend ҳамчун функсияи `/api` ва базаи Postgres (Neon) якҷоя мешинанд. Диски Vercel доимӣ нест, бинобар ин аксҳои нав дар Vercel Blob мемонанд. Аксҳои намоишӣ аз `/media` дода мешаванд.

1. Лоиҳаро ба GitHub гузоред. Файли `.env`-ро commit накунед.
2. Дар [vercel.com](https://vercel.com) репозиториро Import кунед. Танзимоти build аз `vercel.json` гирифта мешавад.
3. `POSTGRES_URL`-ро аз Neon гузоред, ё Storage → Neon илова кунед, то Vercel худ ин сатрро гузорад.
4. Storage → Blob илова кунед. Vercel худ `BLOB_READ_WRITE_TOKEN`-ро мегузорад.
5. Environment Variables:
   - `BOT_TOKEN` — токени @BotFather
   - `WEBAPP_URL` — `https://номи-лоиҳа.vercel.app`
   - `DEMO_LOGIN` — `true`, агар вуруди намоишӣ ҳам бо бот лозим бошад
6. Deploy. Пас аз нашри production бот webhook-ро ба `https://номи-лоиҳа.vercel.app/api/telegram/webhook` мегузорад ва тугмаи меню ҳамин суроғаро мекушояд.
7. Санҷед: `https://номи-лоиҳа.vercel.app/api/health` бояд `"db":"neon"` баргардонад.

Дар компютер, агар `POSTGRES_URL` холӣ бошад, ҳамон SQLite ва папкаи `backend/uploads` кор мекунанд. Пас аз deploy webhook фаъол мешавад ва боти маҳаллӣ дигар polling намекунад.

## Стек

- Frontend: React, Vite, Tailwind CSS, `@twa-dev/sdk`
- Backend: Node.js, Express. Дар компютер SQLite, дар Vercel Postgres (Neon)
- Аксҳо: Sharp → WebP. Дар Vercel — Blob, дар компютер — `backend/uploads`
- Кэш: хотира, ё Redis агар `REDIS_URL` бошад
- Бот: Telegraf. Дар компютер polling, дар Vercel webhook

## Минбаъд

Telegram Stars / TON, паёмҳои хусусӣ ва Reels дар ин версия нестанд.
