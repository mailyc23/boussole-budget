-- À exécuter une seule fois dans Supabase : Project > SQL Editor > New query > coller > Run

create table if not exists budget_state (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Ligne unique qui contiendra toutes les données de Boussole
insert into budget_state (id, data)
values ('main', '{}'::jsonb)
on conflict (id) do nothing;

-- Active la sécurité au niveau des lignes (bonne pratique Supabase)
alter table budget_state enable row level security;

-- Autorise la clé publique (anon) à lire et écrire uniquement cette table.
-- C'est nécessaire car l'appli n'a pas de système de compte/connexion :
-- toute personne qui connaît ton URL Supabase ET ta clé publique pourrait
-- techniquement lire/modifier ces données. Comme les deux ne sont connues
-- que de toi, le risque est faible pour un usage personnel.
create policy "Autoriser lecture publique" on budget_state
  for select using (true);

create policy "Autoriser écriture publique" on budget_state
  for insert with check (true);

create policy "Autoriser mise à jour publique" on budget_state
  for update using (true);
