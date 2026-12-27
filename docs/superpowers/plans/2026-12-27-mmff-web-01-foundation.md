# mmff-web Foundation Implementation Plan (แผน 1/3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เว็บแอป Next.js ที่ทำงานได้จริง — ครูสมัคร/ล็อกอิน, จัดการเด็ก (เพิ่ม/แก้/ลบ + validation), ตั้งค่าคะแนนทักษะต่อเกม, หน้าแดชบอร์ดเด็ก (กราฟ 5 ทักษะตามวันที่), schema MySQL + seed ข้อมูลเดิม และ build พร้อมขึ้น Hostinger — ยังไม่มีมินิเกม (อยู่แผน 2–3)

**Architecture:** Next.js App Router + server actions บาง ๆ เรียกฟังก์ชันโดเมนใน `src/lib/*` (รับ Prisma client เดียว) ทดสอบได้ด้วย Vitest; session = JWT (jose HS256) ใน HttpOnly cookie; ฐานข้อมูล MySQL ผ่าน Prisma (Docker local, Hostinger MySQL prod)

**Tech Stack:** Next.js (App Router, TypeScript strict) + Tailwind, Prisma + MySQL 8, zod, jose, bcryptjs, Recharts, Vitest, tsx, dotenv-cli

**Spec:** `docs/superpowers/specs/2026-12-27-mmff-web-design.md`

## Global Constraints

- Node 20/22 (Hostinger รองรับ 18/20/22/24), npm; TypeScript strict ห้ามใช้ `any` หลบ type
- UI ภาษาไทยทั้งหมด; label ทักษะเรียงตามเดิม: `["Upper Body","Lower Body","Agility","Flexibility","Hand-Eye"]`
- Validation จาก spec §7: `child_name` 1–50, `child_nickname` 1–10, `child_weight` 1–100 (ทศนิยมได้), `child_height` 30–200, `child_age` int 1–99; `password` 6–72; `part1..5` int 0–100
- ห้าม commit ข้อมูลเด็กจริง/รหัสจริง — seed อ่าน `prisma/seed-data.local.json` (gitignored) เท่านั้น; ไฟล์ `*.example.json` เป็นข้อมูลปลอม
- ทุก action/หน้า (ยกเว้น /login /register) ต้องมี session ครู และดึง `user_id` จาก session เท่านั้น — ไม่รับ `user_id` จาก client
- `play_date` เป็น DATE ตามเขตเวลา Asia/Bangkok
- `build` = `prisma migrate deploy && next build`; `postinstall` = `prisma generate`

## Review Focus

1. **เวลา/เขตเวลา** — `todayBangkok()` ต้องคืน YYYY-MM-DD ตามเวลาไทย: `2026-12-27T16:30:00Z` → `2026-12-27`, `2026-12-27T17:30:00Z` → `2026-12-28`
2. **soft delete** — เด็กที่ลบแล้วต้องไม่โผล่ใน `listChildren`, `getChild` ต้องคืน null, แก้/ลบซ้ำต้องไม่สำเร็จ
3. **auth** — ล็อกอินผิด/ไม่มีรหัสครูต้องไม่ตั้ง cookie; token ปลอม/หมดอายุ/secret ผิด → `verifySessionToken` คืน null
4. **ownership** — ครูดึง/แก้/ลบเด็กของครูคนอื่นไม่ได้แม้รู้ `child_id`
5. **ขอบ validation** — `child_age` 0 หรือ 100, `child_weight` 100.1, nickname 11 ตัว, ชื่อเป็นช่องว่าง/มีช่องว่างนำหน้า → ปฏิเสธหรือ trim ให้ถูก

---

### Task 1: Scaffold Next.js + tooling + MySQL local

**Files:**
- Create: `package.json` (create-next-app), `vitest.config.ts`, `docker-compose.yml`, `docker/mysql-init.sql`, `.env.example`, `.env.test.example`, `.env`, `.env.test`, `tests/smoke.test.ts`
- Modify: `.gitignore`, `package.json` scripts

**Interfaces:**
- Produces: `npm test` (Vitest ชี้ `DATABASE_URL` จาก `.env.test`), `npm run dev`, MySQL local ที่ `localhost:3306` ฐานข้อมูล `mmff` และ `mmff_test` (user `mmff` / pass `mmff`)

- [ ] **Step 1: Scaffold**

```bash
cd C:/Users/comsc/best_project/mmff-web
rm README.md .gitignore
npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes
git checkout -- README.md .gitignore
npm i @prisma/client zod jose bcryptjs recharts
npm i -D prisma vitest tsx dotenv-cli
```

- [ ] **Step 2: Docker MySQL + env**

`docker-compose.yml`:
```yaml
services:
  db:
    image: mysql:8
    environment:
      MYSQL_ROOT_PASSWORD: mmffroot
      MYSQL_DATABASE: mmff
      MYSQL_USER: mmff
      MYSQL_PASSWORD: mmff
    ports: ["3306:3306"]
    volumes:
      - mmff-db:/var/lib/mysql
      - ./docker/mysql-init.sql:/docker-entrypoint-initdb.d/init.sql:ro
volumes:
  mmff-db: {}
```
`docker/mysql-init.sql`:
```sql
CREATE DATABASE IF NOT EXISTS mmff_test;
GRANT ALL PRIVILEGES ON mmff_test.* TO 'mmff'@'%';
FLUSH PRIVILEGES;
```
`.env.example`:
```
DATABASE_URL="mysql://mmff:mmff@localhost:3306/mmff"
SESSION_SECRET="change-me-at-least-32-characters-long-0000"
```
`.env.test.example`: `DATABASE_URL="mysql://mmff:mmff@localhost:3306/mmff_test"`
คัดลอกเป็น `.env` / `.env.test`; เพิ่ม `.env.test` ใน `.gitignore`

