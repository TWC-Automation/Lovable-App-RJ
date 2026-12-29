import type { ReactNode } from "react";
import { StatusIcon } from "@/components/status/StatusIcon";
import { parseResultBullets, type Initiative } from "@/lib/initiatives/model";
import { RichText } from "@/lib/richText";

/** Zoomable content blocks on an initiative slide (presenter mode only). */
export type SectionZoomId = "context" | "methods" | "nextActions" | "currentResults";

export const SECTION_ZOOM_LABELS: Record<SectionZoomId, string> = {
  context: "Background & Goal Statement",
  methods: "Methods",
  nextActions: "Next Actions",
  currentResults: "Current Results",
};

/** Section heading used across slides and zoom overlays. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 font-black uppercase tracking-[0.18em]" style={{ color: "#046A38" }}>
        {title}
      </h3>
      {children}
    </div>
  );
}

const HEAD_ROW =
  "border-b-2 border-black/80 text-[0.7em] uppercase tracking-wider text-neutral-600";

/** Shared table markup for Methods and Next Actions rows. */
function RowTable({
  rows,
  statusSize,
}: {
  rows: Array<{
    id: string;
    description: string;
    owner: string;
    timing: string;
    timingAlert?: boolean;
    status: Initiative["methods"][number]["status"];
  }>;
  statusSize: number;
}) {
  return (
    <table className="w-full table-fixed text-left leading-snug">
      <thead>
        <tr className={HEAD_ROW}>
          <th className="w-[2em] whitespace-nowrap py-2 pr-3">#</th>
          <th className="py-2">Description</th>
          <th className="w-[9em] px-2 py-2 text-center">Owner</th>
          <th className="w-[8em] whitespace-nowrap px-2 py-2 text-center">Timing</th>
          <th className="w-[4.5em] whitespace-nowrap px-2 py-2 text-center">Status</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, idx) => (
          <tr key={row.id} className="border-b border-neutral-200">
            <td className="whitespace-nowrap py-2.5 pr-3 text-neutral-500">{idx + 1}</td>
            <td className="min-w-0 break-words py-2.5 pr-3 [overflow-wrap:anywhere]">
              <RichText text={row.description} />
            </td>
            <td className="break-normal px-2 py-2.5 text-center text-neutral-700 [overflow-wrap:normal]">
              <RichText text={row.owner} />
            </td>
            <td
              className={`whitespace-nowrap px-2 py-2.5 text-center tabular-nums ${
                row.timingAlert ? "font-semibold text-[#C0392B]" : "text-neutral-700"
              }`}
            >
              <RichText text={row.timing} />
            </td>
            <td className="px-2 py-2.5">
              <span className="flex justify-center">
                {row.status === "none" ? null : (
                  <StatusIcon status={row.status} size={statusSize} />
                )}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function MethodsTable({
  initiative,
  statusSize,
}: {
  initiative: Initiative;
  statusSize: number;
}) {
  return (
    <RowTable
      statusSize={statusSize}
      rows={initiative.methods.map((m) => ({
        id: m.id,
        description: m.description,
        owner: m.owner,
        timing: m.timing,
        timingAlert: m.timingAlert,
        status: m.status,
      }))}
    />
  );
}

export function NextActionsTable({
  initiative,
  statusSize,
}: {
  initiative: Initiative;
  statusSize: number;
}) {
  return (
    <RowTable
      statusSize={statusSize}
      rows={initiative.nextActions.map((n) => ({
        id: n.id,
        description: n.description,
        owner: n.owner,
        timing: n.due,
        timingAlert: n.timingAlert,
        status: n.status ?? "on_track",
      }))}
    />
  );
}

export function CurrentResultsList({ initiative }: { initiative: Initiative }) {
  return (
    <ul className="space-y-2 leading-snug">
      {parseResultBullets(initiative.currentResults).map((bullet, idx) => (
        <li
          key={idx}
          className="flex items-start gap-3"
          style={bullet.level === 1 ? { paddingLeft: 32 } : undefined}
        >
          {bullet.level === 1 ? (
            <span
              className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full border-2"
              style={{ borderColor: "#046A38" }}
            />
          ) : (
            <span
              className="mt-2 h-2 w-2 shrink-0 rounded-full"
              style={{ background: "#046A38" }}
            />
          )}
          <span className="flex-1" style={bullet.level === 1 ? { fontSize: "0.92em" } : undefined}>
            <RichText text={bullet.text} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Background + Goal Statement rendered as one block. */
export function ContextBlock({ initiative }: { initiative: Initiative }) {
  return (
    <div className="space-y-6">
      {initiative.background && (
        <Section title="Background">
          <p className="leading-snug">
            <RichText text={initiative.background} />
          </p>
        </Section>
      )}
      {initiative.goal && (
        <Section title="Goal Statement">
          <p className="leading-snug">
            <RichText text={initiative.goal} />
          </p>
        </Section>
      )}
    </div>
  );
}

/** Which blocks on this initiative have content worth zooming into. */
export function hasSectionContent(initiative: Initiative, id: SectionZoomId): boolean {
  switch (id) {
    case "context":
      return Boolean(initiative.background?.trim() || initiative.goal?.trim());
    case "methods":
      return initiative.methods.length > 0;
    case "nextActions":
      return initiative.nextActions.length > 0;
    case "currentResults":
      return parseResultBullets(initiative.currentResults).length > 0;
  }
}

/** Renders the zoomed body for a section at overlay type sizes. */
export function SectionZoomContent({
  initiative,
  section,
}: {
  initiative: Initiative;
  section: SectionZoomId;
}) {
  switch (section) {
    case "context":
      return <ContextBlock initiative={initiative} />;
    case "methods":
      return <MethodsTable initiative={initiative} statusSize={34} />;
    case "nextActions":
      return <NextActionsTable initiative={initiative} statusSize={34} />;
    case "currentResults":
      return <CurrentResultsList initiative={initiative} />;
  }
}
