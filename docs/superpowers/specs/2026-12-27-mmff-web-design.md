# MoveMunFunFresh Web App — Design

วันที่: 2026-12-27 · สถานะ: รออนุมัติ

## 1. เจตนา (ทำไม)

ตอนนี้ MoveMunFunFresh เป็น kiosk บน Windows เครื่องเดียว: Unity 6 (`unity_mmff/`) + Python AI (`python_handmade/`, `python_quizarena/`, `MyMediapipe/`) คุยกันผ่าน TCP/UDP และ PHP+MySQL (`mmff_php/`) บน `localhost` โดย Unity สั่งรัน Python เองด้วย `.vbs`

เราต้องการเปลี่ยนเป็น **เว็บแอป** ที่ครูเปิดได้จากทุกอุปกรณ์ (คอมครู / จอใหญ่ / แท็บเล็ต / โน้ตบุ๊กต่อโปรเจกเตอร์) ผ่านอินเทอร์เน็ต:

- ครูล็อกอิน → เลือกเด็ก (หรือหลายคนสำหรับ Quiz Arena) → เลือกมินิเกม → เล่นในเบราว์เซอร์โดยใช้กล้องของอุปกรณ์นั้น
- AI ตรวจจับ **ในเบราว์เซอร์ของเครื่องที่เล่น** (ไม่มีเซิร์ฟเวอร์ AI, ไม่มี Unity, ไม่มี Python, ไม่มี socket)
- เล่นจบ → ระบบบันทึกการเล่นและบวกคะแนนทักษะให้เด็กตามที่มินิเกมนั้นกำหนด (ค่าเริ่มต้นเท่ากันทั้ง 5 ด้าน)
- ขึ้น Hostinger ที่มีอยู่แล้ว → ได้ HTTPS ฟรี → กล้องติดบนแท็บเล็ต/มือถือทันที

## 2. เป้าหมาย

- **G1** ครูเข้าสู่ระบบด้วยรหัสครู (id + password) เหมือนระบบเดิม เก็บรหัสเป็น hash
- **G2** หน้ารวม: เลือกเด็ก, การ์ดมินิเกม 4 เกม (ชื่อ/คำอธิบายจาก DB), เข้าเล่น
- **G3** มินิเกม 4 เกมของเดิม เล่นในเบราว์เซอร์ด้วยกล้อง โดยเรียงลำดับสร้าง: **ยุง → กำแพง → เงาสัตว์ → Quiz Arena**
- **G4** คะแนนทักษะต่อเกมอยู่ในตาราง `games` (`part1..part5`) — ครูแก้ได้จากหน้า settings; จบรอบบันทึก `plays` และแดชบอร์ดรวมคะแนนต่อวัน
- **G5** แดชบอร์ดเด็ก: กราฟแท่ง 5 ทักษะ (Upper Body, Lower Body, Agility, Flexibility, Hand-Eye) เลือกวันที่ได้ + ข้อมูลเด็ก (ชื่อ, ชื่อเล่น, น้ำหนัก, ส่วนสูง, อายุ)
- **G6** นำเข้าข้อมูลเดิมจาก `movemunfunfresh.sql`: ครู 1 คน (รหัส `123456789` → hash ตอน import), เด็ก 19 คน, เกม 4 เกม
- **G7** รันบน Hostinger Web Hosting (Next.js web app + Hostinger MySQL) — deploy จาก GitHub
- **G8** หน้าจัดการเด็ก: เพิ่ม / แก้ไข / ลบ (เก็บถาวร) เด็ก + validation ฝั่ง server (ชื่อ-สกุล, ชื่อเล่น, น้ำหนัก, ส่วนสูง, อายุ)

## 3. ไม่ทำ (non-goals)