- [ ] **Step 3: Vitest config + scripts**

`vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
```
`package.json` scripts เพิ่ม: `"test": "dotenv -e .env.test -- vitest run"`, `"db:seed": "tsx prisma/seed.ts"`
`tests/smoke.test.ts`:
```ts
import { it, expect } from "vitest";
it("smoke", () => { expect(1 + 1).toBe(2); });
```

- [ ] **Step 4: Verify**

Run: `docker compose up -d` แล้ว `npm run test` → PASS; `npm run build` → ผ่าน
- [ ] **Step 5: Commit** (`git add -A && git commit -m "chore: scaffold next.js app with vitest and local mysql"`)

---

### Task 2: Prisma schema + migration

**Files:**
- Create: `prisma/schema.prisma`, `src/lib/prisma.ts`
- Modify: `package.json` (`postinstall`)

**Interfaces:**
- Produces: Prisma models `User`, `Child`, `Game`, `Play`, `QuizQuestion` (ฟิลด์ตามด้านล่าง), `prisma` singleton จาก `@/lib/prisma`

- [ ] **Step 1: เขียน schema**

```prisma
generator client { provider = "prisma-client-js" }
datasource db { provider = "mysql"; url = env("DATABASE_URL") }

model User {
  user_id       Int      @id @default(autoincrement())
  teacher_code  String   @unique @db.VarChar(20)
  username      String   @db.VarChar(50)
  classroom     String   @db.VarChar(10)
  password_hash String   @db.VarChar(100)
  created_at    DateTime @default(now())
  children      Child[]
}

model Child {
  child_id       Int       @id @default(autoincrement())
  child_name     String    @db.VarChar(50)
  child_nickname String    @db.VarChar(10)
  child_weight   Float
  child_height   Float
  child_age      Int
  user_id        Int
  user           User      @relation(fields: [user_id], references: [user_id])
  deleted_at     DateTime?
  created_at     DateTime  @default(now())
  plays          Play[]
  @@index([user_id])
}

model Game {
  game_id          Int    @id @default(autoincrement())
  slug             String @unique @db.VarChar(20)
  game_name        String @db.VarChar(50)
  game_description String @db.Text
  part1            Int
  part2            Int
  part3            Int
  part4            Int
  part5            Int
  active           Boolean @default(true)
  plays            Play[]
}

model Play {
  play_id    Int      @id @default(autoincrement())
  child_id   Int
  game_id    Int
  play_date  DateTime @db.Date
  score      Int      @default(0)
  time_spent Int      @default(0)
  created_at DateTime @default(now())
  child      Child    @relation(fields: [child_id], references: [child_id])
  game       Game     @relation(fields: [game_id], references: [game_id])
  @@index([child_id, play_date])
}

model QuizQuestion {
  id     Int     @id @default(autoincrement())
  text   String  @db.VarChar(200)
  answer Boolean
}
```

- [ ] **Step 2: Migrate ทั้ง dev และ test DB**

Run: `npx prisma migrate dev --name init` แล้ว `dotenv -e .env.test -- npx prisma migrate deploy`
Expected: สร้าง `prisma/migrations/*_init/` และตารางครบ 5 ตาราง

- [ ] **Step 3: prisma singleton + postinstall**

`src/lib/prisma.ts`:
```ts
import { PrismaClient } from "@prisma/client";
const g = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = g.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.prisma = prisma;
```
`package.json`: `"postinstall": "prisma generate"`

- [ ] **Step 4: Commit** (`feat: add prisma schema and initial migration`)

---

### Task 3: Pure helpers — validation, dates, skills

**Files:**
- Create: `src/lib/validation.ts`, `src/lib/date.ts`, `src/lib/skills.ts`
- Test: `tests/validation.test.ts`, `tests/date.test.ts`, `tests/skills.test.ts`

**Interfaces:**
- Produces:
  - `childSchema` (zod, fields `child_name, child_nickname, child_weight, child_height, child_age`), type `ChildInput`
  - `registerSchema` (`teacher_code, username, classroom, password`), type `RegisterInput`
  - `gameSchema` (`game_name, game_description, part1..part5`), type `GameInput`
  - `todayBangkok(now?: Date): string`, `isValidDateParam(s: string): boolean`, `toDateOnly(ymd: string): Date`
  - `SKILL_LABELS`, `sumSkills(games: {part1:number;part2:number;part3:number;part4:number;part5:number}[]): [number,number,number,number,number]`

- [ ] **Step 1: เขียนเทสต์ที่ยังไม่ผ่าน**

