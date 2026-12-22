# Fix: Lock & Advance exports but never locks the quarter

## What is actually happening

The PDF export is client-side and succeeds, so it looks like the action worked. The database step then fails and is rolled back to nothing:

- `quarter_locks` is empty (0 rows) — that is why the archive pill says "No quarters have been locked yet."
- `app_state` still reads `current_quarter = 2, current_year = 2026`, last updated 2026-07-31.

The published worker log for that click shows the exact cause:

```text
[lockQuarter] {"code":"42501","message":"permission denied for function has_role"}
```

Confirmed root cause: `public.has_role` has EXECUTE granted only to `postgres` and `service_role`. The signed-in user's role (`authenticated`) is not granted. Every row-level policy that calls `has_role(auth.uid(), 'admin')` therefore errors instead of returning true/false.

The error surfaced as a toast, but the button still finished its export, so it read as success.

## Blast radius beyond Lock & Advance

The same missing grant breaks every other admin-gated write, since all of them call `has_role`:

- `quarter_locks` INSERT (Lock & Advance) and DELETE (Revert quarter)
- `app_state` UPDATE (advancing the quarter)
- `initiatives` INSERT and DELETE (adding/removing an initiative)

Editing an existing initiative still works because its UPDATE policy does not use `has_role`.

## The fix

One database migration granting execute on the role-check function:

```sql
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;
```

This is safe: the function is `SECURITY DEFINER` and read-only — it only answers "does this user have this role?" and cannot grant or change anything.

## Follow-up cleanup (same change)

1. `src/lib/lockQuarter.functions.ts` contains a stale comment saying it checks `user_roles` directly because `has_role` was granted only to `service_role`. Update the comment; keep the existing direct `user_roles` check as the server-side guard.
2. Make the failure visible next time: in `src/routes/_authenticated/admin/users.tsx`, run the lock/advance server call **before** the PDF export, so a rejected lock aborts the whole action instead of leaving the user with a downloaded PDF and an unchanged quarter.

## After applying

Verify in the database that `quarter_locks` gains a Q2 2026 row and `app_state` reads Q3 2026 once you click the button again, and that the archive pill lists Q2 2026.

## Note on the already-exported PDF

Nothing was written for that click, so no cleanup is needed — Q2 2026 is still lockable. The PDF you already downloaded matches the Q2 content.

## Year rollover after Q4 (confirmed, no change needed)

The advance logic already rolls the year: locking Q4 2026 sets the app to Q1 2027. This is in `src/lib/quarter.ts` (`nextQuarter`), used by the server-side lock function, and it is covered by an existing unit test asserting Q4 2026 -> Q1 2027. The Site Admin button label reads from the same logic, so it will show "Lock & Advance to Q1 2027".

The only reason it isn't rolling over today is the permission error above — once granted, Q4 -> Q1 next year works.
