import { createFileRoute } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";
import { HelpTopic } from "@/components/help/HelpTopic";
import { DemoFrame } from "@/components/help/DemoFrame";
import { EditModeDemo } from "@/components/help/demos/EditModeDemo";
import { FormattingDemo } from "@/components/help/demos/FormattingDemo";
import { StatusDemo } from "@/components/help/demos/StatusDemo";
import { TimingDemo } from "@/components/help/demos/TimingDemo";
import { MethodsDemo } from "@/components/help/demos/MethodsDemo";
import { NextActionsDemo } from "@/components/help/demos/NextActionsDemo";
import { ResultsDemo } from "@/components/help/demos/ResultsDemo";
import { KpiDemo } from "@/components/help/demos/KpiDemo";
import { SaveDemo } from "@/components/help/demos/SaveDemo";
import {
  AdminBuilderDemo,
  AdminLockDemo,
  AdminRevertDemo,
  AdminUsersDemo,
} from "@/components/help/demos/AdminDemos";
import { useActiveSection } from "@/hooks/useActiveSection";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { visibleHelpTopics, visibleHelpTopicIds } from "@/lib/help/topics";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/help")({
  head: () => ({
    meta: [
      { title: "How to update your initiatives · Wonderful Way Level Enterprise (WW LE)" },
      {
        name: "description",
        content:
          "A plain-English walkthrough, with short animations, of how to update a Wonderful Way Level Enterprise (WW LE) initiative: editing, statuses, dates, methods, next actions, results and KPI charts.",
      },
      { property: "og:title", content: "How to update your initiatives · Wonderful Way Level Enterprise (WW LE)" },
      {
        property: "og:description",
        content: "Step-by-step guide with animations for updating initiatives.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HelpPage,
});

function HelpPage() {
  const { isAdmin } = useCurrentUser();
  const topics = visibleHelpTopics(isAdmin);
  const activeId = useActiveSection(visibleHelpTopicIds(isAdmin));

  return (
    <div className="min-h-screen bg-background" lang="en">
      <AppHeader />

      <div className="bg-hero-gradient border-b border-border">
        <div className="mx-auto max-w-[1200px] px-6 py-10">
          <p className="kicker">User guide</p>
          <h1 className="mt-1 text-4xl font-black tracking-tight">
            How to update your initiatives
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Everything on this page is written the way you would explain it to a colleague. Each
            part has a short animation showing exactly what to click. Nothing you do on an
            initiative page is stored until you press Save, so it is safe to look around.
          </p>
        </div>
      </div>

      <div className="mx-auto flex max-w-[1200px] gap-10 px-6 py-10">
        <nav aria-label="Guide contents" className="hidden w-60 shrink-0 md:block">
          <div className="sticky top-24">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              On this page
            </p>
            <ul className="space-y-0.5">
              {topics.map((t) => (
                <li key={t.id}>
                  <a
                    href={`#${t.id}`}
                    className={cn(
                      "block rounded-md px-2 py-1.5 text-sm font-semibold transition",
                      activeId === t.id
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                    )}
                  >
                    {t.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="min-w-0 flex-1 space-y-8">
          <HelpTopic
            id="getting-started"
            title="Getting started"
            intro="You update your own initiatives from the home page. Everyone can work at the same time — you are only ever changing the initiative you opened."
            steps={[
              "Open Home in the top menu to see every initiative, grouped by pillar.",
              "Use the search box to find yours by name, or click one of the status boxes to show only initiatives with that status.",
              "To see only one person's initiatives, click their name under Leaders in the left-hand list. Click the name again to show everyone.",
              "Click an initiative tile to open its page.",
              "Press Edit at the top right when you are ready to make changes.",
            ]}
            note="The number next to a leader's name is how many initiatives they lead. The tile shows who last updated it and when, so you can see if a colleague has already been in."
          />

          <HelpTopic
            id="edit-mode"
            title="Turning on editing"
            intro="An initiative page opens locked so nothing gets changed by accident. Pressing Edit unlocks every box on the page."
            steps={[
              "Click Edit at the top right of the initiative page.",
              "The grey boxes become white and you can type in them.",
              "The Edit button is replaced by Cancel and Save.",
              "Cancel discards text and chart changes; Save keeps them together.",
            ]}
            note="Uploading a chart picture and the AI tidy-up options only appear once you are in edit mode."
            demo={
              <DemoFrame caption="Pressing Edit unlocks the boxes and swaps the buttons to Cancel and Save.">
                <EditModeDemo />
              </DemoFrame>
            }
          />

          <HelpTopic
            id="formatting"
            title="Bold, italic and underline"
            intro="Any box you can type a sentence in also lets you emphasise words, the same way as in Word."
            steps={[
              "Select the words you want to stand out.",
              "A small toolbar appears just above them.",
              "Click B for bold, I for italic or U for underline.",
              "Click the same button again to remove it.",
            ]}
            note="Spelling is checked as you type. Right-click a word with a red squiggle to see suggestions."
            demo={
              <DemoFrame caption="Selecting words brings up the small toolbar with bold, italic and underline.">
                <FormattingDemo />
              </DemoFrame>
            }
          />

          <HelpTopic
            id="statuses"
            title="Choosing a status"
            intro="Statuses are buttons, not pictures you have to paste in. Click the one that matches and it appears on the slide automatically."
            steps={[
              "Find the status buttons — one set for the whole initiative, and one on every Methods and Next Actions row.",
              "Click a symbol to choose it. The chosen one is gently shaded in its own colour.",
              "Circle means on track, circle with a line means complete, triangle means at risk and needs help, cross means stopped and urgent.",
            ]}
            note="Any triangle or cross on a row makes the initiative show up in the “Areas requiring attention” column of the pillar scorecard."
            demo={
              <DemoFrame caption="One click sets the status — the symbol comes along automatically.">
                <StatusDemo />
              </DemoFrame>
            }
          />

          <HelpTopic
            id="timing"
            title="Dates and marking something “Delayed”"
            intro="Timing is a proper date picker, so dates always look the same across every initiative. If something has slipped, you can make the date stand out in red."
            steps={[
              "Click the date box on the row you are working on.",
              "Pick a day from the small calendar that opens.",
              "If the date has slipped, switch on Delayed at the end of the row.",
              "The date turns red here and on the slide, so leadership can spot it.",
            ]}
            demo={
              <DemoFrame caption="Pick a date from the calendar, then switch on Delayed to turn it red.">
                <TimingDemo />
              </DemoFrame>
            }
          />

          <HelpTopic
            id="methods"
            title="Methods rows"
            intro="Methods are the things you are actually doing this year. Each one is a row you can add, fill in or remove."
            steps={[
              "Click Add method, just below the last row, to get a new, empty row at the bottom.",
              "Type what is being done, then fill in control item, owner, timing and supporting team.",
              "Pick a status for that row, or No status if it does not have one yet.",
              "To change the order, press Edit, then drag the grip beside the row number up or down and let go where you want it.",
              "Use the bin icon at the end of a row to remove it.",
            ]}
            note="Row numbers look after themselves — move or remove a row and the rest renumber straight away. To reorder with the keyboard, Tab to the grip, press Space, use the up and down arrow keys, then press Space again. Leave Sign Offs blank; those are signed on the printed sheet."
            demo={
              <DemoFrame caption="Add method sits under the last row and drops a new row right there; the numbers keep themselves in order.">
                <MethodsDemo />
              </DemoFrame>
            }
          />

          <HelpTopic
            id="next-actions"
            title="Next Actions rows"
            intro="Next Actions are the near-term steps for the coming quarter. They work exactly like Methods, with fewer columns."
            steps={[
              "Click Add next action, just below the last row.",
              "Type what happens next.",
              "Add the owner and pick the timing date.",
              "Pick a status, and switch on Delayed if the date has slipped.",
              "To change the order, drag the grip beside the row number up or down. The numbers update by themselves.",
            ]}
            demo={
              <DemoFrame caption="Each Next Action needs four things: what, who, when and how it is going.">
                <NextActionsDemo />
              </DemoFrame>
            }
          />

          <HelpTopic
            id="current-results"
            title="Current Results bullets"
            intro="This is where you write what has actually been achieved. Each result is its own bullet, and a bullet can sit underneath another one."
            steps={[
              "Click Add row, just below the last bullet, to get a new bullet.",
              "Type the result — keep it to one short sentence where you can.",
              "To tuck a bullet under the one above, click the right-arrow button or press Tab.",
              "To move it back out, click the left-arrow button or press Shift and Tab.",
            ]}
            note="The first bullet always stays at the top level, so it cannot be tucked under anything."
            demo={
              <DemoFrame caption="Add a bullet, then indent it so it sits under the result above.">
                <ResultsDemo />
              </DemoFrame>
            }
          />

          <HelpTopic
            id="kpi-chart"
            title="KPI chart pictures"
            intro="Instead of rebuilding your chart, take a picture or screenshot of it and drop it in. The site sizes it to fit the slide for you."
            steps={[
              "Press Edit first, then drag your picture onto the KPI chart box — or click the box and choose a file.",
              "Trim the edges if the picture has white space or a slide border around it.",
              "If a suggested chart title pops up, accept it or type your own underneath the picture.",
              "Optionally ask AI to tidy the chart up, then type feedback like “remove one line” until it looks right.",
              "Use Refresh preview at the bottom of the page to see it on the slide.",
            ]}
            note="You are not locked into one shape — you can trim freely, or keep the whole picture as it is."
            demo={
              <DemoFrame caption="Drop a picture in, trim the edges, accept a suggested title, and tidy it with AI.">
                <KpiDemo />
              </DemoFrame>
            }
          />

          <HelpTopic
            id="saving"
            title="Saving your work"
            intro="Nothing you type is stored until you press Save. That means you can try things out without worrying."
            steps={[
              "Press Save at the top or the bottom of the page — both do the same thing.",
              "A short “Initiative saved” message confirms it worked.",
              "Press Cancel to discard your text and chart changes. To add a chart, choose Edit, then Add KPI.",
            ]}
            note="If you try to leave the page with unsaved typing, your browser warns you first."
            demo={
              <DemoFrame caption="Save keeps your changes; Cancel throws them away.">
                <SaveDemo />
              </DemoFrame>
            }
          />

          <HelpTopic
            id="troubleshooting"
            title="If something looks wrong"
            intro="A few things surprise people the first time. These are almost always normal."
            steps={[
              "Boxes are grey and will not accept typing — you have not pressed Edit yet.",
              "The chart upload box does nothing — same reason; press Edit first.",
              "Your change is not on the slide preview — press Refresh preview under the preview.",
              "A colleague's wording changed — everyone can edit every initiative, and the tile shows who saved last.",
              "Still stuck — take a screenshot and send it to the Business Applications team.",
            ]}
          />

          {isAdmin && (
            <>
              <div className="border-t border-border pt-8">
                <p className="kicker">Admin only</p>
                <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                  These parts are only visible to site admins.
                </p>
              </div>

              <HelpTopic
                id="admin-users"
                title="Admin · Adding people"
                intro="Only admins can let someone new in, and only work email addresses are accepted."
                steps={[
                  "Open Site Admin in the top menu.",
                  "Type the person's wonderful.com email address.",
                  "Add them, and share the sign-in link with them.",
                ]}
                demo={
                  <DemoFrame caption="Adding a colleague from the Site Admin page.">
                    <AdminUsersDemo />
                  </DemoFrame>
                }
              />

              <HelpTopic
                id="admin-lock"
                title="Admin · Closing a quarter"
                intro="When everyone has finished updating, closing the quarter takes a full copy of every initiative and opens the next quarter for updates."
                steps={[
                  "Check that owners have finished their updates.",
                  "Open the quarter button in the top menu.",
                  "Choose Lock and advance and confirm.",
                  "Open Archived Quarters to view or download the saved PDF. The same presentation is reused each time.",
                ]}
                demo={
                  <DemoFrame caption="Closing a quarter keeps a full copy and moves everyone to the next one.">
                    <AdminLockDemo />
                  </DemoFrame>
                }
              />

              <HelpTopic
                id="admin-revert"
                title="Admin · Going back a quarter"
                intro="If a quarter was closed too early, you can put everything back exactly as it was at that moment."
                steps={[
                  "Open the quarter button in the top menu to see archived quarters.",
                  "Choose the quarter you want to return to.",
                  "Confirm — every initiative returns to how it looked when that quarter was closed.",
                ]}
                demo={
                  <DemoFrame caption="Every initiative returns to exactly how it looked when the quarter closed.">
                    <AdminRevertDemo />
                  </DemoFrame>
                }
              />

              <HelpTopic
                id="admin-builder"
                title="Admin · Builder"
                intro="The Builder turns photos of handwritten planning sheets into next year's initiatives, and gives you blank template sheets to hand out."
                steps={[
                  "Open Builder in the top menu and upload photos of the filled-in sheets.",
                  "Review each draft. Anything the AI could not read clearly is highlighted next to the photo — fix those before publishing.",
                  "Confirm the pillar, sub-section and leader for each draft.",
                  "Publish when a draft has no highlighted items left.",
                  "Use the Template downloads to get blank sheets, one page per pillar sub-category, as PDF or Excel.",
                ]}
                note="Sign-offs are never read from the photos — that column is left blank for real signatures."
                demo={
                  <DemoFrame caption="Unclear handwriting is flagged next to the photo so you can correct it first.">
                    <AdminBuilderDemo />
                  </DemoFrame>
                }
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
