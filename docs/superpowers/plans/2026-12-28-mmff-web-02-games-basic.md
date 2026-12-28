# mmff-web Games Basic Implementation Plan (แผน 2/3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ครูเลือกเด็กแล้วเล่นมินิเกมได้จริงในเบราว์เซอร์ — มี play flow (`/play/[slug]`), บันทึกคะแนนลง `Play` (พัฒนาทักษะ 5 ด้านอัตโนมัติผ่าน `games.part1..5`), เกม **ยุง** (PoseLandmarker ข้อมือ) และ **กำแพง** (PoseLandmarker 15 จุด), ห้องสมุด MediaPipe แบบ self-host, PWA manifest

**Architecture:** ต่อยอดจากแผน 1 — ตรรกะเกมแยกเป็น **pure engine** (`src/games/<slug>/engine.ts`: รับ timestamp/ rng / landmarks คืน state ใหม่ ทดสอบด้วย Vitest) ส่วน React component (client) ทำหน้าที่แค่เรียกใช้กล้อง (`useCamera`), โหลดโมเดล (`@mediapipe/tasks-vision` self-host), วาด `<canvas>` และส่งผลเข้า engine; `PlayFlow` ดูแล select → countdown → play → save → result; บันทึกคะแนนผ่าน server action → `recordPlays` (ตรวจ ownership + slug)

**Tech Stack (เพิ่มจากแผน 1):** `@mediapipe/tasks-vision` (PoseLandmarker lite, self-host wasm+model), Canvas 2D + `requestVideoFrameCallback`, Vitest

**Spec:** `docs/superpowers/specs/2026-12-27-mmff-web-design.md`

## Global Constraints

- Node 20/22, npm; TypeScript strict ห้าม `any`; UI ไทยทั้งหมด; label ทักษะ `["Upper Body","Lower Body","Agility","Flexibility","Hand-Eye"]`
- ทุกหน้า/action ต้องมี session ครู และดึง `user_id` จาก session — ไม่รับ `user_id` จาก client; บันทึกการเล่นต้องตรวจว่าเด็กทุกคนเป็นของครูคนนั้นและยังไม่ลบ
- `play_date` เป็น DATE ตาม `todayBangkok()` (Asia/Bangkok)
- ภาพจากกล้อง **ไม่ออกจากเครื่อง** — ไม่มีอัปโหลด/บันทึกภาพหรือ landmark ขึ้น server สิ่งที่ส่งขึ้น server มีแค่ `{ slug, entries:[{childId, score}], timeSpent }`
- โมเดล/wasm self-host ใน `public/models`, `public/wasm` (ห้ามพึ่ง CDN ตอนเล่น) — โค้ด MediaPipe import เฉพาะใน client component/hook (`await import("@mediapipe/tasks-vision")`) ห้ามให้ server component แตะ
- engine modules ต้อง pure: ห้ามเรียก `Date.now()`/`Math.random()`/`performance.now()` ข้างใน (รับ `now`/`rng` เป็นพารามิเตอร์)
- `build` = `node scripts/copy-vision-assets.mjs && prisma migrate deploy && next build`; `postinstall` = `prisma generate`

## Review Focus

1. **การบันทึกคะแนน**: `recordPlayAction`/`recordPlays` ปฏิเสธเด็กของครูคนอื่น, slug ไม่มี/ปิดใช้งาน, entries ว่างหรือเกิน 3 — และสร้าง `Play` ต่อ entry ครบทุกคนด้วย `play_date` วันนี้ (เวลาไทย) + `score`/`time_spent` ตามที่ส่ง
2. **engine determinism**: เวลา/rng ที่กำหนดได้ต้องให้ผล spawn/ตีโดน/หมดอายุ/จบเกมตรงเป๊ะ, dt ไม่ติดลบ, หลังจบเกมไม่ spawn เพิ่ม
3. **กล้อง**: ออกจากหน้าเกมแล้วไฟกล้องต้องดับ (tracks `stop()` ทั้งหมด), ปฏิเสธสิทธิ์/ไม่มีกล้อง/ไม่ใช่ HTTPS แสดงข้อความไทยไม่ crash
4. **client-only vision**: `npm run build` ผ่านโดยไม่มี error เรื่อง server import `@mediapipe/tasks-vision`; path `/wasm`, `/models/...` โหลดได้จาก `public/`
5. **กันเฟรมกระโดด**: tick ใช้ dt ต่อเฟรมแบบจำกัด (≤ 100 ms ต่อ tick) — สลับแท็บแล้วกลับมา วัตถุไม่วาร์ปข้ามจอ

---

### Task 1: MediaPipe deps + self-host assets + copy script

