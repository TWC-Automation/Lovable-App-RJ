import { useMemo, useState } from "react";
import { Check, ChevronDown, User, X } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { Initiative } from "@/lib/initiatives/model";

type OwnerFilterProps = {
  initiatives: Initiative[];
  value: string | null;
  onChange: (owner: string | null) => void;
  filteredCount: number;
};

export function OwnerFilter({ initiatives, value, onChange, filteredCount }: OwnerFilterProps) {
  const [open, setOpen] = useState(false);

  const owners = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of initiatives) {
      counts.set(i.leader, (counts.get(i.leader) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [initiatives]);

  const isFiltered = value !== null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              "group inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold shadow-sm transition",
              isFiltered
                ? "border-primary bg-primary text-primary-foreground hover:brightness-110"
                : "border-border bg-card text-foreground hover:border-primary hover:text-primary",
            )}
            aria-label={isFiltered ? `Filtered to ${value}` : "Filter by owner — search by name"}
          >
            <User size={16} className="shrink-0" />
            {isFiltered ? (
              <span>
                Showing <span className="font-black">{value}</span>
                's initiatives
                <span className="ml-1.5 rounded-full bg-primary-foreground/20 px-1.5 py-0.5 text-[11px] font-bold">
                  {filteredCount}
                </span>
              </span>
            ) : (
              <span>
                All owners
                <span className="ml-1.5 text-muted-foreground">· Search by name</span>
              </span>
            )}
            <ChevronDown size={14} className="opacity-70" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 p-0">
          <Command>
            <CommandInput placeholder="Search by owner name…" />
            <CommandList>
              <CommandEmpty>No owner found.</CommandEmpty>
              <CommandGroup heading="Initiative owners">
                {owners.map((o) => (
                  <CommandItem
                    key={o.name}
                    value={o.name}
                    onSelect={() => {
                      onChange(o.name);
                      setOpen(false);
                    }}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-2">
                      <Check
                        size={14}
                        className={cn(
                          "text-primary",
                          value === o.name ? "opacity-100" : "opacity-0",
                        )}
                      />
                      <span className="font-semibold">{o.name}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">{o.count}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {isFiltered && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:border-foreground hover:text-foreground"
        >
          <X size={13} />
          Show all
        </button>
      )}
    </div>
  );
}
