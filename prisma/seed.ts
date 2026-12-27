import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { hashPassword } from "@/lib/passwords";
import { prisma } from "@/lib/prisma";

type SeedChild = {
  child_name: string;
  child_nickname: string;
  child_weight: number;
  child_height: number;
  child_age: number;
};

type SeedData = {
  teacher: { teacher_code: string; username: string; classroom: string; password: string };
  children: SeedChild[];
};

const GAMES = [
  { slug: "hand_made", game_name: "เงาสัตว์", game_description: "ทำเงามือให้ตรงกับภาพสัตว์ที่กำหนด" },
  { slug: "wall", game_name: "กำแพง", game_description: "ขยับตัวหลบสิ่งกีดขวางและเก็บแต้ม" },
  { slug: "quiz_arena", game_name: "Quiz Arena", game_description: "ตอบคำถามจริง/เท็จด้วยการเดินซ้าย-ขวา" },
  { slug: "mosquito", game_name: "ยุง", game_description: "ใช้มือตบยุงที่บินมา" },
];

const QUIZ_QUESTIONS = [
  { text: "5 + 1 = 4 ?", answer: false },
  { text: "กล้วยที่สุกมีสีน้ำเงิน ?", answer: false },
  { text: "สุนัขภาษาอังกฤษคือ Dog ?", answer: true },
  { text: "รุ้งกินน้ำมี 7 สี ?", answer: true },
];

function loadSeedData(): SeedData {
  const local = path.join(process.cwd(), "prisma", "seed-data.local.json");
  const example = path.join(process.cwd(), "prisma", "seed-data.example.json");
  const file = existsSync(local) ? local : example;
  if (!existsSync(file)) {
    throw new Error(`ไม่พบไฟล์ seed data (${local} หรือ ${example}) — กรุณารันคำสั่งจากโฟลเดอร์ root ของโปรเจกต์`);
  }
  return JSON.parse(readFileSync(file, "utf8")) as SeedData;
}

async function main() {
  const data = loadSeedData();

  for (const game of GAMES) {
    await prisma.game.upsert({
      where: { slug: game.slug },
      // part1..5 = 20 is the default; update: {} keeps values teachers edited in the app.
      create: { ...game, part1: 20, part2: 20, part3: 20, part4: 20, part5: 20 },
      update: {},
    });
  }

  if ((await prisma.quizQuestion.count()) === 0) {
    await prisma.quizQuestion.createMany({ data: QUIZ_QUESTIONS });
  }

  const teacher = data.teacher;
  const user =
    (await prisma.user.findUnique({ where: { teacher_code: teacher.teacher_code } })) ??
    (await prisma.user.create({
      data: {
        teacher_code: teacher.teacher_code,
        username: teacher.username,
        classroom: teacher.classroom,
        password_hash: await hashPassword(teacher.password),
      },
    }));

  if ((await prisma.child.count({ where: { user_id: user.user_id } })) === 0) {
    await prisma.child.createMany({
      data: data.children.map((child) => ({ ...child, user_id: user.user_id })),
    });
  }

  console.log(`Seed สำเร็จ (teacher_code=${teacher.teacher_code})`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
