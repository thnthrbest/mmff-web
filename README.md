# MoveMunFunFresh Web (mmff-web)

เว็บแอปแทน MoveMunFunFresh kiosk เดิม (Unity + Python + PHP) — ครูเลือกเด็กแล้วให้เด็กเล่นมินิเกมผ่านกล้องเว็บเบราว์เซอร์ โดย AI ตรวจจับในเครื่องที่เล่น

- Design spec: `docs/superpowers/specs/2026-12-27-mmff-web-design.md`
- Implementation plan: `docs/superpowers/plans/`
- Repo เดิม (Unity/Python/PHP): `MoveMunFunFresh`

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Prisma 7 + MySQL
- MediaPipe Tasks Vision + onnxruntime-web (อยู่ในแผนถัดไป)

## รัน local

ต้องมี Docker และ Node 20/22

```bash
npm install
docker compose up -d                  # MySQL 8 ที่ localhost:3306 (user/password: mmff/mmff — ใช้เฉพาะ docker)
cp .env.example .env
cp .env.test.example .env.test
npx prisma migrate dev
npm run db:seed
npm run dev
npm test
```

- `npm run db:seed` เป็น idempotent — รันซ้ำได้ ข้อมูลไม่เพิ่มและไม่ทับค่าที่ครูแก้ในแอป
- seed อ่าน `prisma/seed-data.local.json` (ข้อมูลจริง, ถูก gitignore) ถ้าไม่มีจะใช้ `prisma/seed-data.example.json` (ข้อมูลปลอม)
- `npm test` ใช้ฐานข้อมูล `mmff_test` ตาม `.env.test`

## Deploy Hostinger

1. Push repo ขึ้น GitHub (private repository)
2. hPanel → Add Website → Web App → connect GitHub → เลือก repo
3. Preset: Next.js, Node 22
4. Connect database → Hostinger MySQL (ระบบจะตั้ง `DATABASE_URL` ให้)
5. เพิ่ม environment variable `SESSION_SECRET` ยาวอย่างน้อย 32 ตัวอักษร
6. Build command ใช้ `npm run build` ใน `package.json` (`prisma migrate deploy && next build`) — `prisma` CLI อยู่ใน `dependencies` แล้ว จึงใช้ได้ตอน build
7. Seed ข้อมูลครั้งเดียวจากเครื่อง local โดยชี้ `DATABASE_URL` ไปที่ MySQL ของ Hostinger:

   ```bash
   DATABASE_URL="mysql://user:password@host:3306/dbname" npm run db:seed
   ```

   ต้องเปิด Remote MySQL ใน hPanel ก่อน (หรือ import ข้อมูลผ่าน phpMyAdmin)
8. ห้าม commit `prisma/seed-data.local.json` (ถูก gitignore ไว้แล้ว) — ข้อมูลเด็กจริงต้องไม่เข้า repo