`tests/validation.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { childSchema, registerSchema, gameSchema } from "@/lib/validation";

const child = { child_name: "ด.ช. ทดสอบ ใจดี", child_nickname: "ทดสอบ", child_weight: 18.5, child_height: 110, child_age: 6 };
describe("childSchema", () => {
  it("accepts valid child", () => expect(childSchema.safeParse(child).success).toBe(true));
  it("trims name; blank name rejected", () => {
    const ok = childSchema.safeParse({ ...child, child_name: "  สมชาย  " });
    expect(ok.success && ok.data.child_name).toBe("สมชาย");
    expect(childSchema.safeParse({ ...child, child_name: "   " }).success).toBe(false);
  });
  it("nickname max 10", () => expect(childSchema.safeParse({ ...child, child_nickname: "12345678901" }).success).toBe(false));
  it("weight 1..100, height 30..200", () => {
    expect(childSchema.safeParse({ ...child, child_weight: 0.5 }).success).toBe(false);
    expect(childSchema.safeParse({ ...child, child_weight: 100.1 }).success).toBe(false);
    expect(childSchema.safeParse({ ...child, child_height: 29 }).success).toBe(false);
    expect(childSchema.safeParse({ ...child, child_height: 201 }).success).toBe(false);
  });
  it("age integer 1..99", () => {
    expect(childSchema.safeParse({ ...child, child_age: 0 }).success).toBe(false);
    expect(childSchema.safeParse({ ...child, child_age: 100 }).success).toBe(false);
    expect(childSchema.safeParse({ ...child, child_age: 6.5 }).success).toBe(false);
  });
  it("coerces form-data strings", () => expect(childSchema.safeParse({ ...child, child_age: "6", child_weight: "18.5" }).success).toBe(true));
});
describe("registerSchema", () => {
  const reg = { teacher_code: "1", username: "ครูยุ้ย", classroom: "3/2", password: "123456789" };
  it("accepts valid", () => expect(registerSchema.safeParse(reg).success).toBe(true));
  it("password 6..72", () => {
    expect(registerSchema.safeParse({ ...reg, password: "12345" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...reg, password: "x".repeat(73) }).success).toBe(false);
  });
});
describe("gameSchema", () => {
  const game = { game_name: "ยุง", game_description: "ตบยุง", part1: 20, part2: 20, part3: 20, part4: 20, part5: 20 };
  it("accepts 0..100 ints", () => expect(gameSchema.safeParse(game).success).toBe(true));
  it("rejects -1 and 101", () => {
    expect(gameSchema.safeParse({ ...game, part1: -1 }).success).toBe(false);
    expect(gameSchema.safeParse({ ...game, part5: 101 }).success).toBe(false);
  });
});
```
`tests/date.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { todayBangkok, isValidDateParam, toDateOnly } from "@/lib/date";
describe("date", () => {
  it("todayBangkok is Asia/Bangkok", () => {
    expect(todayBangkok(new Date("2026-12-27T16:30:00Z"))).toBe("2026-12-27");
    expect(todayBangkok(new Date("2026-12-27T17:30:00Z"))).toBe("2026-12-28");
  });
  it("isValidDateParam", () => {
    expect(isValidDateParam("2026-12-27")).toBe(true);
    expect(isValidDateParam("2026-13-01")).toBe(false);
    expect(isValidDateParam("27-12-2026")).toBe(false);
  });
  it("toDateOnly", () => expect(toDateOnly("2026-12-27").toISOString()).toBe("2026-12-27T00:00:00.000Z"));
});
```
`tests/skills.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { SKILL_LABELS, sumSkills } from "@/lib/skills";
describe("skills", () => {
  it("labels in original order", () => expect([...SKILL_LABELS]).toEqual(["Upper Body", "Lower Body", "Agility", "Flexibility", "Hand-Eye"]));
  it("sums parts", () => {
    const g = { part1: 20, part2: 20, part3: 20, part4: 20, part5: 20 };
    const h = { part1: 10, part2: 5, part3: 1, part4: 0, part5: 2 };
    expect(sumSkills([g, h])).toEqual([30, 25, 21, 20, 22]);
  });
  it("empty -> zeros", () => expect(sumSkills([])).toEqual([0, 0, 0, 0, 0]));
});
```

- [ ] **Step 2: Run** `npm run test` → FAIL (module not found)

- [ ] **Step 3: Implement**

- `validation.ts`: zod objects ตาม field/ขอบข้างบน ใช้ `z.coerce.number()` กับตัวเลข, `z.string().trim()` กับข้อความ, ใส่ error message ไทย: `"กรุณากรอกชื่อ-สกุล"`, `"ชื่อ-สกุลไม่เกิน 50 ตัวอักษร"`, `"กรุณากรอกชื่อเล่น"`, `"ชื่อเล่นไม่เกิน 10 ตัวอักษร"`, `"น้ำหนักต้องอยู่ระหว่าง 1–100 กก."`, `"ส่วนสูงต้องอยู่ระหว่าง 30–200 ซม."`, `"อายุต้องเป็นจำนวนเต็ม 1–99 ปี"`, `"รหัสผ่าน 6–72 ตัวอักษร"`
- `date.ts`: `todayBangkok` ใช้ `Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(now)`; `isValidDateParam` เช็ค `/^\d{4}-\d{2}-\d{2}$/` และ `toDateOnly(s).toISOString().startsWith(s)`; `toDateOnly` = `new Date(ymd + "T00:00:00.000Z")`
- `skills.ts`: `SKILL_LABELS` เป็น `as const`; `sumSkills` reduce 5 ช่อง คืน tuple

