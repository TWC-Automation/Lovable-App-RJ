# Move the "Leader" label below the leader's name

In the initiative slide status block (right of the KPI chart), the order of the leader lines flips:

```text
Q3 2026
[status icon]
STATUS
Leader Name   <- larger name first
LEADER        <- small label underneath
```

Sizes, colors, alignment, and everything else on the slide stay the same. Applies to Present mode and the PDF export, since both use the same component.

## Technical notes

- `src/components/slide/InitiativeSlide.tsx` only: swap the order of the `Leader` label span and the `initiative.leader` name span.
