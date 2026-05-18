-- ═══════════════════════════════════════════════════════════════════
-- NEXUS MESSENGER — Supabase Schema
-- Run this entire file in: Supabase Dashboard → SQL Editor → New query
-- ═══════════════════════════════════════════════════════════════════

-- ── Profiles ──────────────────────────────────────────────────────
create table if not exists profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  username    text unique not null,
  full_name   text not null,
  avatar      text default '🙂',
  bio         text default '',
  status      text default 'online' check (status in ('online','away','offline')),
  custom_status text default '',
  created_at  timestamptz default now()
);

alter table profiles enable row level security;

create policy "Public profiles are viewable by authenticated users"
  on profiles for select using (auth.role() = 'authenticated');

create policy "Users can insert their own profile"
  on profiles for insert with check (auth.uid() = id);

create policy "Users can update their own profile"
  on profiles for update using (auth.uid() = id);

-- ── Contacts ──────────────────────────────────────────────────────
create table if not exists contacts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  contact_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz default now(),
  unique(user_id, contact_id)
);

alter table contacts enable row level security;

create policy "Users can view their own contacts"
  on contacts for select using (auth.uid() = user_id);

create policy "Users can add contacts"
  on contacts for insert with check (auth.uid() = user_id);

create policy "Users can remove contacts"
  on contacts for delete using (auth.uid() = user_id);

-- ── Channels (DMs and Groups) ─────────────────────────────────────
create table if not exists channels (
  id          uuid primary key default gen_random_uuid(),
  type        text not null check (type in ('dm','group','supergroup')),
  name        text,
  avatar      text default '👥',
  description text default '',
  created_by  uuid references profiles(id),
  created_at  timestamptz default now()
);

alter table channels enable row level security;

create policy "Channel members can view channels"
  on channels for select using (
    exists (
      select 1 from channel_members
      where channel_members.channel_id = channels.id
        and channel_members.user_id = auth.uid()
    )
  );

create policy "Authenticated users can create channels"
  on channels for insert with check (auth.role() = 'authenticated');

-- ── Channel Members ───────────────────────────────────────────────
create table if not exists channel_members (
  id         uuid primary key default gen_random_uuid(),
  channel_id uuid not null references channels(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  role       text default 'member' check (role in ('member','admin')),
  joined_at  timestamptz default now(),
  unique(channel_id, user_id)
);

alter table channel_members enable row level security;

create policy "Members can view channel membership"
  on channel_members for select using (
    user_id = auth.uid() or
    exists (
      select 1 from channel_members cm
      where cm.channel_id = channel_members.channel_id
        and cm.user_id = auth.uid()
    )
  );

create policy "Authenticated users can join channels"
  on channel_members for insert with check (auth.role() = 'authenticated');

create policy "Members can leave channels"
  on channel_members for delete using (user_id = auth.uid());

-- ── Topics (for supergroups) ──────────────────────────────────────
create table if not exists topics (
  id         uuid primary key default gen_random_uuid(),
  channel_id uuid not null references channels(id) on delete cascade,
  name       text not null,
  icon       text default '💬',
  created_at timestamptz default now()
);

alter table topics enable row level security;

create policy "Channel members can view topics"
  on topics for select using (
    exists (
      select 1 from channel_members
      where channel_members.channel_id = topics.channel_id
        and channel_members.user_id = auth.uid()
    )
  );

create policy "Channel admins can create topics"
  on topics for insert with check (auth.role() = 'authenticated');

-- ── Messages ──────────────────────────────────────────────────────
create table if not exists messages (
  id           uuid primary key default gen_random_uuid(),
  channel_id   uuid not null references channels(id) on delete cascade,
  topic_id     uuid references topics(id) on delete cascade,
  sender_id    uuid not null references profiles(id),
  type         text default 'text' check (type in ('text','voice','file','image','video')),
  content      text not null default '',
  file_url     text,
  file_name    text,
  file_size    text,
  file_type    text,
  audio_url    text,
  duration     int,
  reply_to     uuid references messages(id),
  edited       boolean default false,
  created_at   timestamptz default now()
);

alter table messages enable row level security;

create policy "Channel members can view messages"
  on messages for select using (
    exists (
      select 1 from channel_members
      where channel_members.channel_id = messages.channel_id
        and channel_members.user_id = auth.uid()
    )
  );

create policy "Channel members can send messages"
  on messages for insert with check (
    auth.uid() = sender_id and
    exists (
      select 1 from channel_members
      where channel_members.channel_id = messages.channel_id
        and channel_members.user_id = auth.uid()
    )
  );

create policy "Users can edit their own messages"
  on messages for update using (auth.uid() = sender_id);

create policy "Users can delete their own messages"
  on messages for delete using (auth.uid() = sender_id);

-- ── Reactions ─────────────────────────────────────────────────────
create table if not exists reactions (
  id         uuid primary key default gen_random_uuid(),
  message_id uuid not null references messages(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  emoji      text not null,
  created_at timestamptz default now(),
  unique(message_id, user_id, emoji)
);

alter table reactions enable row level security;

create policy "Anyone in channel can view reactions"
  on reactions for select using (
    exists (
      select 1 from messages m
      join channel_members cm on cm.channel_id = m.channel_id
      where m.id = reactions.message_id
        and cm.user_id = auth.uid()
    )
  );

create policy "Channel members can react"
  on reactions for insert with check (auth.uid() = user_id);

create policy "Users can remove their reactions"
  on reactions for delete using (auth.uid() = user_id);

-- ── Enable Realtime on key tables ─────────────────────────────────
-- Run in Supabase Dashboard → Database → Replication → enable for:
-- messages, reactions, profiles, channel_members

alter publication supabase_realtime add table messages;
alter publication supabase_realtime add table reactions;
alter publication supabase_realtime add table profiles;
alter publication supabase_realtime add table channel_members;

-- ── Auto-create profile on signup ─────────────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, full_name, avatar)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'avatar', '🙂')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ── Auto-add all existing users as contacts when a new user registers ─────
create or replace function public.handle_new_contact()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  existing_user_id uuid;
begin
  -- Add all existing users as contacts for the new user
  for existing_user_id in
    select id from public.profiles where id != new.id
  loop
    insert into public.contacts (user_id, contact_id)
    values (new.id, existing_user_id)
    on conflict do nothing;

    -- And add the new user as a contact for all existing users
    insert into public.contacts (user_id, contact_id)
    values (existing_user_id, new.id)
    on conflict do nothing;
  end loop;
  return new;
end;
$$;

drop trigger if exists on_profile_created on public.profiles;
create trigger on_profile_created
  after insert on public.profiles
  for each row execute procedure public.handle_new_contact();