- [ ] **Step 4: Run** `npm run test` → PASS (ทุกไฟล์)
- [ ] **Step 5: Commit** (`feat: add validation, date and skill helpers`)

---

### Task 4: Auth primitives — password hash + session token

**Files:**
- Create: `src/lib/passwords.ts`, `src/lib/token.ts`
- Test: `tests/auth.test.ts`

**Interfaces:**
- Produces:
  - `hashPassword(pw: string): Promise<string>`, `verifyPassword(pw: string, hash: string): Promise<boolean>` (bcryptjs, rounds 10)
  - `createSessionToken(userId: number, secret?: string, ttlSeconds?: number): Promise<string>` (default secret = `process.env.SESSION_SECRET`, default ttl = 7 วัน, jose HS256 payload `{ uid }`)
  - `verifySessionToken(token: string, secret?: string): Promise<{ userId: number } | null>`

- [ ] **Step 1: เขียนเทสต์**

`tests/auth.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/passwords";
import { createSessionToken, verifySessionToken } from "@/lib/token";

const SECRET = "test-secret-test-secret-test-secret-1234";
describe("passwords", () => {
  it("hash then verify", async () => {
    const h = await hashPassword("123456789");
    expect(h).not.toBe("123456789");
    expect(await verifyPassword("123456789", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
  });
});
describe("session token", () => {
  it("round-trip", async () => {
    const t = await createSessionToken(7, SECRET);
    expect(await verifySessionToken(t, SECRET)).toEqual({ userId: 7 });
  });
  it("wrong secret -> null", async () => {
    const t = await createSessionToken(7, SECRET);
    expect(await verifySessionToken(t, "another-secret-another-secret-1234567")).toBeNull();
  });
  it("expired -> null", async () => {
    const t = await createSessionToken(7, SECRET, -10);
    expect(await verifySessionToken(t, SECRET)).toBeNull();
  });
});
```

- [ ] **Step 2: Run** `npm run test` → FAIL
- [ ] **Step 3: Implement** ตาม signature; `verifySessionToken` ต้อง parse JWT ตรวจ signature+exp แล้วคืน `{ userId: Number(payload.uid) }` เท่านั้น; จับ error ทั้งหมดคืน `null`
- [ ] **Step 4: Run** `npm run test` → PASS
- [ ] **Step 5: Commit** (`feat: add password hashing and session tokens`)

---

### Task 5: Data layer — users + children (DB integration)

**Files:**
- Create: `src/lib/users.ts`, `src/lib/children.ts`, `tests/helpers/db.ts`
- Test: `tests/users.test.ts`, `tests/children.test.ts`

**Interfaces:**
- Produces:
  - `registerTeacher(input: RegisterInput): Promise<{ ok: true; user_id: number } | { ok: false; error: "DUPLICATE_CODE" }>`
  - `authenticateTeacher(teacherCode: string, password: string): Promise<{ user_id: number; username: string } | null>`
  - `listChildren(userId: number): Promise<Child[]>` (เฉพาะไม่ลบ เรียง child_id)
  - `getChild(userId: number, childId: number): Promise<Child | null>` (ไม่ลบเท่านั้น)
  - `createChild(userId: number, input: ChildInput): Promise<Child>`
  - `updateChild(userId: number, childId: number, input: ChildInput): Promise<Child | null>`
  - `deleteChild(userId: number, childId: number): Promise<boolean>` (soft delete, false ถ้าไม่พบ/เป็นของคนอื่น/ลบแล้ว)

- [ ] **Step 1: helper + เทสต์**

