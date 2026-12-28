# mmff-web Games AI Implementation Plan (แผน 3/3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เพิ่ม 2 เกมที่ใช้ AI เชิงตรวจจับเฉพาะทาง — **เงาสัตว์** (`hand_made`: HandLandmarker + ONNX classifier ของสัตว์ 8 ตัว) และ **Quiz Arena** (`quiz_arena`: ObjectDetector บุคคล + tracker ID 1..N + คำถามจริง/เท็จเดินซ้าย-ขวา) — ต่อจาก PlayFlow/registry ที่มากับแผน 2

**Architecture:** ใช้ PlayFlow + registry เดิม (แผน 2) — เพิ่ม loader (HandLandmarker/ObjectDetector), pure modules (`yolo.ts` decode เอาต์พุต YOLOv8/11, `silhouette.ts` hand bbox, `tracker.ts` IoU tracker, `quiz/engine.ts`, `shadow/engine.ts`), runtime ONNX (`shadowModel.ts`) และ client component 2 เกม; คำถาม Quiz จากตาราง `QuizQuestion` ส่งเข้า PlayFlow → GameProps

**Tech Stack (เพิ่มจากแผน 2):** `onnxruntime-web` (wasm, numThreads 1 — ไม่ต้องมี COOP/COEP), MediaPipe `HandLandmarker` (2 มือ) + `ObjectDetector` (EfficientDet-Lite0 int8, class `person`), ONNX โมเดลเงาสัตว์ 8 ตัว (yolo11s single-class → ONNX int8, self-host ใน `public/models/shadow/`)

**Spec:** `docs/superpowers/specs/2026-12-27-mmff-web-design.md` · **ต้องทำแผน 2 เสร็จก่อน**

## Global Constraints

- Node 20/22, npm; TypeScript strict ห้าม `any`; UI ไทยทั้งหมด; label ทักษะ `["Upper Body","Lower Body","Agility","Flexibility","Hand-Eye"]`
- ภาพจากกล้อง/landmark/ผล classify **ไม่ออกจากเครื่อง** — ส่งขึ้น server แค่ `{ slug, entries, timeSpent }` ผ่าน `recordPlayAction` (มี ownership check อยู่แล้ว)
- โมเดล/wasm/image ทั้งหมด self-host ใน `public/` — ห้ามใช้ CDN ตอนเล่น; import `@mediapipe/tasks-vision`/`onnxruntime-web` เฉพาะใน client component/hook (dynamic import)
- engine/tracker/yolo decode ต้อง pure (รับ `now`/`rng` เป็นพารามิเตอร์; ห้าม `Date.now()`/`Math.random()` ข้างใน)
- ชื่อ/slug สัตว์คงตามไฟล์เดิม 8 ตัว: `rabbit, elephent, snail, dog, deer, cow, crab, bird` (สะกด `elephent` ตามของเดิม)
- `build` = `node scripts/copy-vision-assets.mjs && prisma migrate deploy && next build`

## Review Focus

1. **ONNX decode ถูกต้อง**: YOLO output `[1, 5, N]` → ช่อง class-score คือ index `4*N + i` (ไม่ใช่ `output[i*5+4]`); คืนค่าสูงสุด; เทสต์ synthetic array ยืนยัน
2. **Tracker**: ID 1..max คงที่ข้ามเฟรม, จับคู่ด้วย IoU ≥ 0.3 แบบ greedy, คืน ID ที่ว่างต่ำสุดเมื่อหลุดเกิน 2 วิ, ไม่เกิน maxTracks, ไม่ mutate input
3. **Quiz fairness**: ตัดสินคำตอบจาก "ตำแหน่งล่าสุดของ track ที่มีอยู่ตอนจบคำถาม" เท่านั้น (ไม่มีตำแหน่ง → ไม่ได้คะแนน), ซ้าย = จริง ขวา = เท็จ **ในมุมมองภาพกระจก (mirrored)**, เด็กคนที่ i (ตามลำดับเลือก) ↔ track ID i+1
4. **Shadow hold**: confidence ≥ 0.70 ต่อเนื่อง 1.5 วิ ถึงนับสำเร็จ; ต่ำกว่าโหลด hold รีเซ็ต; ช่วงพัก 1 วิหลังสำเร็จไม่สะสม hold; สัตว์ใหม่ไม่ซ้ำตัวเดิม
5. **Client-only + cleanup**: build ผ่านโดยไม่มี server import ของ `onnxruntime-web`; ORT wasm paths = `/ort/`, numThreads = 1; กล้อง/loop ถูก cleanup ตอนออกจากหน้า

---