- ไม่พอร์ต Unity / Python / PHP เดิม / `.vbs` / `Process.Start` / TCP-UDP
- ไม่มีโหมด LAN/ออฟไลน์ใน v1 — มี deployment เดียวบน Hostinger
- ไม่มี leaderboard/อันดับ (`rank` เดิมตัดทิ้งใน v1)
- ไม่มีอัดวิดีโอ/อัปโหลดภาพขึ้นเซิร์ฟเวอร์ — ภาพจากกล้องไม่เคยออกจากเครื่อง
- ไม่มีมินิเกมใหม่นอกเหนือจาก 4 เกมเดิม
- ไม่มี multi-โรงเรียน/multi-tenant

## 4. ข้อที่ห้ามพลาด (anti-goals)

- ภาพกล้องหรือข้อมูลเด็กหลุดออกนอกเครื่อง ยกเว้นคะแนน/ชื่อที่ต้องเก็บ
- ใช้บนแท็บเล็ตไม่ไหว (FPS ต่ำกว่า ~10 หรือต้องติดตั้ง cert เอง)
- กลับไปใช้ SQL ต่อ string / รหัสผ่าน plaintext แบบ PHP เดิม

## 5. ข้อจำกัดและสิ่งที่ตัดสินแล้ว

**Hosting (ผู้ใช้เลือก)**: Hostinger Web Hosting ที่จ่ายไว้แล้ว
- Hostinger รองรับ Node.js web app (preset `Next.js`, standalone build) ทุกแผน web/cloud hosting, Node 18/20/22/24
- ฐานข้อมูล: **Hostinger MySQL** ผ่าน hPanel Database Connect (ตั้ง `DATABASE_URL` ให้) — ไม่มี SQLite บน shared hosting
- SSL อัตโนมัติ → `getUserMedia` ใช้ได้บนทุกอุปกรณ์

**Stack**
- Next.js (App Router) + TypeScript + Tailwind — UI, API/server actions, auth อยู่ใน repo เดียว
- Prisma + MySQL
- Session cookie (HttpOnly) + bcrypt
- Recharts สำหรับกราฟ 5 ทักษะ (แทน XCharts เดิม)
- `@mediapipe/tasks-vision` (WASM + WebGPU) — PoseLandmarker, HandLandmarker, ObjectDetector
- `onnxruntime-web` ใช้เฉพาะตัวจำแนกเงาสัตว์ในเกมเงาสัตว์: แปลง `.pt` เดิม 8 ตัว (`python_handmade/model/*.pt`) → ONNX int8, โหลดเฉพาะโมเดลของสัตว์ที่สุ่มได้
- โมเดลทุกตัว self-host ใน `public/models/` (ไม่พึ่ง CDN — เน็ตหลุดระหว่างคาบก็ยังเล่นได้หลังโหลดหน้าแล้ว)
- PWA manifest → ติดตั้ง fullscreen บนแท็บเล็ตได้

**AI ในเบราว์เซอร์**
- กำแพง: PoseLandmarker ใช้ชุด landmark เดิม 15 จุด (0,11–16,23–28,31,32) ขับตัวละคร
- ยุง: PoseLandmarker จุดข้อมือ (15, 16) เป็นตัวตบ (ให้เล่นด้วยกล้องเหมือนเดิม ใช้ได้ทั้งจอสัมผัสและโปรเจกเตอร์)
- เงาสัตว์: HandLandmarker → ครอปกรอบมือ → แปลงเป็นภาพเงา binary ด้วย threshold บน `<canvas>` (ไม่พอร์ต SelfieSegmentation) → ONNX classifier ของสัตว์ตัวนั้น
- Quiz Arena: MediaPipe ObjectDetector (COCO EfficientDet-Lite, class person) + tracker IoU/centroid เขียนเองใน TS — มอบ ID 1..N ตาม `max_people`, คืน ID เมื่อหายเกิน 2 วินาที, ตัดสินคำตอบจาก `x < ความกว้างเฟรม / 2` (ซ้าย=จริง, ขวา=เท็จ) — **ไม่ใช้ DeepSORT** (หนักเกินในเบราว์เซอร์)
- ภาพ/เสียง/HUD ทั้งหมดวาดบน `<canvas>` ในหน้าเดียวด้วย `requestVideoFrameCallback`/rAF — ไม่มี stream ภาพออกนอกเครื่อง