`tests/helpers/db.ts`:
```ts
import { prisma } from "@/lib/prisma";
export async function resetDb() {
  if (!process.env.DATABASE_URL?.includes("_test")) throw new Error("tests must use *_test database");
  await prisma.play.deleteMany();
  await prisma.quizQuestion.deleteMany();
  await prisma.child.deleteMany();
  await prisma.game.deleteMany();
  await prisma.user.deleteMany();
}
```
`tests/users.test.ts`:
```ts
import { beforeEach, describe, it, expect } from "vitest";
import { resetDb } from "./helpers/db";
import { registerTeacher, authenticateTeacher } from "@/lib/users";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/passwords";

beforeEach(resetDb);
const reg = { teacher_code: "1", username: "ครูยุ้ย", classroom: "3/2", password: "123456789" };

describe("users", () => {
  it("registers with hashed password", async () => {
    const r = await registerTeacher(reg);
    expect(r.ok).toBe(true);
    const u = await prisma.user.findUniqueOrThrow({ where: { teacher_code: "1" } });
    expect(u.password_hash).not.toBe("123456789");
    expect(await verifyPassword("123456789", u.password_hash)).toBe(true);
  });
  it("rejects duplicate teacher_code", async () => {
    await registerTeacher(reg);
    expect(await registerTeacher(reg)).toEqual({ ok: false, error: "DUPLICATE_CODE" });
  });
  it("authenticate right/wrong/unknown", async () => {
    await registerTeacher(reg);
    expect((await authenticateTeacher("1", "123456789"))?.username).toBe("ครูยุ้ย");
    expect(await authenticateTeacher("1", "wrong")).toBeNull();
    expect(await authenticateTeacher("999", "123456789")).toBeNull();
  });
});
```
`tests/children.test.ts`:
```ts
import { beforeEach, describe, it, expect } from "vitest";
import { resetDb } from "./helpers/db";
import { prisma } from "@/lib/prisma";
import { createChild, listChildren, getChild, updateChild, deleteChild } from "@/lib/children";

const input = { child_name: "สมชาย ทดสอบ", child_nickname: "ชาย", child_weight: 18, child_height: 110, child_age: 6 };
let u1: number, u2: number;
beforeEach(async () => {
  await resetDb();
  u1 = (await prisma.user.create({ data: { teacher_code: "1", username: "a", classroom: "3/2", password_hash: "x" } })).user_id;
  u2 = (await prisma.user.create({ data: { teacher_code: "2", username: "b", classroom: "3/2", password_hash: "x" } })).user_id;
});

describe("children", () => {
  it("create + list", async () => {
    const c = await createChild(u1, input);
    expect(await listChildren(u1)).toHaveLength(1);
    expect(await listChildren(u2)).toHaveLength(0);
    expect(c.child_nickname).toBe("ชาย");
  });
  it("other teacher cannot read or update", async () => {
    const c = await createChild(u1, input);
    expect(await getChild(u2, c.child_id)).toBeNull();
    expect(await updateChild(u2, c.child_id, { ...input, child_nickname: "แก้" })).toBeNull();
    expect((await getChild(u1, c.child_id))?.child_nickname).toBe("ชาย");
  });
  it("soft delete hides child and blocks further edit", async () => {
    const c = await createChild(u1, input);
    expect(await deleteChild(u1, c.child_id)).toBe(true);
    expect(await listChildren(u1)).toHaveLength(0);
    expect(await getChild(u1, c.child_id)).toBeNull();
    expect(await updateChild(u1, c.child_id, input)).toBeNull();
    expect(await deleteChild(u1, c.child_id)).toBe(false);
    expect((await prisma.child.findUniqueOrThrow({ where: { child_id: c.child_id } })).deleted_at).not.toBeNull();
  });
});
```

- [ ] **Step 2: Run** `npm run test` → FAIL
- [ ] **Step 3: Implement** `users.ts` (ใช้ `hashPassword`, `verifyPassword`, Prisma unique error `P2002` → DUPLICATE_CODE) และ `children.ts` (ทุก query ใส่ `user_id` + `deleted_at: null`; `deleteChild` = `updateMany` where child_id+user_id+deleted_at null set `deleted_at: new Date()` เช็ค `count === 1`)
- [ ] **Step 4: Run** `npm run test` → PASS
- [ ] **Step 5: Commit** (`feat: add users and children data layer`)

---

### Task 6: Data layer — games + plays aggregation

**Files:**
- Create: `src/lib/games.ts`, `src/lib/plays.ts`
- Test: `tests/games.test.ts`, `tests/plays.test.ts`

**Interfaces:**
- Produces:
  - `listGames(): Promise<Game[]>` (active เท่านั้น เรียง game_id)
  - `getGameBySlug(slug: string): Promise<Game | null>`
  - `updateGame(gameId: number, input: GameInput): Promise<Game | null>`
  - `getSkillSumsForDate(childId: number, ymd: string): Promise<[number, number, number, number, number]>` (ผลรวม part จาก plays ของวันนั้น)

- [ ] **Step 1: เขียนเทสต์**
```ts
// tests/games.test.ts
import { beforeEach, describe, it, expect } from "vitest";
import { resetDb } from "./helpers/db";
import { prisma } from "@/lib/prisma";
import { listGames, getGameBySlug, updateGame } from "@/lib/games";

beforeEach(async () => {
  await resetDb();
  await prisma.game.create({ data: { slug: "mosquito", game_name: "ยุง", game_description: "ตบยุง", part1: 20, part2: 20, part3: 20, part4: 20, part5: 20 } });
  await prisma.game.create({ data: { slug: "old", game_name: "เก่า", game_description: "ปิด", part1: 5, part2: 5, part3: 5, part4: 5, part5: 5, active: false } });
});
describe("games", () => {
  it("lists active only", async () => {
    const g = await listGames();
    expect(g.map((x) => x.slug)).toEqual(["mosquito"]);
  });
  it("getGameBySlug", async () => expect((await getGameBySlug("mosquito"))?.game_name).toBe("ยุง"));
  it("updateGame", async () => {
    const g = await getGameBySlug("mosquito");
    const up = await updateGame(g!.game_id, { game_name: "ยุงใหม่", game_description: "ตบยุงให้ไว", part1: 10, part2: 20, part3: 30, part4: 40, part5: 50 });
    expect(up?.part3).toBe(30);
    expect(await updateGame(99999, { game_name: "x", game_description: "x", part1: 0, part2: 0, part3: 0, part4: 0, part5: 0 })).toBeNull();
  });
});
```
```ts
// tests/plays.test.ts
import { beforeEach, describe, it, expect } from "vitest";
import { resetDb } from "./helpers/db";
import { prisma } from "@/lib/prisma";
import { getSkillSumsForDate } from "@/lib/plays";
import { toDateOnly } from "@/lib/date";

let childId: number, gameA: number;
beforeEach(async () => {
  await resetDb();
  const u = await prisma.user.create({ data: { teacher_code: "1", username: "a", classroom: "3/2", password_hash: "x" } });
  childId = (await prisma.child.create({ data: { child_name: "ก", child_nickname: "ก", child_weight: 15, child_height: 105, child_age: 6, user_id: u.user_id } })).child_id;
  gameA = (await prisma.game.create({ data: { slug: "a", game_name: "A", game_description: "A", part1: 20, part2: 10, part3: 5, part4: 1, part5: 2 } })).game_id;
});
describe("getSkillSumsForDate", () => {
  it("sums only that Bangkok date", async () => {
    await prisma.play.createMany({ data: [
      { child_id: childId, game_id: gameA, play_date: toDateOnly("2026-12-27"), score: 10, time_spent: 60 },
      { child_id: childId, game_id: gameA, play_date: toDateOnly("2026-12-27"), score: 20, time_spent: 70 },
      { child_id: childId, game_id: gameA, play_date: toDateOnly("2026-12-26"), score: 30, time_spent: 80 },
    ] });
    expect(await getSkillSumsForDate(childId, "2026-12-27")).toEqual([40, 20, 10, 2, 4]);
    expect(await getSkillSumsForDate(childId, "2026-12-01")).toEqual([0, 0, 0, 0, 0]);
  });
});
```