### Task 1: onnxruntime-web + ORT wasm + shadow ONNX models + animal images

**Files:**
- Create: `scripts/calib/build_calib.py`, `scripts/convert-shadow-models.sh`, `public/models/shadow/{rabbit,elephent,snail,dog,deer,cow,crab,bird}.onnx`, `public/images/animals/{...same 8}.png`
- Modify: `scripts/copy-vision-assets.mjs` (copy ORT wasm → `public/ort/`), `package.json` (`onnxruntime-web`), `.gitignore` (`/public/ort/`), `README.md` (provenance + วิธีสร้างใหม่ + fallback)

**Interfaces:**
- Produces: `public/ort/ort-wasm*.{mjs,wasm}` (คัดลอกจาก `node_modules/onnxruntime-web/dist/`), `public/models/shadow/<animal>.onnx` (int8, ~9–10 MB/ไฟล์, commit), `public/images/animals/<animal>.png` (จาก `../MoveMunFunFresh/python_handmade/img_unity/<animal>.png`, commit)

- [ ] **Step 1: deps + copy ORT wasm** — `npm i onnxruntime-web`; ขยาย `scripts/copy-vision-assets.mjs`: glob `node_modules/onnxruntime-web/dist/ort-wasm*` (`readdirSync` + filter `.mjs`/`.wasm`) → คัดลอกเข้า `public/ort/` (สร้างโฟลเดอร์ถ้ายังไม่มี); `.gitignore` เพิ่ม `/public/ort/`
- [ ] **Step 2: calibration set ( silhouettes สังเคราะห์ )** — `scripts/calib/build_calib.py` (ใช้ `uv run --with pillow --with numpy python scripts/calib/build_calib.py`): สร้าง `scripts/calib/images/cal_000.png` … ~64 รูป ขนาด 640×640 พื้นดำ + วงรี/หลายเหลี่ยมสีขาวสุ่ม (เลียนแบบเงามือ, seed คงที่) + `scripts/calib/labels/cal_*.txt` ว่าง + `scripts/calib/calib.yaml` — **เขียนด้วย script โดยใส่ `path:` เป็น absolute path** (`Path("scripts/calib").resolve()` — ultralytics หา relative path จาก datasets_dir ไม่ใช่ cwd):
  ```yaml
  path: <absolute path ของ scripts/calib>
  train: images
  val: images
  names:
    0: shadow
  ```
  (ไม่ commit โฟลเดอร์ `scripts/calib/images`, `labels`, `calib.yaml` — ใส่ `.gitignore`; commit เฉพาะ `build_calib.py`)
- [ ] **Step 3: convert 8 models** — `scripts/convert-shadow-models.sh`:
  ```bash
  #!/usr/bin/env bash
  set -euo pipefail
  SRC="../MoveMunFunFresh/python_handmade/model"
  OUT="public/models/shadow"; mkdir -p "$OUT"
  for a in rabbit elephent snail dog deer cow crab bird; do
    TMP=$(mktemp -d); cp "$SRC/$a.pt" "$TMP/"
    uv run --python 3.12 --with ultralytics yolo export model="$TMP/$a.pt" format=onnx imgsz=640 int8=True data=scripts/calib/calib.yaml opset=12 simplify=True
    cp "$TMP/$a.onnx" "$OUT/$a.onnx"; rm -rf "$TMP"
  done
  ```
  รันจาก repo root (ต้องมี network; ดาวน์โหลด torch/ultralytics ครั้งแรก) — ถ้า `int8=True` ใช้ไม่ได้กับ ultralytics เวอร์ชันที่ติดตั้ง ให้ตรวจ `yolo export --help`; **fallback**: export `int8=False` (FP32 ~38MB/ไฟล์) แล้วบันทึกเหตุผลใน README — ห้ามข้ามไฟล์ใดไฟล์หนึ่ง
  คัดลอกภาพสัตว์: `mkdir -p public/images/animals && cp ../MoveMunFunFresh/python_handmade/img_unity/*.png public/images/animals/`
- [ ] **Step 4: Verify** — `ls -lh public/models/shadow` เห็น 8 ไฟล์ (≤ ~15MB/ไฟล์); `node -e` ตรวจไฟล์เป็น ONNX (ขึ้นต้นด้วย protobuf ไม่ใช่ HTML); `npm run build` ผ่าน (ยังไม่มีใคร import)
- [ ] **Step 5: Commit** (`feat: add shadow ONNX models, animal images and onnxruntime wasm`)

---

### Task 2: vision — hand/object loaders, yolo decode, silhouette box, tracker (tests first)

