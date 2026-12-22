# Security cleanup: lock down the timestamp helper, document the admin check

## What this does

Two small, safe changes. Nothing on the site changes for any user.

1. **Timestamp helper becomes internal-only.** The database has a tiny helper that stamps "last updated" times on initiatives, KPI images, and quarter drafts. Today signed-in users are technically allowed to call it directly, even though nothing in the app ever does. We remove that permission. Timestamps keep working exactly as they do now, because the stamping happens automatically inside the database, not through the user's own permissions.

2. **Admin-check helper stays as-is, and we write down why.** The helper that answers "is this person an admin?" must remain callable by signed-in users — it is what every admin action (Lock & Advance, revert, add/remove user, add/remove initiative) depends on. Removing its permission would break those actions with the same error that stopped Lock & Advance working before. We record this in the project's security memory as an accepted, intentional exception so future scans and future work don't "fix" it and break admin access.

## Result

- The scan warning for the timestamp helper goes away.
- The warning for the admin-check helper remains, but documented as reviewed and accepted rather than an open issue.
- No user-visible change, no loss of access, no code changes.

## Technical detail

- One migration:
  - `REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM authenticated, anon;`
  - Keep `service_role`/owner execute so existing `BEFORE UPDATE` triggers on `initiatives`, `initiative_kpi_images`, and `quarter_drafts` continue to fire (trigger functions execute under the table owner, not the caller).
- Then mark the `SUPA_authenticated_security_definer_function_executable` finding as reviewed/accepted for `public.has_role(uuid, app_role)` and update security memory noting: `has_role` is `SECURITY DEFINER`, read-only, returns only a boolean, takes no caller-controlled table/column input, and must keep `EXECUTE` granted to `authenticated` for RLS policies to evaluate.
- No application source files change.