- [ ] **Step 2: Run** `npm run test` → FAIL
- [ ] **Step 3: Implement** (`plays.ts` ใช้ `prisma.play.findMany({ where: { child_id, play_date: toDateOnly(ymd) }, include: { game: true } })` แล้ว `sumSkills(rows.map(r => r.game))`)
- [ ] **Step 4: Run** `npm run test` → PASS
- [ ] **Step 5: Commit** (`feat: add games and play skill aggregation`)

---

### Task 7: Session cookie + login/register + middleware + layout

**Files:**
- Create: `src/lib/session.ts`, `src/middleware.ts`, `src/app/actions/auth.ts`, `src/app/login/page.tsx`, `src/app/register/page.tsx`, `src/components/LoginForm.tsx`, `src/components/RegisterForm.tsx`, `src/components/LogoutButton.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/page.tsx` (ย้ายจาก `src/app/page.tsx` เป็น placeholder)
- Delete: `src/app/page.tsx` (ตัว default ของ create-next-app)

**Interfaces:**
- Produces:
  - `SESSION_COOKIE = "mmff_session"`, `getSession(): Promise<{ userId: number } | null>`, `setSessionCookie(userId: number): Promise<void>`, `clearSessionCookie(): Promise<void>`
  - actions: `loginAction(prev: { error?: string }, formData: FormData): Promise<{ error?: string }>`, `registerAction(prev: { error?: string }, formData: FormData): Promise<{ error?: string }>`, `logoutAction(): Promise<void>`
  - middleware: ทุก route ยกเว้น `/login`, `/register`, `/_next/*`, favicon, ไฟล์ static ที่มีจุด ต้องมี token valid ไม่งั้น redirect `/login`

- [ ] **Step 1: session.ts + middleware.ts** (โค้ดตาม Interfaces; cookie `httpOnly`, `sameSite: "lax"`, `secure: process.env.NODE_ENV === "production"`, `path: "/"`, `maxAge: 7*24*3600`; middleware import จาก `@/lib/token` เท่านั้น)
- [ ] **Step 2: actions + ฟอร์ม**
  - `loginAction`: อ่าน `teacher_code`, `password` → `authenticateTeacher`; ผิด → `{ error: "รหัสครูหรือรหัสผ่านไม่ถูกต้อง" }`; ถูก → `setSessionCookie(user_id)` แล้ว `redirect("/")`
  - `registerAction`: `registerSchema.safeParse`; error → ข้อความแรกจาก zod; `registerTeacher`; `DUPLICATE_CODE` → `{ error: "รหัสครูนี้ถูกใช้แล้ว" }`; สำเร็จ → login ให้เลยแล้ว `redirect("/")`
  - ฟอร์ม client ใช้ `useActionState` แสดง error สีแดง; ปุ่ม submit disable ระหว่าง pending; label ไทย: "รหัสครู", "รหัสผ่าน", "ชื่อครู", "ห้องเรียน", ปุ่ม "เข้าสู่ระบบ" / "สมัครสมาชิก"
  - `logoutAction`: `clearSessionCookie()` + `redirect("/login")`
- [ ] **Step 3: `(app)/layout.tsx`** — ตรวจ `getSession()` ถ้า null `redirect("/login")`; header nav: "หน้าแรก" `/`, "จัดการเด็ก" `/children`, "ตั้งค่าเกม" `/settings/games`, ปุ่มออกจากระบบ
- [ ] **Step 4: Verify** — `npm run build` ผ่าน; ทดสอบมือ: `/` ต้องเด้งไป `/login`; สมัครครูแล้ว login เข้า `/` ได้; รหัสผิดขึ้นข้อความไทย
- [ ] **Step 5: Commit** (`feat: add teacher auth, session cookie and app shell`)

---

