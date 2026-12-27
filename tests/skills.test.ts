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