**Files:**
- Modify: `src/lib/vision/loader.ts`
- Create: `src/lib/vision/yolo.ts`, `src/lib/vision/silhouette.ts`, `src/lib/vision/tracker.ts`
- Test: `tests/yolo.test.ts`, `tests/silhouette.test.ts`, `tests/tracker.test.ts`

**Interfaces:**
- Produces (`loader.ts` เพิ่ม — cache promise แบบเดียวกับ `getPoseLandmarker`, GPU→CPU fallback, reset cache เมื่อ error):
  - `getHandLandmarker(): Promise<HandLandmarker>` — `/models/hand_landmarker.task`, `runningMode: "VIDEO"`, `numHands: 2`
  - `getObjectDetector(): Promise<ObjectDetector>` — `/models/efficientdet_lite0.tflite`, `runningMode: "VIDEO"`, `scoreThreshold: 0.4`, `categoryAllowlist: ["person"]`
- Produces (`yolo.ts`):
  - `SHADOW_INPUT = 640`
  - `shadowMaxScore(output: Float32Array): number` — `n = Math.floor(output.length / 5)`; max ของ `output[4*n + i]` (ช่อง class score ของ YOLOv8/11 `[1,5,N]`), เริ่มที่ 0
  - `letterbox(srcW: number, srcH: number, size = SHADOW_INPUT): { scale: number; dx: number; dy: number }` — `scale = size / Math.max(srcW, srcH)`; `dx = (size - srcW*scale)/2`; `dy = (size - srcH*scale)/2`
- Produces (`silhouette.ts`):
  - `type Box = { x: number; y: number; w: number; h: number }` (normalized, x/y = มุมซ้ายบน)
  - `handBox(landmarks: { x: number; y: number }[], padRatio = 0.15): Box` — min/max ของ landmark, pad = `max(w,h) * padRatio`, clamp ให้อยู่ใน 0..1 (x,y ≥ 0, x+w ≤ 1 ฯลฯ; กว้าง/สูงขั้นต่ำ 0.01)
  - `boxToPixels(box: Box, w: number, h: number): { x: number; y: number; w: number; h: number }` (ปัดเป็น int ภายในขอบภาพ)
- Produces (`tracker.ts`):
  - `iou(a: Box, b: Box): number`
  - `type Track = { id: number; box: Box }`
  - `class Tracker { constructor(maxTracks: number, maxAgeMs = 2000, minIou = 0.3); update(boxes: Box[], now: number): Track[] }` — จับคู่ box→track เดิมแบบ greedy ตาม IoU สูงสุด (≥ minIou, ใช้ได้ครั้งละ واحدة), box ที่ไม่จับคู่ได้ id ว่างต่ำสุดในช่วง 1..maxTracks (ไม่พอ → ข้าม), track ที่ไม่เห็นนานเกิน `maxAgeMs` หมดอายุ, คืน tracks เรียงตาม id, ห้าม mutate input