**Files:**
- Create: `scripts/copy-vision-assets.mjs`, `public/models/pose_landmarker_lite.task` (5.8 MB), `public/models/hand_landmarker.task` (7.8 MB — แผน 3 ใช้ แต่โหลดรุ่นเดียวกัน), `public/models/efficientdet_lite0.tflite` (4.6 MB)
- Modify: `package.json` (`dev`, `build`), `.gitignore` (`/public/wasm/`)

**Interfaces:**
- Produces: `public/wasm/*` (vision wasm ทุกครั้งที่ dev/build), `public/models/{pose_landmarker_lite.task,hand_landmarker.task,efficientdet_lite0.tflite}` committed

- [ ] **Step 1: ติดตั้ง + copy script**

```bash
npm i @mediapipe/tasks-vision
```
`scripts/copy-vision-assets.mjs`:
```js
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const dest = join(root, "public", "wasm");
if (!existsSync(src)) {
  console.error("missing @mediapipe/tasks-vision wasm dir — run npm install");
  process.exit(1);
}
mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
console.log("copied mediapipe wasm ->", dest);
```

- [ ] **Step 2: โหลดโมเดลเข้า `public/models/` (commit ไฟล์)**

```bash
mkdir -p public/models
curl -L -o public/models/pose_landmarker_lite.task "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"
curl -L -o public/models/hand_landmarker.task "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
curl -L -o public/models/efficientdet_lite0.tflite "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite"
```

- [ ] **Step 3: scripts + gitignore** — `package.json`:
  - `"dev": "node scripts/copy-vision-assets.mjs && next dev"`
  - `"build": "node scripts/copy-vision-assets.mjs && prisma migrate deploy && next build"`
  - `.gitignore` เพิ่ม `/public/wasm/` (สร้างใหม่ทุก build — ไฟล์โมเดลใน `public/models/` commit)
- [ ] **Step 4: Verify** — `node scripts/copy-vision-assets.mjs` แล้ว `ls public/wasm public/models` เห็นไฟล์ครบ; `npm run build` ผ่าน
- [ ] **Step 5: Commit** (`chore: add mediapipe tasks-vision with self-hosted wasm and models`)

---

### Task 2: `playResultSchema` + `recordPlays` (tests first, DB)

**Files:**
- Modify: `src/lib/validation.ts`, `src/lib/plays.ts`
- Test: `tests/validation.test.ts`, `tests/plays.test.ts`

**Interfaces:**
- Produces:
  - `playResultSchema` (zod): `{ slug: string 1..20, entries: [{ childId: int>0, score: int 0..1000 }] 1..3, timeSpent: int 0..3600 }` — type `PlayResultInput`
  - `recordPlays(userId: number, input: PlayResultInput): Promise<{ ok: true; playIds: number[] } | { ok: false; error: "GAME_NOT_FOUND" | "CHILD_NOT_FOUND" }>`

- [ ] **Step 1: เขียนเทสต์**

`tests/validation.test.ts` (เพิ่ม):
```ts
import { playResultSchema } from "@/lib/validation";
describe("playResultSchema", () => {
  const ok = { slug: "mosquito", entries: [{ childId: 1, score: 5 }], timeSpent: 60 };
  it("accepts valid", () => expect(playResultSchema.safeParse(ok).success).toBe(true));
  it("rejects empty entries / >3 / negative score / timeSpent >3600", () => {
    expect(playResultSchema.safeParse({ ...ok, entries: [] }).success).toBe(false);
    expect(playResultSchema.safeParse({ ...ok, entries: Array.from({ length: 4 }, (_, i) => ({ childId: i + 1, score: 1 })) }).success).toBe(false);
    expect(playResultSchema.safeParse({ ...ok, entries: [{ childId: 1, score: -1 }] }).success).toBe(false);
    expect(playResultSchema.safeParse({ ...ok, timeSpent: 3601 }).success).toBe(false);
  });
});
```
`tests/plays.test.ts` (เพิ่มชุด `describe("recordPlays")` — ใช้ `resetDb` เดิม; สร้าง user 2 คน, child 2 คน, game `mosquito` active + `old` inactive):
```ts
import { recordPlays } from "@/lib/plays";
import { todayBangkok } from "@/lib/date";
// ...beforeEach: u1, u2, childA(user u1), childB(user u1), childC(user u2), game mosquito(active), old(inactive)
it("records one Play per entry with today's Bangkok date", async () => {
  const r = await recordPlays(u1, { slug: "mosquito", entries: [{ childId: childA, score: 5 }, { childId: childB, score: 3 }], timeSpent: 60 });
  expect(r.ok).toBe(true);
  const rows = await prisma.play.findMany({ where: { game: { slug: "mosquito" } }, orderBy: { child_id: "asc" } });
  expect(rows.map((x) => [x.child_id, x.score, x.time_spent])).toEqual([[childA, 5, 60], [childB, 3, 60]]);
  expect(rows[0].play_date.toISOString().slice(0, 10)).toBe(todayBangkok());
});
it("rejects foreign child without writing anything", async () => {
  const r = await recordPlays(u1, { slug: "mosquito", entries: [{ childId: childA, score: 5 }, { childId: childC, score: 5 }], timeSpent: 60 });
  expect(r).toEqual({ ok: false, error: "CHILD_NOT_FOUND" });
  expect(await prisma.play.count()).toBe(0);
});
it("rejects unknown or inactive slug", async () => {
  expect(await recordPlays(u1, { slug: "nope", entries: [{ childId: childA, score: 1 }], timeSpent: 60 })).toEqual({ ok: false, error: "GAME_NOT_FOUND" });
  expect(await recordPlays(u1, { slug: "old", entries: [{ childId: childA, score: 1 }], timeSpent: 60 })).toEqual({ ok: false, error: "GAME_NOT_FOUND" });
});
```

