-- Keep missing/unknown marketing consent distinct from an explicit opt-out.
alter table public.email_campaign_preferences alter column opted_in drop not null;
alter table public.email_campaign_preferences alter column opted_in drop default;
alter table public.email_campaign_history add column if not exists lawful_basis text;
