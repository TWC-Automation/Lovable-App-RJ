import { CATEGORIES } from "@/lib/initiatives/model";
import type { DraftField } from "@/lib/initiativeIntake";
import type { PillarDetails } from "@/lib/initiative-drafts";
import { UncertainField } from "@/components/intake/UncertainField";

interface Props {
  category: string;
  subgroup: string;
  pillarGoal: DraftField;
  onChange: (details: Partial<PillarDetails>) => void;
  onInspect: (flag: string) => void;
}

const inputClass =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30";

/** Pillar, sub-section and pillar goal statement, shown once per picture tab and applied to all its drafts. */
export function PillarDetailsSection({ category, subgroup, pillarGoal, onChange, onInspect }: Props) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Pillar</label>
          <select value={category} onChange={(e) => onChange({ category: e.target.value })} className={inputClass}>
            <option value="">Choose a pillar…</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Sub-section</label>
          <input
            type="text"
            value={subgroup}
            list="intake-subgroups"
            placeholder="Operations"
            onChange={(e) => onChange({ subgroup: e.target.value })}
            className={inputClass}
          />
          <datalist id="intake-subgroups">
            {Array.from(new Set(CATEGORIES.flatMap((c) => c.subgroupOrder))).map((sg) => (
              <option key={sg} value={sg} />
            ))}
          </datalist>
        </div>
      </div>
      <UncertainField
        label="Pillar goal statement"
        field={pillarGoal}
        multiline
        onChange={(v) => onChange({ pillarGoal: v })}
        onInspect={onInspect}
      />
    </div>
  );
}
