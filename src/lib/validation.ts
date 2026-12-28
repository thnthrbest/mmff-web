import { z } from "zod";

export const childSchema = z.object({
  child_name: z.string().trim().min(1, "กรุณากรอกชื่อ-สกุล").max(50, "ชื่อ-สกุลไม่เกิน 50 ตัวอักษร"),
  child_nickname: z.string().trim().min(1, "กรุณากรอกชื่อเล่น").max(10, "ชื่อเล่นไม่เกิน 10 ตัวอักษร"),
  child_weight: z.coerce
    .number()
    .min(1, "น้ำหนักต้องอยู่ระหว่าง 1–100 กก.")
    .max(100, "น้ำหนักต้องอยู่ระหว่าง 1–100 กก."),
  child_height: z.coerce
    .number()
    .min(30, "ส่วนสูงต้องอยู่ระหว่าง 30–200 ซม.")
    .max(200, "ส่วนสูงต้องอยู่ระหว่าง 30–200 ซม."),
  child_age: z.coerce
    .number()
    .int("อายุต้องเป็นจำนวนเต็ม 1–99 ปี")
    .min(1, "อายุต้องเป็นจำนวนเต็ม 1–99 ปี")
    .max(99, "อายุต้องเป็นจำนวนเต็ม 1–99 ปี"),
});
export type ChildInput = z.infer<typeof childSchema>;

export const registerSchema = z.object({
  teacher_code: z.string().trim().min(1, "กรุณากรอกรหัสครู").max(20, "รหัสครูไม่เกิน 20 ตัวอักษร"),
  username: z.string().trim().min(1, "กรุณากรอกชื่อผู้ใช้").max(50, "ชื่อครูไม่เกิน 50 ตัวอักษร"),
  classroom: z.string().trim().min(1, "กรุณากรอกห้องเรียน").max(10, "ห้องเรียนไม่เกิน 10 ตัวอักษร"),
  password: z.string().min(6, "รหัสผ่าน 6–72 ตัวอักษร").max(72, "รหัสผ่าน 6–72 ตัวอักษร"),
});
export type RegisterInput = z.infer<typeof registerSchema>;

const partScore = z.coerce
  .number()
  .int("คะแนนต้องเป็นจำนวนเต็ม 0–100")
  .min(0, "คะแนนต้องอยู่ระหว่าง 0–100")
  .max(100, "คะแนนต้องอยู่ระหว่าง 0–100");

export const gameSchema = z.object({
  game_name: z.string().trim().min(1, "กรุณากรอกชื่อเกม").max(50, "ชื่อเกมไม่เกิน 50 ตัวอักษร"),
  game_description: z.string().trim(),
  part1: partScore,
  part2: partScore,
  part3: partScore,
  part4: partScore,
  part5: partScore,
});
export type GameInput = z.infer<typeof gameSchema>;