- [ ] **Step 1: เขียนเทสต์**
```ts
// tests/yolo.test.ts
import { describe, it, expect } from "vitest";
import { shadowMaxScore, letterbox, SHADOW_INPUT } from "@/lib/vision/yolo";
it("reads class-score channel [4*N + i] of [1,5,N] output", () => {
  const out = new Float32Array(5 * 3); // channels: 0-3 bbox, 4 class
  out.set([0.1, 0.8, 0.2], 4 * 3);
  expect(shadowMaxScore(out)).toBeCloseTo(0.8);
  expect(shadowMaxScore(new Float32Array(15))).toBe(0);
});
it("letterbox 640x480 -> scale 1, dy 80", () => {
  expect(letterbox(640, 480)).toEqual({ scale: 1, dx: 0, dy: 80 });
  expect(letterbox(320, 640)).toEqual({ scale: 1, dx: 160, dy: 0 });
  expect(SHADOW_INPUT).toBe(640);
});
```
```ts
// tests/silhouette.test.ts
import { describe, it, expect } from "vitest";
import { handBox, boxToPixels } from "@/lib/vision/silhouette";
it("pads bounding box by ratio of the larger side and clamps", () => {
  const lm = [{ x: 0.2, y: 0.3 }, { x: 0.4, y: 0.5 }];
  const b = handBox(lm, 0.15);
  expect(b.x).toBeCloseTo(0.17); expect(b.y).toBeCloseTo(0.27);
  expect(b.w).toBeCloseTo(0.26); expect(b.h).toBeCloseTo(0.26);
  const edge = handBox([{ x: 0, y: 0 }, { x: 0.05, y: 0.05 }], 0.15);
  expect(edge.x).toBe(0); expect(edge.y).toBe(0);
  expect(edge.x + edge.w).toBeLessThanOrEqual(1); expect(edge.y + edge.h).toBeLessThanOrEqual(1);
});
it("boxToPixels clamps to image bounds", () => {
  expect(boxToPixels({ x: 0.25, y: 0.5, w: 0.5, h: 0.5 }, 640, 480)).toEqual({ x: 160, y: 240, w: 320, h: 240 });
  expect(boxToPixels({ x: -0.1, y: -0.1, w: 1.5, h: 1.5 }, 640, 480)).toEqual({ x: 0, y: 0, w: 640, h: 480 });
});
```
```ts
// tests/tracker.test.ts
import { describe, it, expect } from "vitest";
import { Tracker, iou } from "@/lib/vision/tracker";
const A = { x: 0.1, y: 0.1, w: 0.2, h: 0.3 };
const B = { x: 0.6, y: 0.1, w: 0.2, h: 0.3 };
const move = (b: typeof A, dx: number) => ({ ...b, x: b.x + dx });
it("iou identical=1 / disjoint=0", () => {
  expect(iou(A, A)).toBeCloseTo(1);
  expect(iou(A, B)).toBe(0);
});
it("assigns ids 1..N and keeps them across frames", () => {
  const t = new Tracker(3);
  expect(t.update([A, B], 0).map((x) => x.id)).toEqual([1, 2]);
  const next = t.update([move(B, 0.01), move(A, 0.01)], 100); // order swapped
  expect(next.find((x) => x.id === 1)?.box.x).toBeCloseTo(0.11);
  expect(next.find((x) => x.id === 2)?.box.x).toBeCloseTo(0.61);
});
it("expires unseen tracks after maxAge and reuses lowest free id", () => {
  const t = new Tracker(3);
  expect(t.update([A], 0).map((x) => x.id)).toEqual([1]);
  expect(t.update([B], 500).map((x) => x.id)).toEqual([1, 2]); // id 1 still alive (unseen 500 ms), id 2 = B
  expect(t.update([], 2600)).toEqual([]); // both expired (> 2000 ms)
  expect(t.update([B], 2700).map((x) => x.id)).toEqual([1]); // lowest free id reused
});
it("caps at maxTracks and ignores extra boxes", () => {
  const t = new Tracker(2);
  const r = t.update([A, B, { x: 0.7, y: 0.6, w: 0.1, h: 0.1 }], 0);
  expect(r.map((x) => x.id)).toEqual([1, 2]);
});
```
**กฎ tracker**: `update` คืน track ทั้งหมดที่ยังไม่หมดอายุ (รวม track เดิมที่ไม่ถูก match ในเฟรมนี้จนกว่าจะเกิน `maxAgeMs`) เรียงตาม id
- [ ] **Step 2: Run** `npm run test` → FAIL
- [ ] **Step 3: Implement** ตาม Interfaces
- [ ] **Step 4: Run** `npm run test` → PASS; `npx tsc --noEmit` ผ่าน
- [ ] **Step 5: Commit** (`feat: add yolo decode, silhouette boxes, iou tracker and vision loaders`)

---

### Task 3: pure engines — Quiz + Shadow (tests first)

**Files:**
- Create: `src/games/quiz/engine.ts`, `src/games/shadow/engine.ts`
- Test: `tests/quiz-engine.test.ts`, `tests/shadow-engine.test.ts`

**Interfaces:**
- Produces (`quiz/engine.ts`):
  ```ts
  export const QUIZ_ROUND_MS = 60_000;
  export const QUIZ_QUESTION_MS = 10_000;
  export const QUIZ_SLOTS = 6;
  export type QuizQuestion = { text: string; answer: boolean };
  export type QuizSide = "left" | "right";
  export type QuizState = { now: number; endsAt: number; questionIndex: number; questionEndsAt: number; order: number[]; scores: Record<number, number>; finished: boolean };
  export function sideForX(mirroredX: number): QuizSide; // < 0.5 → "left" (จริง) else "right" (เท็จ)
  export function judgedCorrect(side: QuizSide, answer: boolean): boolean; // (side === "left") === answer
  export function buildOrder(questionCount: number, slots: number, rng?: () => number): number[]; // สุ่มแบบ Fisher–Yates ต่อชุด, ไม่ให้ข้อติดกันซ้ำ (ข้ามขอบชุด)
  export function createQuizState(now: number, questions: QuizQuestion[], rng?: () => number): QuizState;
  export function tickQuiz(state: QuizState, now: number, positions: Record<number, QuizSide>, questions: QuizQuestion[], maxKids: number): { state: QuizState; results: { questionIndex: number; correctIds: number[] } | null; finished: boolean };
  ```
  `tickQuiz`: ถ้า `now >= state.questionEndsAt && !state.finished`: ประเมินข้อ `order[questionIndex]` — `correctIds` = id ใน 1..maxKids ที่ `positions[id]` มีค่า และ `judgedCorrect(positions[id], answer)`; `scores[id]++`; คืน `results`; `questionIndex++`; `questionEndsAt += QUIZ_QUESTION_MS`; `finished = now >= endsAt || questionIndex >= order.length` (ถ้า finished แล้ว tick ถัดไปไม่ประเมินซ้ำ) — ห้าม mutate state เดิม
