export const SKILL_LABELS = ["Upper Body", "Lower Body", "Agility", "Flexibility", "Hand-Eye"] as const;

type SkillParts = { part1: number; part2: number; part3: number; part4: number; part5: number };

export function sumSkills(games: SkillParts[]): [number, number, number, number, number] {
  return games.reduce<[number, number, number, number, number]>(
    (sum, g) => [
      sum[0] + g.part1,
      sum[1] + g.part2,
      sum[2] + g.part3,
      sum[3] + g.part4,
      sum[4] + g.part5,
    ],
    [0, 0, 0, 0, 0],
  );
}
