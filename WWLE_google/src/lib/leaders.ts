import type { Initiative } from "@/lib/initiatives/model";

/**
 * An initiative's leader is free text. Two leaders can share one initiative
 * ("Perdigao / Smith", "AM, KW", "AM & KW"), so the text is split into
 * individual people for counting and filtering.
 */
const LEADER_SEPARATOR = /\s*(?:\/|,|;|&|\+|\band\b)\s*/i;

export function splitLeaders(text: string): string[] {
  const seen = new Set<string>();
  const people: string[] = [];
  for (const part of text.split(LEADER_SEPARATOR)) {
    const name = part.trim().replace(/\s+/g, " ");
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    people.push(name);
  }
  return people;
}

export function hasLeader(initiative: Pick<Initiative, "leader">, name: string): boolean {
  const key = name.trim().toLowerCase();
  return splitLeaders(initiative.leader).some((p) => p.toLowerCase() === key);
}

export interface LeaderCount {
  name: string;
  count: number;
}

/** Every leader with the number of initiatives they lead, most first. */
export function countLeaders(initiatives: Pick<Initiative, "leader">[]): LeaderCount[] {
  const counts = new Map<string, LeaderCount>();
  for (const i of initiatives) {
    for (const name of splitLeaders(i.leader)) {
      const key = name.toLowerCase();
      const entry = counts.get(key);
      if (entry) entry.count += 1;
      else counts.set(key, { name, count: 1 });
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