- Produces (`shadow/engine.ts`):
  ```ts
  export const SHADOW_ROUND_MS = 60_000;
  export const SHADOW_HOLD_MS = 1_500;
  export const SHADOW_NEXT_MS = 1_000;
  export const SHADOW_CONFIDENCE = 0.7;
  export type ShadowState = { now: number; endsAt: number; target: string; prevTarget: string | null; holdMs: number; score: number; freeAt: number; finished: boolean };
  export function pickAnimal(animals: readonly string[], prev: string | null, rng?: () => number): string; // สุ่มจาก animals, ถ้าได้ตัวเดิมกับ prev ให้หยิบตัวถัดไป (mod)
  export function createShadowState(now: number, animals: readonly string[], rng?: () => number): ShadowState;
  export function tickShadow(state: ShadowState, now: number, confidence: number): { state: ShadowState; success: boolean; finished: boolean };
  ```
  `tickShadow`: `finished = now >= state.endsAt`; ถ้า finished → คืน state เดิม (now อัปเดต) success=false; ถ้า `now < state.freeAt` → แค่ `now = now` (ไม่สะสม hold); ไม่งั้น `dt = Math.max(0, now - state.now)`; ถ้า `confidence >= SHADOW_CONFIDENCE`: `holdMs += dt`; ถ้า `holdMs >= SHADOW_HOLD_MS` → `score++`, `success = true`, `prevTarget = target`, `target = pickAnimal(animals, target, rng)`, `holdMs = 0`, `freeAt = now + SHADOW_NEXT_MS`; ไม่งั้น `holdMs = 0`; คืน state ใหม่

- [ ] **Step 1: เขียนเทสต์**
```ts
// tests/quiz-engine.test.ts
import { describe, it, expect } from "vitest";
import { sideForX, judgedCorrect, buildOrder, createQuizState, tickQuiz, QUIZ_QUESTION_MS, QUIZ_ROUND_MS } from "@/games/quiz/engine";
const Q = [{ text: "T1", answer: true }, { text: "T2", answer: false }, { text: "T3", answer: true }, { text: "T4", answer: false }];
const rng = () => 0; // deterministic Fisher-Yates
it("side + judging", () => {
  expect(sideForX(0.49)).toBe("left");
  expect(sideForX(0.5)).toBe("right");
  expect(judgedCorrect("left", true)).toBe(true);
  expect(judgedCorrect("right", true)).toBe(false);
  expect(judgedCorrect("right", false)).toBe(true);
});
it("buildOrder: 6 slots, valid indices, no consecutive repeats", () => {
  const order = buildOrder(4, 6, rng);
  expect(order).toHaveLength(6);
  expect(order.every((i) => i >= 0 && i < 4)).toBe(true);
  for (let i = 1; i < order.length; i++) expect(order[i]).not.toBe(order[i - 1]);
});
it("evaluates at question end from last positions only", () => {
  const s = createQuizState(0, Q, rng);
  const atEnd = QUIZ_QUESTION_MS;
  const q = Q[s.order[0]];
  const pos = { 1: "left", 2: "right" } as const;
  const r = tickQuiz(s, atEnd, pos, Q, 3);
  const expectCorrect = [judgedCorrect("left", q.answer) ? 1 : -1, judgedCorrect("right", q.answer) ? 2 : -1].filter((x) => x > 0);
  expect(r.results).toEqual({ questionIndex: 0, correctIds: expectCorrect });
  expect(r.state.questionIndex).toBe(1);
  expect(r.state.scores[1] ?? 0).toBe(judgedCorrect("left", q.answer) ? 1 : 0);
  expect(r.state.scores[3] ?? 0).toBe(0); // no position -> no score
  // same tick again -> no double evaluation
  expect(tickQuiz(r.state, atEnd + 1, pos, Q, 3).results).toBeNull();
});
it("finishes at round end", () => {
  const s = createQuizState(0, Q, rng);
  const r = tickQuiz(s, QUIZ_ROUND_MS + 1, {}, Q, 3);
  expect(r.finished).toBe(true);
});
```
```ts
// tests/shadow-engine.test.ts
import { describe, it, expect } from "vitest";
import { createShadowState, tickShadow, pickAnimal, SHADOW_HOLD_MS, SHADOW_NEXT_MS, SHADOW_ROUND_MS } from "@/games/shadow/engine";
const A = ["rabbit", "dog", "cow"] as const;
it("pickAnimal never repeats prev", () => {
  expect(pickAnimal(A, "rabbit", () => 0)).toBe("dog");
  expect(pickAnimal(A, null, () => 0)).toBe("rabbit");
});
it("holding confidence for 1.5s succeeds then waits 1s before accumulating again", () => {
  let s = createShadowState(0, A, () => 0); // target rabbit
  let r = tickShadow(s, 500, 0.8); s = r.state;
  expect(r.success).toBe(false);
  expect(s.holdMs).toBe(500);
  r = tickShadow(s, 1000, 0.8); s = r.state;
  expect(r.success).toBe(false);
  r = tickShadow(s, 1500, 0.8); s = r.state;
  expect(r.success).toBe(true);
  expect(r.state.score).toBe(1);
  expect(r.state.target).not.toBe("rabbit");
  expect(r.state.freeAt).toBe(1500 + SHADOW_NEXT_MS);
  // during wait window no accumulation
  r = tickShadow(s, 2000, 0.9); s = r.state;
  expect(s.holdMs).toBe(0); expect(r.success).toBe(false);
});
it("low confidence resets hold", () => {
  let s = createShadowState(0, A, () => 0);
  s = tickShadow(s, 500, 0.8).state;
  s = tickShadow(s, 700, 0.3).state;
  expect(s.holdMs).toBe(0);
});
it("finishes at round end and does not score after", () => {
  const s = createShadowState(0, A, () => 0);
  const r = tickShadow(s, SHADOW_ROUND_MS, 1);
  expect(r.finished).toBe(true);
  expect(r.success).toBe(false);
  expect(r.state.score).toBe(0);
  expect(SHADOW_HOLD_MS).toBe(1500);
});
```
- [ ] **Step 2: Run** `npm run test` → FAIL
- [ ] **Step 3: Implement** ตาม Interfaces
- [ ] **Step 4: Run** `npm run test` → PASS
- [ ] **Step 5: Commit** (`feat: add quiz arena and hand shadow engines`)