- [ ] **Step 2: Run** `npm run test` → FAIL
- [ ] **Step 3: Implement** — `validation.ts` เพิ่ม `playResultSchema` (ใช้ `z.coerce.number()` กับ childId/score/timeSpent, ข้อความไทย `"ข้อมูลผลเล่นไม่ถูกต้อง"`); `plays.ts`:
  - `const game = await prisma.game.findFirst({ where: { slug: input.slug, active: true } })` — ไม่เจอ → `GAME_NOT_FOUND`
  - unique childIds ที่ส่งมา → `prisma.child.findMany({ where: { user_id: userId, deleted_at: null, child_id: { in: ids } }, select: { child_id: true } })` — จำนวนไม่ครบ (หรือ ids ซ้ำ) → `CHILD_NOT_FOUND`
  - `prisma.play.createMany({ data: entries.map(e => ({ child_id: e.childId, game_id: game.game_id, play_date: toDateOnly(todayBangkok()), score: e.score, time_spent: input.timeSpent })) })` → อ่าน playIds ล่าสุด? คืน `{ ok: true, playIds: [] }` หรือใช้ `$transaction` + `create` ทีละแถวเพื่อคืน play_id (เลือก: `prisma.$transaction(entries.map(e => prisma.play.create(...)))` แล้วได้ playIds ครบ)
- [ ] **Step 4: Run** `npm run test` → PASS
- [ ] **Step 5: Commit** (`feat: record play results with ownership checks`)

---

### Task 3: server action `recordPlayAction`

**Files:**
- Create: `src/app/actions/play.ts`

**Interfaces:**
- Consumes: `playResultSchema`, `recordPlays`, `getSession`, `revalidatePath`
- Produces: `recordPlayAction(input: PlayResultInput): Promise<{ ok: true } | { ok: false; error: string }>` (`"use server"`)

- [ ] **Step 1: Implement**
```ts
"use server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { recordPlays } from "@/lib/plays";
import { playResultSchema, type PlayResultInput } from "@/lib/validation";

export async function recordPlayAction(
  input: PlayResultInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: "กรุณาเข้าสู่ระบบใหม่" };
  const parsed = playResultSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "ข้อมูลผลเล่นไม่ถูกต้อง" };
  const res = await recordPlays(session.userId, parsed.data);
  if (!res.ok) return { ok: false, error: res.error === "GAME_NOT_FOUND" ? "ไม่พบเกมนี้" : "ไม่พบข้อมูลเด็ก" };
  for (const e of parsed.data.entries) revalidatePath(`/children/${e.childId}`);
  return { ok: true };
}
```
- [ ] **Step 2: Verify** — `npx tsc --noEmit` ผ่าน (unit ครอบที่ schema/data layer แล้ว)
- [ ] **Step 3: Commit** (`feat: add recordPlayAction server action`)

---

### Task 4: game types + pure engines (Mosquito, Wall) — tests first

**Files:**
- Create: `src/games/types.ts`, `src/games/mosquito/engine.ts`, `src/games/wall/engine.ts`
- Test: `tests/mosquito-engine.test.ts`, `tests/wall-engine.test.ts`

**Interfaces:**
- Produces (`src/games/types.ts`):
  ```ts
  export type GameChild = { childId: number; nickname: string };
  export type GameResult = { entries: { childId: number; score: number }[]; timeSpent: number };
  export type GameProps = { children: GameChild[]; onFinish: (result: GameResult) => void };
  ```
