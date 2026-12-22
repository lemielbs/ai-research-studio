-- Apply to SynthForge staging first, then production before deploying the selector.
-- Additive and compatible with the preceding server; preserves existing keys and provider preferences.
begin;
alter table public.user_ai_provider_settings
  add column if not exists openai_model text not null default 'gpt-6-luna'
    check (openai_model in ('gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.2-sol', 'gpt-6.3-astra', 'gpt-4o-mini'));
notify pgrst, 'reload schema';
commit;
