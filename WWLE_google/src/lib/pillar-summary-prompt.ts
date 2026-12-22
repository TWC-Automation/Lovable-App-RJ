import { limitWords } from "@/lib/pillarSummary";

/** Word budgets enforced deterministically after the model responds. */
export const WORD_LIMITS = {
  headline: 18,
  progress: 25,
  attention: 25,
  support: 25,
  note: 24,
} as const;

export interface InitiativeNarrative {
  id: string;
  progressSummary: string;
  attentionSummary: string;
  supportNeeded: string;
}

export interface PillarSummary {
  pillarHeadline: string;
  initiatives: InitiativeNarrative[];
  dataQualityNote: string;
}

export const PILLAR_SUMMARY_PROMPT = `You condense existing quarterly initiative updates into executive language for a one-page pillar scorecard.

Hard rules:
- Only rephrase or shorten text that appears in the provided source. Never invent facts, numbers, percentages, dates, owners, milestones, or asks.
- Never assign, change, infer, or mention a status value, status label, icon, or colour. Status is supplied by the application.
- Use the exact initiative "id" values from the source. Do not add initiatives.
- Initiatives whose status is on track or complete are rendered as a title-only row, so progressSummary is optional for them: keep it to one short clause or return "".
- If an initiative has no usable progress text, return "No current progress update available." for progressSummary.
- attentionSummary: only when the source text explicitly describes a delay, blocker, dependency, risk, or flagged timing. Write one sentence that names the issue and the next step already stated in the source. Otherwise return "".
- supportNeeded: only when the source explicitly names a decision or support required from leadership. Otherwise return "".
- dataQualityNote: at most one short sentence, only when source text is missing or too thin to summarise. Otherwise return "".
- Word limits: pillarHeadline <= 18 words; progressSummary, attentionSummary, supportNeeded <= 25 words each. Be sharp and executive; do not pad to the limit.

Respond with JSON only, no prose and no code fence:
{
  "pillarHeadline": string,
  "initiatives": [{ "id": string, "progressSummary": string, "attentionSummary": string, "supportNeeded": string }],
  "dataQualityNote": string
}`;

function str(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

/**
 * Parses and hard-constrains the model output: unknown initiative ids are
 * dropped, word limits are truncated, and any status-like wording is ignored
 * because the slide never reads status from this payload.
 */
export function parsePillarSummary(content: string, allowedIds: readonly string[]): PillarSummary {
  const match = content.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("No JSON object in model response");
  const raw: unknown = JSON.parse(match[0]);
  if (!raw || typeof raw !== "object") throw new Error("Model response was not an object");
  const obj = raw as Record<string, unknown>;

  const allowed = new Set(allowedIds);
  const seen = new Set<string>();
  const initiatives: InitiativeNarrative[] = Array.isArray(obj.initiatives)
    ? obj.initiatives
        .map((entry) =>
          entry && typeof entry === "object" ? (entry as Record<string, unknown>) : {},
        )
        .filter((entry) => {
          const id = str(entry.id);
          if (!allowed.has(id) || seen.has(id)) return false;
          seen.add(id);
          return true;
        })
        .map((entry) => ({
          id: str(entry.id),
          progressSummary: limitWords(str(entry.progressSummary), WORD_LIMITS.progress),
          attentionSummary: limitWords(str(entry.attentionSummary), WORD_LIMITS.attention),
          supportNeeded: limitWords(str(entry.supportNeeded), WORD_LIMITS.support),
        }))
    : [];

  return {
    pillarHeadline: limitWords(str(obj.pillarHeadline), WORD_LIMITS.headline),
    initiatives,
    dataQualityNote: limitWords(str(obj.dataQualityNote), WORD_LIMITS.note),
  };
}