- Produces (mosquito engine):
  - const `MOSQUITO_ROUND_MS = 60_000`, `MOSQUITO_SPAWN_MS = 2_000`, `MOSQUITO_LIFE_MS = 4_000`, `MOSQUITO_HIT_RADIUS = 0.09`
  - `type Mosquito = { id: number; x: number; y: number; diesAt: number }`
  - `type MosquitoState = { now: number; endsAt: number; nextSpawnAt: number; nextId: number; mosquitoes: Mosquito[]; swats: number }`
  - `createMosquitoState(now: number): MosquitoState` (`endsAt = now + ROUND`, `nextSpawnAt = now`, `nextId = 1`, ว่าง)
  - `tickMosquito(state, now, hands: { x: number; y: number }[], rng: () => number = Math.random): { state: MosquitoState; swatted: number; finished: boolean }`
    ลำดับ: `finished = now >= state.endsAt`; ลบตัวที่ `diesAt <= now`; ถ้าไม่ finished: spawn ทุก `MOSQUITO_SPAWN_MS` ที่ `nextSpawnAt <= now` (`x = 0.1 + rng()*0.8`, `y = 0.15 + rng()*0.7`, `diesAt = nextSpawnAt + LIFE`); ตีโดนเมื่อมี hand ระยะ ≤ `HIT_RADIUS` (ระยะ Euclidean ใน normalized coords) → ลบ + `swatted++`; `swats += swatted`; คืน state ใหม่ (ห้าม mutate state เดิม)
- Produces (wall engine):
  - const `WALL_ROUND_MS = 60_000`, `WALL_HEARTS = 3`, `WALL_SPAWN_MS = 2_000`, `WALL_FALL_SPEED = 0.35` (normalized ต่อวินาที), `WALL_DAMAGE_CHANCE = 0.25`, `WALL_HIT_RADIUS = 0.07`
  - `type WallObject = { id: number; kind: "point" | "damage"; x: number; y: number }`
  - `type WallState = { now: number; endsAt: number; nextSpawnAt: number; nextId: number; objects: WallObject[]; score: number; hearts: number; finished: boolean }`
  - `createWallState(now): WallState` (`hearts = WALL_HEARTS`, `nextSpawnAt = now`, `nextId = 1`)
  - `tickWall(state, now, joints: { x: number; y: number }[], rng = Math.random): { state: WallState; events: ("point" | "damage")[]; finished: boolean }`
    ลำดับ: `dtSec = Math.max(0, (now - state.now) / 1000)`; เลื่อน `obj.y += WALL_FALL_SPEED * dtSec`; ลบตัวที่ `y > 1.05`; spawn ที่ `nextSpawnAt <= now` (`kind = rng() < WALL_DAMAGE_CHANCE ? "damage" : "point"`, `x = 0.1 + rng()*0.8`, `y = 0`); ชนเมื่อมี joint ระยะ ≤ `HIT_RADIUS` → ลบ + events.push(kind) + point: `score += 10`, damage: `hearts -= 1`; `finished = hearts <= 0 || now >= endsAt`; **spawn/ชนเฉพาะเมื่อยังไม่จบ** — ถ้า `now >= endsAt` หรือ `hearts <= 0`: ไม่ spawn เพิ่ม/ไม่คิดชนเพิ่ม, คืน state ที่ `finished: true` (อัปเดต `now`); ห้าม mutate state เดิม