---

### Task 4: ONNX shadow model runtime (`src/lib/vision/shadowModel.ts`)

**Files:**
- Create: `src/lib/vision/shadowModel.ts`

**Interfaces:**
- Produces (client-only module — import จาก client component เท่านั้น):
  ```ts
  import type { InferenceSession } from "onnxruntime-web";
  export const SHADOW_ANIMALS = ["rabbit", "elephent", "snail", "dog", "deer", "cow", "crab", "bird"] as const;
  export const SHADOW_ANIMAL_NAMES: Record<string, string>; // rabbit→"กระต่าย", elephent→"ช้าง", snail→"หอยทาก", dog→"หมา", deer→"กวาง", cow→"วัว", crab→"ปู", bird→"นก"
  export function getShadowSession(animal: string): Promise<InferenceSession>;
  export async function runShadow(session: InferenceSession, silhouette: HTMLCanvasElement): Promise<number>;
  ```
- รายละเอียด:
  - `getShadowSession`: ครั้งแรกตั้ง `ort.env.wasm.wasmPaths = "/ort/"`, `ort.env.wasm.numThreads = 1`; `const ort = await import("onnxruntime-web")`; cache `Map<string, Promise<InferenceSession>>`; `InferenceSession.create("/models/shadow/" + animal + ".onnx", { executionProviders: ["wasm"] })`; error → ลบออกจาก cache แล้ว throw
  - `runShadow`: สร้าง `<canvas>` 640×640 (offscreen/persistent ใน module), เติมดำ, `letterbox(source.width, source.height)` → `ctx.drawImage(silhouette, dx, dy, w*scale, h*scale)`; `getImageData(0,0,640,640)`; สร้าง Float32Array `3*640*640` แบบ CHW normalize `/255` (r=g=b ใช้ช่อง red เดียว); `session.run({ [session.inputNames[0]]: new ort.Tensor("float32", data, [1,3,640,640]) })`; `const out = result[session.outputNames[0]].data as Float32Array` → `shadowMaxScore(out)`

- [ ] **Step 1: Implement** ตาม Interfaces
- [ ] **Step 2: Verify** — `npx tsc --noEmit` ผ่าน; `npm run build` ผ่าน (ไม่มี server import)
- [ ] **Step 3: Commit** (`feat: add onnxruntime shadow classifier runtime`)