**ตรรกะคะแนน**
- `games` มี `part1..part5` = คะแนนทักษะที่ได้เมื่อเล่นเกมนั้นจบ 1 ครั้ง (ค่าเริ่มต้น 20/20/20/20/20 ทุกเกม แก้ได้)
- จบรอบ → server บันทึก `plays` 1 แถวต่อเด็ก 1 คน `{child_id, game_id, play_date (Asia/Bangkok), score, time_spent, created_at}`
- แดชบอร์ดต่อวันที่เลือก = ผลรวม `games.partN` ของทุก `plays` ของเด็กคนนั้นในวันนั้น (พฤติกรรมเดียวกับ `GetDataPlay.php` เดิม แต่ไม่ double-count ตอนเปิดดูกราฟ)
- ไม่มีตารางสรุปคะแนนแยก — คำนวณจาก `plays` สด ๆ

## 6. โครงสร้างข้อมูล (Prisma/MySQL)

- `users` (ครู): `user_id` PK, `teacher_code` (id เดิมที่ใช้ login, unique), `username`, `classroom`, `password_hash`, `created_at`
- `children`: `child_id` PK, `child_name`, `child_nickname`, `child_weight`, `child_height`, `child_age`, `user_id` FK, `deleted_at` NULL (ลบ = soft delete เพื่อเก็บ `plays` เดิมไว้), `created_at`
- `games`: `game_id` PK, `slug` (`hand_made`, `wall`, `quiz_arena`, `mosquito`), `game_name` (ไทย), `game_description`, `part1..part5` TINYINT, `active`
- `plays`: `play_id` PK, `child_id` FK, `game_id` FK, `play_date` DATE, `score` INT, `time_spent` INT (วินาที), `created_at`
- `quiz_questions` (เฉพาะ Quiz Arena): `id`, `text`, `answer` BOOL — seed 4 ข้อเดิมจาก `CountdownTime.cs` ("5 + 1 = 4 ?" ผิด, "กล้วยที่สุกมีสีน้ำเงิน ?" ผิด, "สุนัขภาษาอังกฤษคือ Dog ?" ถูก, "รุ้งกินน้ำมี 7 สี ?" ถูก)

## 7. หน้าและเส้นทาง

- `/login` — ครู login (teacher_code + password), `/register` — สมัครครูใหม่ (เหมือนเดิม, hash รหัส)
- `/` — หน้ารวม: การ์ดเด็กทั้งหมดของครู (ชื่อเล่น + รูป/สี), การ์ดเกม 4 เกม + คำอธิบาย, ปุ่มเริ่ม
  - เกมเดี่ยว: เลือกเด็ก 1 คน → เริ่ม; Quiz Arena: เลือกเด็ก 2–3 คน → เริ่ม
- `/play/[slug]` — เกมเต็มจอ: ขอสิทธิ์กล้อง → นับถอยหลัง 3-2-1 → เล่นตามกติกาเดิมของแต่ละเกม → สรุปผล + บันทึกคะแนน (server action/route handler ตรวจ session)
  - ยุง: ยุงสุ่มเกิดเป็นระยะ, ตบด้วยมือ(ข้อมือ landmark)ให้ตรง, นับคะแนน
  - กำแพง: ตัวละครขยับตามตัวจริง, เก็บแต้ม +10, โดนดาเมจ 3 ครั้งจบ, ตัวขวาง/แต้มเกิดเป็นระยะตามกติกาเดิม
  - เงาสัตว์: สุ่ม 1 ใน 8 สัตว์ (ไม่ซ้ำตัวเดิมติดกัน), โชว์ภาพสัตว์ (`python_handmade/img_unity/*.png`), เด็กทำเงามือ, โมเดลของสัตว์ตัวนั้นทายเงา → สำเร็จ/คะแนน
  - Quiz Arena: ถามคำถามจริง/เท็จ, เด็กเดินซ้าย/ขวาในกล้อง, 60 วินาที, ตอบถูก += คะแนนเด็กคนนั้น, จบแล้วบันทึกทุกคนที่เล่น