### Task 8: Children CRUD pages + actions

**Files:**
- Create: `src/app/actions/children.ts`, `src/components/ChildForm.tsx`, `src/components/DeleteChildButton.tsx`, `src/app/(app)/children/page.tsx`, `src/app/(app)/children/new/page.tsx`, `src/app/(app)/children/[id]/edit/page.tsx`

**Interfaces:**
- Consumes: `childSchema`, `listChildren`, `getChild`, `createChild`, `updateChild`, `deleteChild`, `getSession`
- Produces: actions `createChildAction(prev: ChildFormState, formData: FormData): Promise<ChildFormState>`, `updateChildAction(childId: number, prev: ChildFormState, formData: FormData): Promise<ChildFormState>`, `deleteChildAction(childId: number): Promise<void>`; `type ChildFormState = { error?: string; fieldErrors?: Record<string, string> }`

- [ ] **Step 1: actions** — `getSession()` ถ้า null → `redirect("/login")`; parse `childSchema.safeParse(Object.fromEntries(formData))`; ไม่ผ่าน → `{ fieldErrors: zod error.flatten().fieldErrors (ค่าแรกของแต่ละช่อง) }`; ผ่าน → create/update ด้วย `user_id` จาก session; สำเร็จ → `redirect("/children")`
- [ ] **Step 2: ChildForm** (client) — fields: ชื่อ-สกุล (`child_name`), ชื่อเล่น (`child_nickname`), น้ำหนัก กก. (`child_weight`, step any), ส่วนสูง ซม. (`child_height`, step any), อายุ ปี (`child_age`); แสดง `fieldErrors[field]` ใต้ช่องนั้น; ปุ่ม "บันทึก"
- [ ] **Step 3: หน้า**
  - `/children`: ตาราง/การ์ดเด็ก (ชื่อเล่น, ชื่อ, อายุ) + ปุ่ม "เพิ่มเด็ก" → `/children/new` + ลิงก์ "ดูข้อมูล" `/children/[id]` + ลิงก์ "แก้ไข" + ปุ่มลบ (confirm "ยืนยันลบเด็กคนนี้?") → `deleteChildAction`
  - `/children/new`: `<ChildForm action={createChildAction} />`; `/children/[id]/edit`: โหลด `getChild(session.userId, Number(id))` ไม่เจอ → `notFound()`; `<ChildForm action={updateChildAction.bind(null, childId)} initial={child} />`
- [ ] **Step 4: Verify** — `npm run build`; มือ: เพิ่มเด็ก, ค่าผิด (อายุ 0, ชื่อว่าง) ขึ้น error ไทย, แก้ไข, ลบแล้วหายจากรายการ
- [ ] **Step 5: Commit** (`feat: add children management pages with validation`)

---

### Task 9: Game settings page

**Files:**
- Create: `src/app/actions/games.ts`, `src/components/GameSettingsForm.tsx`, `src/app/(app)/settings/games/page.tsx`

**Interfaces:**
- Consumes: `gameSchema`, `listGames`, `updateGame`, `getSession`
- Produces: `updateGameAction(gameId: number, prev: { error?: string; saved?: boolean }, formData: FormData): Promise<{ error?: string; saved?: boolean }>`

- [ ] **Step 1: action** — session guard; `gameSchema.safeParse`; ไม่ผ่าน → `{ error: ข้อความแรก }`; `updateGame(gameId, data)`; null → `{ error: "ไม่พบเกม" }`; สำเร็จ → `{ saved: true }`
- [ ] **Step 2: หน้า** — การ์ดเกมละฟอร์ม: ชื่อเกม, คำอธิบาย (textarea), `part1..5` label = `SKILL_LABELS` (number input 0–100) + ปุ่ม "บันทึก" + ข้อความ "บันทึกแล้ว" เมื่อ saved
- [ ] **Step 3: Verify** — `npm run build`; มือ: แก้ part1 ของเกมหนึ่งแล้วบันทึก ค่าเปลี่ยนใน DB (ดูผ่าน `/children/[id]` หรือ prisma studio)
- [ ] **Step 4: Commit** (`feat: add game skill-point settings page`)

---

### Task 10: Home page + child dashboard (chart + date picker)

**Files:**
- Create: `src/components/SkillChart.tsx`, `src/components/DatePicker.tsx`, `src/app/(app)/children/[id]/page.tsx`
- Modify: `src/app/(app)/page.tsx`

**Interfaces:**
- Consumes: `listChildren`, `listGames`, `getChild`, `getSkillSumsForDate`, `todayBangkok`, `isValidDateParam`, `SKILL_LABELS`, `getSession`
- Produces: หน้า `/` (การ์ดเด็ก + การ์ดเกม 4 เกม แสดงชื่อ+คำอธิบาย), หน้า `/children/[id]?date=YYYY-MM-DD` (ข้อมูลเด็ก + กราฟ 5 ทักษะ)