---

### Task 5: ShadowGame component + register `hand_made`

**Files:**
- Create: `src/games/shadow/ShadowGame.tsx`
- Modify: `src/games/registry.ts` (เพิ่ม `hand_made`)

**Interfaces:**
- Consumes: `useCamera`, `getHandLandmarker`, `handBox`/`boxToPixels`, `createShadowState`/`tickShadow`/`SHADOW_ANIMALS`, `getShadowSession`/`runShadow`/`SHADOW_ANIMAL_NAMES`, `GameProps`
- Produces: `VISUAL_GAMES.hand_made = { slug: "hand_made", minChildren: 1, maxChildren: 1, load: () => import("./shadow/ShadowGame") }`

- [ ] **Step 1: Implement** (`"use client"`)
  - canvas 640×480 + `<video className="hidden">`; error กล้อง → ข้อความไทย + ปุ่ม `"ลองเปิดกล้องใหม่"` (reload)
  - state/refs: `shadow = createShadowState(performance.now(), SHADOW_ANIMALS, rng)`; silhouette canvas 640×480 (offscreen, `willReadFrequently: true`); session cache ต่อ animal (`getShadowSession(target)` เมื่อ target เปลี่ยน — แสดง `"กำลังโหลดโมเดล..."` ระหว่างรอ, error → ข้อความ `"โหลดโมเดลไม่สำเร็จ"`); `confidenceRef` อัปเดตทุก ~200 ms (ไม่ใช่ทุกเฟรม)
  - frame loop (rAF/video callback, dt clamp 100 ms):
    1. `const lm = hand.detectForVideo(video, ts)` (เฉพาะเมื่อ video ready)
    2. วาดภาพเงา: เคลียร์ silhouette เป็นดำ; สำหรับแต่ละมือ (สูงสุด 2): `px = boxToPixels(handBox(lm.landmarks), 640, 480)`; วาด video ลง silhouette เฉพาะบริเวณ `px` แบบ **mirror** (`ctx.save(); ctx.translate(640,0); ctx.scale(-1,1);` วาด video เต็มแล้ว clip? — วิธีที่ง่าย: วาด video เต็ม mirrored ลง temp canvas 640×480 ทุกเฟรม แล้ว `drawImage(temp, px.x, px.y, px.w, px.h, px.x, px.y, px.w, px.h)`; `getImageData(px)` → pixel luminance `0.299r+0.587g+0.114b < 70` → ขาว (255,255,255,255) ไม่งั้นดำ; putImageData)
    3. ถ้า `now >= nextInferAt` และ session ของ target พร้อม: `confidenceRef = await runShadow(session, silhouetteCanvas)`; `nextInferAt = now + 200`
    4. `tickShadow(state, now, confidenceRef)` → success: flash เขียว + `"ถูกต้อง! +1"` 800 ms; finished → `onFinish({ entries: [{ childId: children[0].childId, score: state.score }], timeSpent: 60 })` ครั้งเดียว
    5. วาด: video mirrored; รูปสัตว์เป้าหมาย (`<img src={"/images/animals/" + target + ".png"}>` — ใช้ `<Image>` ของ next หรือ `<img>` ปกติ, object-contain, กรอบขาวมุมบนกลาง) + ชื่อไทย + `คะแนน: {score}` + เวลาเหลือ + แถบ hold (`holdMs / 1500` สีเขียว) + ภาพ silhouette ย่อมุมขวาล่าง
- [ ] **Step 2: Register** — `VISUAL_GAMES.hand_made = { slug: "hand_made", minChildren: 1, maxChildren: 1, load: () => import("./shadow/ShadowGame") };`
- [ ] **Step 3: Verify** — `npm run build`; `npm run test`; ทดสอบมือ `/play/hand_made`: เลือกเด็ก → กล้อง + รูปกระต่าย + ทำเงามือ → confidence ขึ้น ≥ 70% ค้าง 1.5 วิ → ได้แต้ม → สัตว์เปลี่ยน → จบ 60 วิ → บันทึก (ดู `/children/[id]`)
- [ ] **Step 4: Commit** (`feat: add hand shadow minigame`)

---

### Task 6: QuizArena component + questions plumbing + register `quiz_arena`

**Files:**
- Create: `src/lib/quiz.ts`, `src/games/quiz/QuizArenaGame.tsx`
- Modify: `src/games/types.ts` (`GameProps` + `questions?: { text: string; answer: boolean }[]`), `src/components/play/PlayFlow.tsx` (รับ/ส่ง `questions` ต่อ), `src/app/(app)/play/[slug]/page.tsx` (โหลดคำถามส่งเข้า PlayFlow), `src/games/registry.ts` (เพิ่ม `quiz_arena`), `README.md` (ส่วน AI assets)