- [ ] **Step 1: เขียนเทสต์**
```ts
// tests/mosquito-engine.test.ts
import { describe, it, expect } from "vitest";
import { createMosquitoState, tickMosquito, MOSQUITO_ROUND_MS } from "@/games/mosquito/engine";

it("spawns first mosquito at start and one per spawn interval", () => {
  const s0 = createMosquitoState(0);
  const r1 = tickMosquito(s0, 0, [], () => 0.5);
  expect(r1.state.mosquitoes).toHaveLength(1);
  expect(r1.state.mosquitoes[0]).toMatchObject({ id: 1, x: 0.5, y: 0.5, diesAt: 4000 });
  const r2 = tickMosquito(r1.state, 2000, [], () => 0.5);
  expect(r2.state.mosquitoes.map((m) => m.id)).toEqual([1, 2]);
});
it("hand inside radius swats, outside misses", () => {
  const s = tickMosquito(createMosquitoState(0), 0, [], () => 0.5).state; // mosquito at (0.5,0.5)
  expect(tickMosquito(s, 100, [{ x: 0.9, y: 0.9 }]).state.swats).toBe(0);
  const hit = tickMosquito(s, 100, [{ x: 0.52, y: 0.5 }]);
  expect(hit.swatted).toBe(1);
  expect(hit.state.swats).toBe(1);
  expect(hit.state.mosquitoes).toHaveLength(0);
});
it("expires after lifetime", () => {
  const s = tickMosquito(createMosquitoState(0), 0, [], () => 0.5).state; // id 1 diesAt 4000
  const after = tickMosquito(s, 4001, [], () => 0.5);
  expect(after.state.mosquitoes.some((m) => m.id === 1)).toBe(false);
  expect(after.state.mosquitoes.map((m) => m.id)).toEqual([2, 3]); // spawned at 2000 and 4000
});
it("finishes at round end and stops spawning", () => {
  const s = createMosquitoState(0);
  const r = tickMosquito(s, MOSQUITO_ROUND_MS, []);
  expect(r.finished).toBe(true);
  expect(r.state.mosquitoes).toHaveLength(0);
  expect(tickMosquito(s, MOSQUITO_ROUND_MS + 5000, []).state.mosquitoes).toHaveLength(0);
});
it("does not mutate input state", () => {
  const s = createMosquitoState(0);
  tickMosquito(s, 1000, [{ x: 0.5, y: 0.5 }], () => 0.5);
  expect(s.mosquitoes).toHaveLength(0);
  expect(s.swats).toBe(0);
});
```
```ts
// tests/wall-engine.test.ts
import { describe, it, expect } from "vitest";
import { createWallState, tickWall, WALL_ROUND_MS, WALL_HEARTS } from "@/games/wall/engine";

it("spawns with rng: 0.9 -> point at x=0.82", () => {
  const r = tickWall(createWallState(0), 0, [], () => 0.9);
  expect(r.state.objects).toEqual([{ id: 1, kind: "point", x: 0.82, y: 0 }]);
});
it("collects point (+10) and takes damage (-1 heart)", () => {
  const s = { ...createWallState(0), now: 100, nextSpawnAt: 1e9, objects: [{ id: 1, kind: "point" as const, x: 0.5, y: 0.5 }, { id: 2, kind: "damage" as const, x: 0.3, y: 0.3 }] };
  const r = tickWall(s, 100, [{ x: 0.5, y: 0.52 }, { x: 0.3, y: 0.3 }]);
  expect(r.state.score).toBe(10);
  expect(r.state.hearts).toBe(WALL_HEARTS - 1);
  expect(r.events).toEqual(["point", "damage"]);
  expect(r.state.objects).toHaveLength(0);
});
it("falls at WALL_FALL_SPEED and despawns past the bottom", () => {
  const s = { ...createWallState(0), now: 0, nextSpawnAt: 1e9, objects: [{ id: 1, kind: "point" as const, x: 0.5, y: 0.9 }] };
  const r = tickWall(s, 1000, []);
  expect(r.state.objects).toHaveLength(0); // 0.9 + 0.35 = 1.25 > 1.05 ... same tick
});
it("three damage hits end the game", () => {
  let s = { ...createWallState(0), nextSpawnAt: 1e9 };
  for (let i = 0; i < 3; i++) {
    s = { ...s, now: i * 100, objects: [{ id: 99 + i, kind: "damage" as const, x: 0.5, y: 0.5 }] };
    const r = tickWall(s, i * 100, [{ x: 0.5, y: 0.5 }]);
    s = r.state;
    if (i < 2) expect(r.finished).toBe(false);
    else expect(r.finished).toBe(true);
  }
  expect(s.hearts).toBe(0);
});
it("timeout ends the game", () => {
  const r = tickWall(createWallState(0), WALL_ROUND_MS, []);
  expect(r.finished).toBe(true);
});
```
- [ ] **Step 2: Run** `npm run test` → FAIL
- [ ] **Step 3: Implement** ตาม Interfaces (ใช้ `structuredClone`-style copy หรือสร้าง object ใหม่; ระวัง `dtSec` ปิดที่ 0.1 ต่อ tick? — ไม่จำเป็น: caller จำกัด dt เอง; engine ใช้ dt จริงตาม timestamp)
- [ ] **Step 4: Run** `npm run test` → PASS
- [ ] **Step 5: Commit** (`feat: add mosquito and wall game engines`)

---

### Task 5: vision helpers — landmarks, camera hook, pose loader

**Files:**
- Create: `src/lib/vision/landmarks.ts`, `src/lib/vision/loader.ts`, `src/hooks/useCamera.ts`
- Test: `tests/landmarks.test.ts`

