import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { InitiativeCard } from "@/components/home/InitiativeCard";
import {
  CATEGORIES,
  orderSubgroups,
  type Category,
  type Initiative,
} from "@/lib/initiatives/model";
import { cn } from "@/lib/utils";

interface Props {
  initiatives: Initiative[];
  /** Which pillars to render, in order. Defaults to every pillar. */
  categories?: Category[];
  /** Tiles link to the initiative page on the home page, but not in a draft preview. */
  linkTiles?: boolean;
  /** Collapsed pillar ids. Omit to keep collapse state inside the component. */
  collapsed?: Set<string>;
  onToggleCollapsed?: (categoryId: string) => void;
}

/**
 * The pillar sections and initiative tiles of the home page. Shared with the
 * Builder so a draft year can be reviewed in exactly the live layout.
 */
export function HomeInitiativesView({
  initiatives,
  categories = CATEGORIES,
  linkTiles = true,
  collapsed,
  onToggleCollapsed,
}: Props) {
  const [ownCollapsed, setOwnCollapsed] = useState<Set<string>>(() => new Set<string>());
  const collapsedSet = collapsed ?? ownCollapsed;
  const toggle = (id: string) => {
    if (onToggleCollapsed) {
      onToggleCollapsed(id);
      return;
    }
    setOwnCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const known = new Set(categories.map((c) => c.id));
  const unassigned = initiatives.filter((i) => !known.has(i.category));

  return (
    <>
      {categories.map((cat) => {
        const items = initiatives.filter((i) => i.category === cat.id);
        const Icon = cat.icon;
        const grouped = new Map<string, Initiative[]>();
        for (const it of items) {
          const arr = grouped.get(it.subgroup) ?? [];
          arr.push(it);
          grouped.set(it.subgroup, arr);
        }
        const orderedKeys = orderSubgroups(cat, grouped.keys());
        const isOpen = !collapsedSet.has(cat.id);
        return (
          <Collapsible key={cat.id} open={isOpen} onOpenChange={() => toggle(cat.id)} asChild>
            <section id={cat.id} className="scroll-mt-24">
              <CollapsibleTrigger className="group mb-4 flex w-full items-end justify-between gap-3 border-b border-border pb-3 text-left">
                <h2 className="flex min-w-0 items-center gap-3 break-words text-2xl sm:text-3xl font-black uppercase tracking-tight text-primary">
                  <Icon size={28} className="shrink-0" />
                  {cat.name}
                </h2>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="text-xs font-semibold text-muted-foreground">
                    {items.length} {items.length === 1 ? "initiative" : "initiatives"}
                  </span>
                  <ChevronDown
                    size={20}
                    aria-hidden="true"
                    className={cn(
                      "shrink-0 text-muted-foreground transition-transform duration-200 group-hover:text-foreground",
                      !isOpen && "-rotate-90",
                    )}
                  />
                </span>
              </CollapsibleTrigger>

              <CollapsibleContent>
                {items.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border bg-card/50 p-8 text-center text-sm text-muted-foreground">
                    No initiatives yet in this section.
                  </div>
                ) : cat.subgroupOrder.length === 0 ? (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {items.map((i) => (
                      <InitiativeCard key={i.id} initiative={i} linked={linkTiles} />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-8">
                    {orderedKeys.map((sg) => {
                      const subItems = grouped.get(sg) ?? [];
                      if (subItems.length === 0) return null;
                      return (
                        <div key={sg}>
                          <div className="mb-3 flex items-center gap-3">
                            <h3 className="text-xs font-bold uppercase tracking-widest text-primary">
                              {sg}
                            </h3>
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-foreground">
                              {subItems.length}
                            </span>
                            <div className="h-px flex-1 bg-border" />
                          </div>
                          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {subItems.map((i) => (
                              <InitiativeCard key={i.id} initiative={i} linked={linkTiles} />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CollapsibleContent>
            </section>
          </Collapsible>
        );
      })}

      {unassigned.length > 0 && (
        <section>
          <div className="mb-4 flex w-full items-end justify-between gap-3 border-b border-border pb-3">
            <h2 className="text-3xl font-black uppercase tracking-tight text-muted-foreground">
              Unassigned
            </h2>
            <span className="text-xs font-semibold text-muted-foreground">
              {unassigned.length} {unassigned.length === 1 ? "initiative" : "initiatives"}
            </span>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {unassigned.map((i) => (
              <InitiativeCard key={i.id} initiative={i} linked={linkTiles} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