**Interfaces:**
- Produces (`src/lib/quiz.ts`): `listQuizQuestions(): Promise<{ text: string; answer: boolean }[]>` — `prisma.quizQuestion.findMany({ orderBy: { id: "asc" }, select: { text: true, answer: true } })`
- Produces (`types.ts`):
  ```ts
  export type QuizQuestionData = { text: string; answer: boolean };
  export type GameProps = { children: GameChild[]; questions?: QuizQuestionData[]; onFinish: (result: GameResult) => void };
  ```
- Produces (`PlayFlow`): props `{ slug; gameName; children; questions?: QuizQuestionData[] }` — ส่ง `<Component children={selected} questions={questions} onFinish={handleFinish} />`
- Produces (`page.tsx`): `const questions = await listQuizQuestions();` → `<PlayFlow ... questions={questions} />`
- Produces: `VISUAL_GAMES.quiz_arena = { slug: "quiz_arena", minChildren: 2, maxChildren: 3, load: () => import("./quiz/QuizArenaGame") }`

- [ ] **Step 1: Implement `QuizArenaGame`** (`"use client"`)
  - ต้องมี `questions` อย่างน้อย 1 ข้อ ไม่งั้นแสดง `"ยังไม่มีคำถามในระบบ"`; canvas 640×480; `ObjectDetector` + `new Tracker(maxKids = children.length)`; `quiz = createQuizState(performance.now(), questions, rng)`
  - frame loop: ทุกเฟรม: `const det = detector.detectForVideo(video, ts)` (จำกัดทุก ~100 ms ก็ได้); แปลง detections → boxes normalized: `x = d.boundingBox.originX / video.videoWidth` ฯลฯ filter category `person`; `const tracks = tracker.update(boxes, ts)`; `positions = {}`: สำหรับ track แต่ละตัว `centerMirrored = 1 - (track.box.x + track.box.w / 2)`; `positions[track.id] = sideForX(centerMirrored)` (เก็บเป็นตำแหน่งล่าสุดต่อ id ใน ref เพื่อส่งให้ `tickQuiz` แม้เฟรมนั้นไม่มี detect)
  - `const { state, results, finished } = tickQuiz(quiz, ts, lastPositionsRef.current, questions, maxKids)`; ถ้า `results` → `feedback = { correctIds: Set(results.correctIds), until: ts + 1500 }`; ถ้า finished → `onFinish({ entries: children.map((c, i) => ({ childId: c.childId, score: state.scores[i + 1] ?? 0 })), timeSpent: 60 })` ครั้งเดียว
  - วาด: video mirrored; กรอบ track (mirrored rect: `x' = 640 - (box.x + box.w) * 640`) + ป้าย `"{id} {children[id-1]?.nickname}"` + สีเขียว/แดงตาม feedback; คำถามปัจจุบัน `questions[state.order[state.questionIndex]]?.text` ตัวใหญ่กลางบน + เวลาเหลือ; แถวล่าง: `"{nickname}: {score}"` ต่อคน (คีย์ `id = i+1`); feedback overlay ✅/❌ 1.5 วิ
  - ป้ายก่อนเริ่ม: `"ยืนซ้าย = จริง, ขวา = เท็จ"` (แสดงตลอดเวลาเป็นแถบเล็ก)
- [ ] **Step 2: plumbing** — `types.ts`, `PlayFlow.tsx`, `page.tsx`, `registry.ts` ตาม Interfaces
- [ ] **Step 3: README** — เพิ่มหัวข้อ "AI assets": ที่มา (`../MoveMunFunFresh/python_handmade/model/*.pt` yolo11s single-class, `img_unity/*.png`), วิธีสร้าง ONNX ใหม่ (`scripts/convert-shadow-models.sh`), ขนาดไฟล์, หมายเหตุ fallback FP32, และเครื่องเล่นต้อง HTTPS
- [ ] **Step 4: Verify** — `npm run build`; `npm run test` (ทุกชุดผ่านรวมชุดเดิม); ทดสอบมือ `/play/quiz_arena`: เลือกเด็ก 2 คน → กล้องเห็น 2 กรอบ ID 1/2 → เดินซ้าย/ขวา → จบข้อได้คะแนนถูกคน → 60 วิ → บันทึก 2 play rows → `/children/[id]` เห็นทั้งสองคน
- [ ] **Step 5: Commit** (`feat: add quiz arena minigame with person tracking`)
