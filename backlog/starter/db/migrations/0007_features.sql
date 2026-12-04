-- Vela, migration 0007 : fonctionnalités activables.
-- Une seule version de Vela en production pour tous les clients. Ce qui varie d'un client à l'autre,
-- ce n'est pas la version du code mais l'activation des fonctionnalités.
-- Deux natures, à ne pas confondre :
--   release : interrupteur technique temporaire, piloté par l'équipe Vela (déploiement progressif,
--             coupure d'urgence). Supprimé du code une fois la fonctionnalité ouverte à 100 %.
--   option  : choix fonctionnel permanent du client (ex. benchmark, relance des validations).
--             Désactivée par défaut, activée par l'Admin HRIS, éventuellement par rôle.

create table vela.feature (
  code            text primary key,            -- ex. reporting.benchmark
  kind            text not null check (kind in ('release','option')),
  module          text not null,
  title           jsonb not null,
  description     jsonb not null,              -- affiché dans le centre des nouveautés
  default_enabled boolean not null default false,
  rollout_percent int not null default 0 check (rollout_percent between 0 and 100),  -- release seulement
  default_roles   text[],                      -- option par rôle : rôles activés par défaut à l'activation
  available_from  date not null default current_date,
  remove_after    date                         -- release : date cible de suppression du drapeau
);
grant select on vela.feature to vela_app;

-- Choix du client : activation et, pour les options par rôle, liste des rôles.
create table vela.tenant_feature (
  tenant_id    uuid not null default vela.current_tenant(),
  feature_code text not null references vela.feature(code),
  enabled      boolean not null,
  role_ids     uuid[],                         -- null = tous les rôles
  changed_at   timestamptz not null default now(),
  primary key (tenant_id, feature_code)
);

-- Règle de décision, identique pour l'API, le front et l'assistant.
create or replace function vela.feature_enabled(p_code text, p_role_ids uuid[] default null)
returns boolean language sql stable as $$
  select case
    when f.code is null then false
    when tf.enabled is not null then tf.enabled and (tf.role_ids is null or p_role_ids is null or tf.role_ids && p_role_ids)
    when f.kind = 'release' then f.default_enabled
         or (abs(hashtext(f.code || vela.current_tenant()::text)) % 100) < f.rollout_percent
    else f.default_enabled
  end
  from (select p_code as code) q
  left join vela.feature f on f.code = q.code
  left join vela.tenant_feature tf on tf.feature_code = q.code and tf.tenant_id = vela.current_tenant()
$$;

call vela.secure_tables();