- `/children` — หน้าจัดการเด็ก: ตาราง/การ์ดเด็ก (เฉพาะที่ยังไม่ถูกลบ) + ฟอร์มเพิ่ม/แก้ไข + ปุ่มลบ (ยืนยันก่อน)
  - validation ฝั่ง server (zod) และแสดง error ภาษาไทย: `child_name` 1–50 ตัวอักษร, `child_nickname` 1–10, `child_weight` 1–100 กก. (ทศนิยมได้), `child_height` 30–200 ซม., `child_age` 1–99 ปี (จำนวนเต็ม) — ครบทุกช่อง
- `/children/[id]` — ข้อมูลเด็ก + กราฟ 5 ทักษะ (DatePicker) + ประวัติการเล่นวันนั้น + ปุ่มแก้ไข
- `/settings/games` — ครูแก้ `part1..part5` และชื่อ/คำอธิบายเกม

ทุกหน้า (ยกเว้น login/register) ต้องมี session ครู; API ตรวจ session ทุกครั้ง (ไม่มี endpoint ที่เชื่อ `user_id`/`child_id` จาก client ลอย ๆ)

## 8. Deploy

- โค้ดเว็บอยู่ใน **repo นี้ (`mmff-web`) แยกจาก repo Unity เดิม** (MoveMunFunFresh 376 MB) — ไม่ให้ Hostinger clone repo เก่าทุก deploy
- hPanel: Add Website → Web App → connect GitHub → preset `Next.js`, Node 20/22, build command `prisma migrate deploy && next build` (`postinstall: prisma generate`)
- hPanel: Connect database → Hostinger MySQL → ได้ `DATABASE_URL`
- env ใน hPanel: `DATABASE_URL`, `SESSION_SECRET`
- ฟอนต์/ภาพ/เสียง/โมเดล อยู่ใน `public/` ทั้งหมด; `onnxruntime-web` ถ้าใช้ wasm แบบ many-thread ต้องมี COOP/COEP headers (ตั้งผ่าน `next.config` headers) ไม่งั้น fallback single-thread
- นำเข้าข้อมูลเดิมด้วย script seed ครั้งเดียว (`prisma/seed.ts` หรือ route ชั่วคราว) — รันบนเครื่อง dev ต่อ MySQL ของ Hostinger หรือรันตอน build

## 9. เหลือให้ผู้สร้างตัดสินใจเอง

- โครงสร้าง component, ชื่อไฟล์, การวาดกราฟิกเกมบน canvas ให้ใกล้เคียงของเดิม
- วิธีแปลง `.pt` → ONNX int8 (ultralytics export) และ lazy-load
- จำนวน/คาบการเกิดของยุง/กำแพง/เวลารอบ ให้ถอดจากซีน/สคริปต์เดิมเป็นหลัก
- PWA manifest/ไอคอน, การจัด responsive (แท็บเล็ตแนวตั้ง/landscape, จอใหญ่)
- รายละเอียด routes/error states นอกเหนือจาก validation ของฟอร์มเด็กที่ระบุไว้ใน §7

## 10. สิ่งที่ยังไม่ได้วัด (ความเสี่ยง)

- FPS จริงของ PoseLandmarker/ObjectDetector บนแท็บเล็ตโรงเรียนที่ยังไม่ทราบรุ่น — ต้องวัดก่อนปิดงาน ถ้าต่ำกว่า 10 FPS ต้องลด resolution/โมเดล (lite)
- แผน Hostinger ที่มีอยู่ (Web Single/Premium/Business) จำนวน website ที่ใช้ได้ — 1 web app = 1 website