- [ ] **Step 1: SkillChart** (client) — props `{ parts: number[] }`; Recharts `BarChart` (ResponsiveContainer) 5 แท่ง label `SKILL_LABELS` ค่า `parts`
- [ ] **Step 2: DatePicker** (client) — `<input type="date">` ค่าเริ่มต้นจาก prop; เปลี่ยนแล้ว `router.push("?date=" + value)`
- [ ] **Step 3: หน้าเด็ก** — `params: Promise<{id: string}>`, `searchParams: Promise<{date?: string}>` (Next 15+ เป็น Promise); `date` ผิดรูปแบบ/ไม่มี → `todayBangkok()`; `getChild(session.userId, Number(id))` null → `notFound()`; แสดงชื่อเล่น/ชื่อ/น้ำหนัก/ส่วนสูง/อายุ + `<DatePicker>` + `<SkillChart parts={sums} />` + ลิงก์ "แก้ไข"
- [ ] **Step 4: หน้าแรก** — `listChildren(session.userId)` การ์ดเด็ก (ลิงก์ `/children/[id]`); `listGames()` การ์ดเกม (ชื่อ + คำอธิบาย); ถ้าไม่มีเด็ก แสดงข้อความ "ยังไม่มีเด็กในระบบ — ไปเพิ่มที่หน้าจัดการเด็ก"
- [ ] **Step 5: Verify** — `npm run build`; มือ: `/children/1` แสดงกราฟ (ค่า 0 ถ้ายังไม่มี plays), เปลี่ยนวันที่แล้ว URL เปลี่ยน
- [ ] **Step 6: Commit** (`feat: add home page and child skill dashboard`)

---

### Task 11: Seed script + README deploy + final check

**Files:**
- Create: `prisma/seed.ts`, `prisma/seed-data.example.json`
- Modify: `package.json` (`build` script), `README.md`

**Interfaces:**
- Produces: `npm run db:seed` (idempotent), เอกสาร setup/deploy ใน `README.md`

- [ ] **Step 1: `seed-data.example.json`** (ข้อมูลปลอม)
```json
{
  "teacher": { "teacher_code": "1", "username": "ครูตัวอย่าง", "classroom": "3/2", "password": "123456789" },
  "children": [
    { "child_name": "ด.ช. ตัวอย่าง หนึ่ง", "child_nickname": "หนึ่ง", "child_weight": 18.5, "child_height": 112, "child_age": 6 },
    { "child_name": "ด.ญ. ตัวอย่าง สอง", "child_nickname": "สอง", "child_weight": 16.2, "child_height": 108, "child_age": 6 }
  ]
}
```
- [ ] **Step 2: `prisma/seed.ts`**
  - อ่านไฟล์ `prisma/seed-data.local.json` ถ้ามี ไม่งั้น `prisma/seed-data.example.json`
  - upsert 4 เกมตาม slug: `hand_made` ("เงาสัตว์", "ทำเงามือให้ตรงกับภาพสัตว์ที่กำหนด"), `wall` ("กำแพง", "ขยับตัวหลบสิ่งกีดขวางและเก็บแต้ม"), `quiz_arena` ("Quiz Arena", "ตอบคำถามจริง/เท็จด้วยการเดินซ้าย-ขวา"), `mosquito` ("ยุง", "ใช้มือตบยุงที่บินมา") — part1..5 = 20 ทุกตัว (`update: {}` ไม่ทับค่าที่ครูแก้)
  - ถ้า `quiz_question` ว่าง: สร้าง 4 ข้อ: "5 + 1 = 4 ?" (false), "กล้วยที่สุกมีสีน้ำเงิน ?" (false), "สุนัขภาษาอังกฤษคือ Dog ?" (true), "รุ้งกินน้ำมี 7 สี ?" (true)
  - ถ้าไม่มี teacher_code นั้น: สร้างด้วย `hashPassword(password)`; ถ้าครูคนนั้นยังไม่มีเด็ก: สร้างเด็กทั้งหมดจาก seed data
- [ ] **Step 2b: สร้าง `prisma/seed-data.local.json` (gitignored) จากข้อมูลจริงใน `../MoveMunFunFresh/movemunfunfresh.sql`** — ครู 1 คน (`teacher_code: "1"`, `username: "ครูยุ้ย"`, `classroom: "3/2"`, `password: "123456789"`) + เด็ก 19 แถว (`child_name, child_nickname, child_weight, child_height, child_age`) ในรูปแบบเดียวกับ example — ห้าม commit ไฟล์ này
- [ ] **Step 3: README** — หัวข้อ: Stack, รัน local (docker compose up -d, cp .env.example .env, npx prisma migrate dev, npm run db:seed, npm run dev, npm test), Deploy Hostinger (สร้าง GitHub repo → hPanel Add Website → Web App → connect GitHub → preset Next.js, Node 22, build `npm run build` → Connect database → Hostinger MySQL → ตั้ง `SESSION_SECRET` → รัน `npx tsx prisma/seed.ts` ชี้ `DATABASE_URL` ของ Hostinger หนึ่งครั้ง; ห้าม commit seed-data.local.json)
- [ ] **Step 4: build script** — `"build": "prisma migrate deploy && next build"` (ถ้า Hostinger ไม่มี prisma CLI ตอน build ให้ใส่ `prisma` ใน dependencies ไม่ใช่ devDependencies)
- [ ] **Step 5: Verify** — `npm run db:seed` สองครั้งแล้วจำนวนแถวเท่าเดิม; `npm run test` PASS; `npm run build` PASS
- [ ] **Step 6: Commit** (`feat: add seed script and deploy docs`)
