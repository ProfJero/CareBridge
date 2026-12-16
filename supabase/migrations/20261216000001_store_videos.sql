-- Shops can post videos about their products. Each video is a YouTube link or a short
-- upload, and can be linked to one of the shop's own products so it also shows on that
-- product's page.

create table if not exists public.store_videos (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  title text not null check (char_length(title) between 2 and 120),
  description text not null default '' check (char_length(description) <= 600),
  youtube_id text check (youtube_id ~ '^[A-Za-z0-9_-]{6,20}$'),
  video_url text check (video_url ~ '^https://'),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  constraint store_videos_one_source check ((youtube_id is null) <> (video_url is null))
);
create index if not exists store_videos_store_idx on public.store_videos (store_id, created_at desc);
create index if not exists store_videos_product_idx on public.store_videos (product_id) where product_id is not null;

-- A linked product must belong to the same shop; keep shops to a sensible number of videos.
create or replace function private.guard_store_video()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.product_id is not null and not exists (
    select 1 from public.products p where p.id = new.product_id and p.store_id = new.store_id
  ) then
    raise exception 'That product is not in this shop.';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.store_videos v where v.store_id = new.store_id) >= 50 then
    raise exception 'A shop can have up to 50 videos. Remove an old one first.';
  end if;
  if tg_op = 'UPDATE' then
    new.store_id := old.store_id;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_store_video() from public;

drop trigger if exists guard_store_video on public.store_videos;
create trigger guard_store_video before insert or update on public.store_videos
  for each row execute function private.guard_store_video();

alter table public.store_videos enable row level security;
create policy "store_videos: public read" on public.store_videos for select to anon, authenticated
  using (
    (published and exists (select 1 from public.stores s where s.id = store_id and s.status = 'active'))
    or (select private.is_store_owner(store_id))
    or (select private.is_admin())
  );
create policy "store_videos: owner insert" on public.store_videos for insert to authenticated
  with check ((select private.is_store_owner(store_id)) or (select private.is_admin()));
create policy "store_videos: owner update" on public.store_videos for update to authenticated
  using ((select private.is_store_owner(store_id)) or (select private.is_admin()))
  with check ((select private.is_store_owner(store_id)) or (select private.is_admin()));
create policy "store_videos: owner delete" on public.store_videos for delete to authenticated
  using ((select private.is_store_owner(store_id)) or (select private.is_admin()));
grant select on public.store_videos to anon;
grant select, insert, update, delete on public.store_videos to authenticated;

-- Phone galleries: allow 3GP videos as well (photos are converted to JPEG/WebP in the browser).
update storage.buckets
set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','video/3gpp']
where id = 'media';