**Interfaces:**
- Produces (`landmarks.ts`, pure):
  - `type Point = { x: number; y: number }`
  - `POSE_JOINT_IDS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32] as const` (ชุดเดียวกับ Unity เดิม)
  - `mirrorX = (x: number) => 1 - x`
  - `poseJoints(landmarks: Point[]): Point[]` — เลือกเฉพาะ `POSE_JOINT_IDS`, คืน `{ x: mirrorX(lm.x), y: lm.y }` ตามลำดับ id
  - `wrists(landmarks: Point[]): [Point, Point]` — จุด 15, 16 แบบ mirrored
  - `hipCenterX(landmarks: Point[]): number` — ค่า mirrored ของ `(lm[23].x + lm[24].x) / 2`
- Produces (`loader.ts`, client-only module):
  - `getPoseLandmarker(): Promise<PoseLandmarker>` — cache promise; `FilesetResolver.forVisionTasks("/wasm")`; `PoseLandmarker.createFromOptions(fileset, { baseOptions: { modelAssetPath: "/models/pose_landmarker_lite.task", delegate: "GPU" }, runningMode: "VIDEO", numPoses: 1 })`; ถ้า GPU สร้างไม่สำเร็จ fallback `delegate: "CPU"`; ถ้าล้มเหลว reset cache เป็น null ก่อน throw
- Produces (`useCamera.ts`, `"use client"` hook):
  - `useCamera(): { videoRef: RefObject<HTMLVideoElement | null>; status: "requesting" | "ready" | "error"; error: string }` — `getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })`, ผูก `videoRef.current.srcObject` + `play()`, cleanup `stream.getTracks().forEach(t => t.stop())`; ข้อความ error ไทย: `NotAllowedError` → `"ไม่ได้รับอนุญาตให้ใช้กล้อง — กรุณากดอนุญาตในเบราว์เซอร์"`, `NotFoundError` → `"ไม่พบกล้องบนอุปกรณ์นี้"`, `navigator.mediaDevices` ไม่มี → `"กล้องใช้ได้เฉพาะบน HTTPS หรือ localhost"`, อื่น ๆ → `"เปิดกล้องไม่สำเร็จ"`

- [ ] **Step 1: เขียนเทสต์ `tests/landmarks.test.ts`**
```ts
import { describe, it, expect } from "vitest";
import { POSE_JOINT_IDS, poseJoints, wrists, hipCenterX, mirrorX } from "@/lib/vision/landmarks";

const lm = Array.from({ length: 33 }, (_, i) => ({ x: i / 100, y: i / 200 }));
it("mirrorX", () => expect(mirrorX(0.2)).toBeCloseTo(0.8));
it("poseJoints picks the 15 original ids and mirrors x", () => {
  const pts = poseJoints(lm);
  expect(pts).toHaveLength(POSE_JOINT_IDS.length);
  expect(pts[0].x).toBeCloseTo(1 - 0); // id 0
  expect(pts[2].x).toBeCloseTo(1 - 0.12); // id 12
  expect(pts[0].y).toBeCloseTo(0);
});
it("wrists mirrored ids 15,16", () => {
  const [l, r] = wrists(lm);
  expect(l.x).toBeCloseTo(1 - 0.15);
  expect(r.x).toBeCloseTo(1 - 0.16);
});
it("hipCenterX mirrored mean of 23,24", () => expect(hipCenterX(lm)).toBeCloseTo(1 - 0.235));
```
- [ ] **Step 2: Run** → FAIL
- [ ] **Step 3: Implement** ทั้ง 3 ไฟล์ตาม Interfaces (ใน `useCamera` ระวัง `videoRef.current` อาจยัง null ตอน `srcObject` assign — effect ทำงานหลัง mount จึงมี `<video ref={videoRef}>` แล้ว)
- [ ] **Step 4: Run** `npm run test` → PASS; `npx tsc --noEmit` ผ่าน
- [ ] **Step 5: Commit** (`feat: add pose landmarks helpers, camera hook and pose loader`)

---

### Task 6: PlayFlow + `/play/[slug]` route + registry

**Files:**
- Create: `src/games/registry.ts`, `src/components/play/PlayFlow.tsx`, `src/app/(app)/play/[slug]/page.tsx`

**Interfaces:**
- Produces (`registry.ts` — registry เก็บ **loader** ไม่ import component ตรง ๆ เพื่อไม่ให้ server page ดึง client component เข้า bundle):
  ```ts
  import type { ComponentType } from "react";
  import type { GameProps } from "@/games/types";
  export type VisualGame = {
    slug: string;
    minChildren: number;
    maxChildren: number;
    load: () => Promise<{ default: ComponentType<GameProps> }>;
  };
  export const VISUAL_GAMES: Record<string, VisualGame> = {}; // Tasks 7–8 เติม mosquito, wall; แผน 3 เติม hand_made, quiz_arena
  export function getVisualGame(slug: string): VisualGame | undefined { return VISUAL_GAMES[slug]; }
  ```
