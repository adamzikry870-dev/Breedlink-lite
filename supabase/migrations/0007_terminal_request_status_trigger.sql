-- Close an RLS hole left by 0004 + 0005: Postgres combines UPDATE policies
-- with OR, so the broad "requests dismiss participant" policy from 0004 let
-- any participant set any status on any of their requests — including
-- reviving a declined/cancelled request to 'accepted', which exposes the
-- other owner's contact details via get_match_contact. The 0005 policies
-- were correct but never OR-combined safely with it.
--
-- This migration drops the permissive policy and enforces the state machine
-- in a BEFORE UPDATE trigger (same pattern as guard_cat_verification), so
-- it holds even for clients that bypass the app's server actions.

drop policy if exists "requests dismiss participant" on public.match_requests;

-- Realtime UPDATE payloads only carry the primary key by default, so the
-- app's notification badge could not see the previous status. Full replica
-- identity delivers the whole old row; it also lets the trigger above run
-- reliably on logical decoding.
alter table public.match_requests
  replica identity full;

-- Dismissal is still allowed on any row the participant owns, but the
-- trigger below limits what else can change.
create policy "requests dismiss participant"
on public.match_requests for update to authenticated
using (auth.uid() = from_owner_id or auth.uid() = to_owner_id)
with check (auth.uid() = from_owner_id or auth.uid() = to_owner_id);

create or replace function public.guard_request_transitions()
returns trigger
language plpgsql
as $$
begin
  -- Dismiss-flag-only edits are always allowed for participants
  -- (RLS already scoped the row); they must not touch anything else.
  if new.from_cat_id is distinct from old.from_cat_id
     or new.to_cat_id is distinct from old.to_cat_id
     or new.from_owner_id is distinct from old.from_owner_id
     or new.to_owner_id is distinct from old.to_owner_id
     or new.message is distinct from old.message then
    raise exception 'match request fields are immutable';
  end if;

  if new.status is distinct from old.status then
    -- Requests are terminal once decided: only a pending request may
    -- transition, and only to accepted/declined (recipient or admin) or
    -- cancelled (sender or admin).
    if old.status <> 'pending' then
      raise exception 'request is no longer pending and cannot change status';
    end if;
    if new.status not in ('accepted', 'declined', 'cancelled') then
      raise exception 'invalid request status transition';
    end if;
    if new.status = 'cancelled' and auth.uid() is distinct from old.from_owner_id and not public.is_admin() then
      raise exception 'only the sender may cancel a request';
    end if;
    if new.status in ('accepted', 'declined') and auth.uid() is distinct from old.to_owner_id and not public.is_admin() then
      raise exception 'only the recipient may accept or decline a request';
    end if;
    new.responded_at = now();
  end if;

  return new;
end;
$$;

drop trigger if exists match_requests_guard on public.match_requests;
create trigger match_requests_guard
before update on public.match_requests
for each row execute function public.guard_request_transitions();
