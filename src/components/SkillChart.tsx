"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SKILL_LABELS } from "@/lib/skills";

export default function SkillChart({ parts }: { parts: number[] }) {
  const data = SKILL_LABELS.map((name, i) => ({ name, value: parts[i] ?? 0 }));

  return (
    <>
      <div className="h-72 w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <XAxis dataKey="name" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="value" fill="#2563eb" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="sr-only" aria-label="คะแนนทักษะ">
        {data.map((d) => (
          <li key={d.name}>{`${d.name}: ${d.value}`}</li>
        ))}
      </ul>
    </>
  );
}
