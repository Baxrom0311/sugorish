# Sug'orish tizimi

Yer osti suvi filtrlanib **rezervuarga** yig'iladi, rezervuardan 3 ta nasos **3 ta zonani** sug'oradi.
ESP32 har zonadagi tuproq namligini o'lchaydi va nasoslarni o'zi boshqaradi; backend va panel orqali
real vaqtda kuzatish va boshqarish mumkin.

```
                 ┌─────────── ESP32 (iot/) ───────────┐
 yer osti suvi → │ rele1: to'ldirish nasosi → REZERVUAR│
                 │ rele2..4: zona 1..3 nasosi          │ ← sensor 1..3 (GPIO 34,35,32)
                 └──────────────┬──────────────────────┘
                        WebSocket (wss)
                                │
              FastAPI backend (backend/) ──── SQLite / Postgres
                                │ WebSocket
                         React panel (frontend/)
```

| Papka | Stack |
|---|---|
| `backend/` | Python, FastAPI, SQLModel (SQLite; xohlasangiz Postgres), uv |
| `frontend/` | React, Vite, TypeScript, Tailwind, shadcn/ui (faqat oq-qora, light/dark) |
| `iot/` | PlatformIO, ESP32 (Arduino), WiFiManager, WebSocket |

## Mantiq (ESP32 da, serversiz ham ishlaydi)
- Zona namligi `low` dan past → nasos yoqiladi, `high` ga yetsa o'chadi (gisterezis). Zonalar navbat bilan sug'oriladi (`max_parallel`).
- Har nasos `max_run_s` dan uzoq ishlamaydi, o'chgandan keyin `cooldown_s` kutadi.
- Sath sensori yoqilgan bo'lsa: bak bo'shda zonalar to'xtaydi, to'lganda to'ldirish to'xtaydi, bo'shda avto to'ldiriladi (GPIO13 = bo'sh, GPIO14 = to'la, float switch).
- Qo'lda yoqilgan nasos server bilan aloqa uzilsa o'chadi; avto rejim aloqasiz davom etadi.
- Server config'ni yuboradi, qurilma uni flesh xotirada saqlaydi (oflayn qayta yoqilsa ham ishlaydi).

## Lokal ishga tushirish
```sh
make backend      # :8000   (SUG_ADMIN_PASSWORD bo'sh = parolsiz, faqat lokal)
make frontend     # :5173
make simulate     # qurilmasiz sinash uchun ESP32 simulyatori
make test         # backend + firmware mantiq testlari
```

## ESP32
```sh
cd iot && pio run -t upload
```
Birinchi yoqilganda (yoki WiFi topilmasa) qurilma **`Sugorish-Setup`** WiFi tarmog'ini ochadi (parol `sugorish123`).
Telefon/kompyuterdan ulaning → `192.168.4.1` → WiFi'ni tanlang, **server domeni** (`xxx.code.run`),
port (**443** = https/wss, lokal uchun `8000` = oddiy ws) va **qurilma tokenini** kiriting. LCD'da ham yo'riqnoma chiqadi.
- WiFi sozlamasini o'chirish: **BOOT** tugmasini 5 soniya bosib turing.
- Rele teskari ishlasa: barcha nasoslar o'chiq paytda **BOOT** ni 2–4 soniya bosib qo'yib yuboring (qutb almashadi, LCD'da ko'rinadi). Qisqa bosish hech narsa qilmaydi.
- Sug'orish mantig'i WiFi'siz ham ishlaydi; WiFi uzilsa o'zi qayta ulanadi, qotib qolsa watchdog qayta ishga tushiradi.
- Qurilma sinovlari: `pio run -e lcd_test|relay_test|sensor_test -t upload` (`iot/tools/`).

## Deploy (VPS + Docker, hozirgi: `pump.bakhromdev.uz`)
Server: Ubuntu, Docker, boshqa loyiha bilan umumiy nginx (80/443). Fayllar `deploy/` da:
- `deploy/Dockerfile` + `docker-compose.yml`: bitta konteyner (backend + tayyor frontend), SQLite `/data` volume'da, 256 MB limit.
  Konteyner mavjud nginx tarmog'iga (`yangiariq_aqua_prod_net`) ulanadi, portlar tashqariga ochilmaydi.
- `deploy/sugorish.conf`: nginx'ning `conf.d/` papkasiga qo'yiladi (WebSocket, Docker DNS orqali proksi: konteyner
  to'xtasa ham boshqa saytlar nginx'i ishlayveradi). Sertifikat: Let's Encrypt (`certbot renew` cron'i yangilaydi).
- Server `.env`: `SUG_ADMIN_PASSWORD`, `SUG_SESSION_SECRET`, `SUG_DEVICE_TOKEN`.

Yangilash (frontendni kompyuterda build qilib yuboramiz, serverda Node kerak emas):
```sh
cd frontend && npm run build && cd ..
tar -czf - backend/pyproject.toml backend/uv.lock backend/app frontend/dist | ssh root@SERVER 'cd /opt/sugorish && tar xzf -'
ssh root@SERVER 'cd /opt/sugorish && docker compose build && docker compose up -d'
```
SQLite zaxirasi: `docker cp sugorish-app:/data/sugorish.db ./backup.db`.

Boshqa platforma (masalan Northflank) uchun ildizdagi `Dockerfile` (frontendni o'zi build qiladi) ishlatiladi, `SUG_DATABASE_URL` ga Postgres bering.

Eslatmalar:
- Replika **1 ta**: real vaqt holati xotirada (`services/hub.py`).
- Qurilma TLS orqali ulanadi, lekin server sertifikatini **tekshirmaydi** (token bilan himoyalangan).
- O'lchovlar `SUG_RETENTION_DAYS` (30) kundan keyin o'chiriladi.
