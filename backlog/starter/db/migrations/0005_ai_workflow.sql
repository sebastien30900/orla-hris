-- Vela, migration 0005: AI consumption per tenant and the "action items" inbox.

-- Every model call is metered: tenant, feature, model tier, tokens, cost.
create table vela.ai_usage (
  id              bigint generated always as identity primary key,
  tenant_id       uuid not null default vela.current_tenant(),
  at              timestamptz not null default now(),
  person_id       uuid,
  conversation_id uuid,
  feature         text not null,            -- e.g. assistant.chat, forms.rewrite, voice.intent
  tier            text not null check (tier in ('fast','standard','deep')),
  provider        text not null,            -- anthropic, bedrock, mistral...
  model           text not null,
  input_tokens    int not null,
  output_tokens   int not null,
  cached_tokens   int not null default 0,
  cost_micro_eur  bigint not null           -- cost computed from the price list in config
);
create index on vela.ai_usage (tenant_id, at);

-- Monthly budget per tenant: beyond it, Vela downgrades to a cheaper tier, then blocks non-essential usage.
create table vela.ai_budget (
  tenant_id            uuid primary key default vela.current_tenant(),
  monthly_limit_micro_eur bigint not null,
  soft_limit_ratio     numeric(3,2) not null default 0.80
);

-- Everything waiting on someone: approvals, forms, onboarding tasks, positions to approve.
create table vela.action_item (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null default vela.current_tenant(),
  assignee_person_id uuid not null references vela.person(id),
  kind          text not null,              -- approval, form, task, review...
  module        text not null,              -- absences, positions, onboarding...
  subject_type  text not null,
  subject_id    uuid not null,
  title         jsonb not null,
  due_date      date,
  status        text not null default 'open' check (status in ('open','done','cancelled','delegated')),
  created_at    timestamptz not null default now(),
  completed_at  timestamptz
);
create index on vela.action_item (tenant_id, assignee_person_id) where status = 'open';

call vela.secure_tables();