- Produces (`PlayFlow.tsx`, client):
  - props `{ slug: string; gameName: string; children: GameChild[] }`
  - steps: `select` → `countdown` (3-2-1 อย่างละ 1 วิ) → `playing` → `saving` → `result`
  - select: `getVisualGame(slug)` undefined → ข้อความ `"เกมนี้ยังไม่พร้อมให้เล่น"`; ไม่งั้นแสดงการ์ดเด็ก (ถ้า `min===max===1`: เลือกได้คนเดียว; ถ้าหลายคน: toggle พร้อม badge ลำดับ 1..N, ห้ามเกิน `maxChildren`) + ปุ่ม `"เริ่มเกม"` disabled จนจำนวนอยู่ใน `[minChildren, maxChildren]`; ถ้าไม่มีเด็ก → `"ยังไม่มีเด็กในระบบ — ไปเพิ่มที่หน้าจัดการเด็ก"` + ลิงก์ `/children`
  - component: `const Component = useMemo(() => dynamic(game.load, { ssr: false, loading: () => <p>กำลังโหลดเกม...</p> }), [game]);`
  - countdown: overlay เลข 3→2→1 (setTimeout 1 วิ/ขั้น) แล้ว mount `<Component key={attempt} children={selected} onFinish={handleFinish} />`
  - `handleFinish(result)`: ไป step saving → `await recordPlayAction({ slug, entries: result.entries, timeSpent: result.timeSpent })`; สำเร็จ → step result (แสดงรายชื่อเด็ก + คะแนนจาก `result.entries` + `"บันทึกคะแนนแล้ว"`); ล้มเหลว → แสดง `error` + ปุ่ม `"ลองบันทึกอีกครั้ง"` (เรียก action ซ้ำด้วย result เดิม)
  - result: ปุ่ม `"เล่นอีกครั้ง"` (reset ไป select, `attempt + 1`) และ `<Link href="/">กลับหน้าแรก</Link>`
  - กติกา multi: ลำดับที่เลือก = ลำดับใน `children` array ที่ส่งให้เกม (Quiz Arena ใช้ ID 1..N ตามลำดับนี้)
- Produces (`page.tsx`):
  - `params: Promise<{ slug: string }>`; session guard (`redirect("/login")`); `const game = await getGameBySlug(slug)`; ถ้าไม่เจอ/`!game.active`/`!getVisualGame(slug)` → `notFound()`; `const children = await listChildren(session.userId)` → `<PlayFlow slug={slug} gameName={game.game_name} children={children.map(c => ({ childId: c.child_id, nickname: c.child_nickname }))} />`

- [ ] **Step 1: Implement** 3 ไฟล์ตาม Interfaces; layout เรียบง่าย (max-w-3xl, การ์ดขอบ zinc)
- [ ] **Step 2: Verify** — `npm run build` ผ่าน; `curl` `/play/mosquito` ด้วย session → 404 (ยังไม่มีใน registry)
- [ ] **Step 3: Commit** (`feat: add play flow route and game registry`)

---

### Task 7: Mosquito game component + register

**Files:**
- Create: `src/games/mosquito/MosquitoGame.tsx`
- Modify: `src/games/registry.ts` (เพิ่ม `mosquito`)

**Interfaces:**
- Consumes: `useCamera`, `getPoseLandmarker`, `wrists`, engine ของ Task 4, `GameProps`/`GameResult`
- Produces: registry entry `mosquito: { slug: "mosquito", minChildren: 1, maxChildren: 1, Component: MosquitoGame }`

- [ ] **Step 1: Implement** (`"use client"`)
  - `<video ref={videoRef} playsInline muted className="hidden" />` + `<canvas width={640} height={480}>`; `status === "error"` → แสดง `error` + ปุ่ม `"ลองเปิดกล้องใหม่"` (ใช้ `key` remount หรือ reload)
  - effect หลัก: รอ `status === "ready"` → `getPoseLandmarker()` → rAF loop (`video.requestVideoFrameCallback` ถ้ามี ไม่งั้น `requestAnimationFrame`): `ts = performance.now()`; `dt` จำกัด ≤ 100 ms (ถ้าเกินให้ clamp `now = prevNow + 100`); `pose.detectForVideo(video, ts)` → `wrists(landmarks)` (ถ้าไม่มี landmark → `hands = []`); `tickMosquito(state, now, hands)`; วาด: `ctx.save(); ctx.translate(640,0); ctx.scale(-1,1); ctx.drawImage(video, 0,0,640,480); ctx.restore()` (สะท้อนภาพ), วาดยุงเป็น `ctx.font = "52px serif"; ctx.fillText("🦟", m.x*640, m.y*480)`, จุดข้อมือ (วงกลม), HUD: `คะแนน: {swats}` และเวลาที่เหลือ `Math.ceil((endsAt - now)/1000)`
  - `finished` → วาดเฟรมสุดท้าย → เรียก `onFinish({ entries: [{ childId: children[0].childId, score: state.swats }], timeSpent: 60 })` ครั้งเดียว (guard ref) + cleanup (`cancel...`/`pose.close()`? — ห้าม close cached landmarker; แค่หยุด loop; camera hook cleanup ปิดกล้องเอง)
  - แสดง loading `"กำลังโหลดโมเดล..."` ระหว่างรอ `getPoseLandmarker()`; error จาก loader → ข้อความ `"โหลดโมเดลไม่สำเร็จ"` + ปุ่ม reload
