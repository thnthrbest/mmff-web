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
  it("column max lengths", () => {
    expect(registerSchema.safeParse({ ...reg, teacher_code: "x".repeat(20) }).success).toBe(true);
    expect(registerSchema.safeParse({ ...reg, teacher_code: "x".repeat(21) }).success).toBe(false);
    expect(registerSchema.safeParse({ ...reg, username: "x".repeat(50) }).success).toBe(true);
    expect(registerSchema.safeParse({ ...reg, username: "x".repeat(51) }).success).toBe(false);
    expect(registerSchema.safeParse({ ...reg, classroom: "x".repeat(10) }).success).toBe(true);
    expect(registerSchema.safeParse({ ...reg, classroom: "x".repeat(11) }).success).toBe(false);
  });
});
describe("gameSchema", () => {
  const game = { game_name: "ยุง", game_description: "ตบยุง", part1: 20, part2: 20, part3: 20, part4: 20, part5: 20 };
  it("accepts 0..100 ints", () => expect(gameSchema.safeParse(game).success).toBe(true));
  it("rejects -1 and 101", () => {
    expect(gameSchema.safeParse({ ...game, part1: -1 }).success).toBe(false);
    expect(gameSchema.safeParse({ ...game, part5: 101 }).success).toBe(false);
  });
  it("game_name max 50", () => {
    expect(gameSchema.safeParse({ ...game, game_name: "x".repeat(50) }).success).toBe(true);
    expect(gameSchema.safeParse({ ...game, game_name: "x".repeat(51) }).success).toBe(false);
  });
});
