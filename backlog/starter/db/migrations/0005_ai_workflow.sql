-- Vela, migration 0005 : consommation IA par client et boîte "actions à faire".

-- Chaque appel à un modèle est mesuré : client, fonctionnalité, niveau de modèle, tokens, coût.
create table vela.ai_usage (
  id              bigint generated always as identity primary key,
  tenant_id       uuid not null default vela.current_tenant(),
  at              timestamptz not null default now(),
  person_id       uuid,
  conversation_id uuid,
  feature         text not null,            -- ex. assistant.chat, forms.rewrite, voice.intent
  tier            text not null check (tier in ('fast','standard','deep')),
  provider        text not null,            -- anthropic, bedrock, mistral...
  model           text not null,
  input_tokens    int not null,
  output_tokens   int not null,
  cached_tokens   int not null default 0,
  cost_micro_eur  bigint not null           -- coût calculé à partir de la grille tarifaire en config
);
create index on vela.ai_usage (tenant_id, at);

-- Budget mensuel par client : au delà, Vela dégrade vers un niveau moins cher puis bloque les usages non essentiels.
create table vela.ai_budget (
  tenant_id            uuid primary key default vela.current_tenant(),
  monthly_limit_micro_eur bigint not null,
  soft_limit_ratio     numeric(3,2) not null default 0.80
);

-- Tout ce qui attend quelqu'un : validations, formulaires, tâches d'onboarding, positions à valider.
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
