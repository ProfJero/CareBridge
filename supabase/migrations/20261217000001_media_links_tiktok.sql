-- Part 1 of the move to Cloudinary-only media (non-breaking): link-check helpers, TikTok columns,
-- and the one Storage file still in use copied to Cloudinary. Part 2 (…000002) enforces the rules.

-- 1. The one Storage file still in use (D and D collections' logo) was copied to Cloudinary.
update public.stores
set logo_url = 'https://res.cloudinary.com/ymvwhjnv/image/upload/v1797445127/jonnybee/stores/upcndkrtndspbxkfpedf.webp'
where logo_url = 'https://przzvfbnimlevhrarctk.supabase.co/storage/v1/object/public/media/0932f501-5a70-41f0-96f1-334cba126d00/stores/8e92285e-83e4-49d9-accf-864cc4d91071.webp';

-- 2. Link checks shared by the constraints below.
create or replace function private.is_own_image(url text)
returns boolean language sql immutable set search_path = '' as $$
  select url ~ '^https://res\.cloudinary\.com/ymvwhjnv/image/upload/[^\s"''<>\\]+$'
$$;

create or replace function private.is_own_video(url text)
returns boolean language sql immutable set search_path = '' as $$
  select url ~ '^https://res\.cloudinary\.com/ymvwhjnv/video/upload/[^\s"''<>\\]+$'
$$;

create or replace function private.are_own_images(urls text[])
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(bool_and(private.is_own_image(u)), true) from unnest(urls) as u
$$;

-- products.video_url / stores.video_url hold one link in a fixed form:
--   https://www.youtube.com/watch?v=ID | https://www.tiktok.com/player/v1/ID | our Cloudinary video
create or replace function private.is_video_link(url text)
returns boolean language sql immutable set search_path = '' as $$
  select url ~ '^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$'
      or url ~ '^https://www\.tiktok\.com/player/v1/[0-9]{8,25}$'
      or private.is_own_video(url)
$$;

-- CHECK constraints run with the caller's rights, so these helpers must be callable by the API roles.
grant execute on function private.is_own_image(text), private.is_own_video(text), private.are_own_images(text[]), private.is_video_link(text) to anon, authenticated;

-- 3. TikTok ids next to YouTube ids and uploads.
alter table public.store_videos add column if not exists tiktok_id text;
alter table public.store_videos add constraint store_videos_tiktok_id_check check (tiktok_id ~ '^[0-9]{8,25}$');
alter table public.store_videos drop constraint store_videos_one_source;
alter table public.store_videos add constraint store_videos_one_source check (num_nonnulls(youtube_id, tiktok_id, video_url) = 1);

alter table public.videos add column if not exists tiktok_id text;
alter table public.videos add constraint videos_tiktok_id_check check (tiktok_id is null or tiktok_id ~ '^[0-9]{8,25}$');
alter table public.videos drop constraint videos_source_check;
alter table public.videos add constraint videos_source_check check (source = any (array['youtube', 'cloudinary', 'tiktok']));
alter table public.videos drop constraint videos_check;
alter table public.videos add constraint videos_check check (
  num_nonnulls(youtube_id, tiktok_id, video_url) = 1 and (
    (source = 'youtube' and youtube_id is not null)
    or (source = 'tiktok' and tiktok_id is not null)
    or (source = 'cloudinary' and video_url is not null)
  )
);
