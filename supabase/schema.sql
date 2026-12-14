-- ============================================================================
-- REBRAIN — Schema Supabase (Postgres + Row Level Security + Storage de Áudio)
-- Cole e execute este script inteiro no SQL Editor do seu projeto Supabase.
-- ============================================================================

-- 1. Tabela principal de estado do usuário (cadernos, hábitos, idiomas, leitura, temas)
create table if not exists public.rebrain_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Ativa proteção por usuário (RLS): apenas a própria conta logada acessa seus dados
alter table public.rebrain_states enable row level security;
grant select, insert, update, delete on public.rebrain_states to authenticated;

drop policy if exists "rebrain_select_own" on public.rebrain_states;
create policy "rebrain_select_own"
  on public.rebrain_states
  for select
  using (auth.uid() = user_id);

drop policy if exists "rebrain_insert_own" on public.rebrain_states;
create policy "rebrain_insert_own"
  on public.rebrain_states
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "rebrain_update_own" on public.rebrain_states;
create policy "rebrain_update_own"
  on public.rebrain_states
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "rebrain_delete_own" on public.rebrain_states;
create policy "rebrain_delete_own"
  on public.rebrain_states
  for delete
  using (auth.uid() = user_id);

-- Atualiza o cache da API REST do Supabase imediatamente
notify pgrst, 'reload schema';

-- ============================================================================
-- PARTE 2 (OPCIONAL VIA SQL — se der erro de permissão em storage.objects,
-- crie os buckets privados 'rebrain-audio' e 'rebrain-media' pela aba Storage)
-- ============================================================================
-- 2. Bucket privado de Storage para gravações de voz (cada usuário só acessa a própria pasta)
insert into storage.buckets (id, name, public)
values ('rebrain-audio', 'rebrain-audio', false)
on conflict (id) do nothing;

drop policy if exists "rebrain_audio_select_own" on storage.objects;
create policy "rebrain_audio_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'rebrain-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "rebrain_audio_insert_own" on storage.objects;
create policy "rebrain_audio_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'rebrain-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "rebrain_audio_delete_own" on storage.objects;
create policy "rebrain_audio_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'rebrain-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 3. Bucket privado de Storage para imagens (capas de livros e anexos de cadernos)
-- (Expansão futura: pode ser migrado facilmente para Cloudflare R2 caso ultrapasse 1 GB)
insert into storage.buckets (id, name, public)
values ('rebrain-media', 'rebrain-media', false)
on conflict (id) do nothing;

drop policy if exists "rebrain_media_select_own" on storage.objects;
create policy "rebrain_media_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'rebrain-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "rebrain_media_insert_own" on storage.objects;
create policy "rebrain_media_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'rebrain-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "rebrain_media_delete_own" on storage.objects;
create policy "rebrain_media_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'rebrain-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