- [ ] **Step 2: Register** — `registry.ts`: `VISUAL_GAMES.mosquito = { slug: "mosquito", minChildren: 1, maxChildren: 1, load: () => import("./mosquito/MosquitoGame") };`
- [ ] **Step 3: Verify** — `npm run build` ผ่าน; `npm run test` ผ่าน; ทดสอบมือ `/play/mosquito` (เลือกเด็ก → กล้องติด → ยุงโผล่ทุก 2 วิ → ขยับมือตี → จบ 60 วิ → บันทึก → หน้า `/children/[id]` มี play + คะแนนทักษะเพิ่ม)
- [ ] **Step 4: Commit** (`feat: add mosquito minigame`)

---

### Task 8: Wall game component + register

**Files:**
- Create: `src/games/wall/WallGame.tsx`
- Modify: `src/games/registry.ts` (เพิ่ม `wall`)

**Interfaces:**
- Consumes: `useCamera`, `getPoseLandmarker`, `poseJoints`, engine ของ Task 4
- Produces: registry entry `wall` (min 1, max 1)

- [ ] **Step 1: Implement** (`"use client"`)
  - loop เดียวกับ Task 7: `pose.detectForVideo` → `joints = poseJoints(landmarks)`; `tickWall(state, now, joints)`; วาดพื้นหลังกล้อง mirrored, วาด skeleton: จุดทุก joint + เส้น `BONES = [[11,12],[12,24],[24,23],[23,11],[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[27,31],[24,26],[26,28],[28,32]]` (index ใน array `poseJoints` เทียบเป็น id map: ใช้ `Map<id, Point>` จาก `POSE_JOINT_IDS`), วาดวัตถุ: `point` → `"⭐"`, `damage` → `"✖"` สีแดง (font 44px), HUD: `คะแนน: {score}`, หัวใจ `"❤️".repeat(hearts)`, เวลาเหลือ
  - `finished` → `onFinish({ entries: [{ childId: children[0].childId, score: state.score }], timeSpent: Math.min(60, Math.round((now - startAt)/1000)) })`
  - effect events `"damage"` → flash แดง 150 ms (state หรือ ref + วาดใน canvas), `"point"` → flash เขียว (ไม่บังคับ)
- [ ] **Step 2: Register** — `VISUAL_GAMES.wall = { slug: "wall", minChildren: 1, maxChildren: 1, load: () => import("./wall/WallGame") };`
- [ ] **Step 3: Verify** — build + test ผ่าน; มือ: เล่นจนหัวใจหมด → จบ + บันทึกคะแนนถูก
- [ ] **Step 4: Commit** (`feat: add wall minigame`)

---

### Task 9: home game cards → play link + PWA manifest

**Files:**
- Modify: `src/app/(app)/page.tsx`
- Create: `src/app/manifest.ts`
- Test: none (build verify)

- [ ] **Step 1: home** — การ์ดเกมแต่ละใบ: ถ้า `getVisualGame(game.slug)` มี → `<Link href={`/play/${game.slug}`} className="...">เล่น</Link>`; ไม่งั้นแสดง `<span className="text-sm text-zinc-500">เร็ว ๆ นี้</span>`
- [ ] **Step 2: manifest** — `src/app/manifest.ts`:
```ts
import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "MoveMunFunFresh", short_name: "MMFF", description: "มินิเกมออกกำลังกายสำหรับเด็ก", start_url: "/", display: "standalone", background_color: "#ffffff", theme_color: "#171717" };
}
```
- [ ] **Step 3: Verify** — `npm run build` ผ่าน; `npm run test` ผ่าน
- [ ] **Step 4: Commit** (`feat: link playable games from home and add PWA manifest`)
