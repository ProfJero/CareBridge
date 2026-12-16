-- Part 2: all photos and videos live in our Cloudinary cloud ("ymvwhjnv"); Supabase keeps only links,
-- ids and text. Videos can also be YouTube or TikTok. Uploads to Supabase Storage are switched off.
-- Guard triggers (guard_store, guard_product, guard_profile, guard_coupon, guard_store_video) were
-- reviewed: they protect ownership/status/counters and never write media columns, so these CHECKs
-- apply to every write, including admin and internal ones.

-- 1. Images: only our Cloudinary cloud.
alter table public.stores
  add constraint stores_logo_url_cloudinary check (logo_url is null or private.is_own_image(logo_url)),
  add constraint stores_banner_url_cloudinary check (banner_url is null or private.is_own_image(banner_url));
alter table public.products
  add constraint products_images_cloudinary check (private.are_own_images(images) and coalesce(array_length(images, 1), 0) <= 6);
alter table public.profiles
  add constraint profiles_avatar_url_cloudinary check (avatar_url is null or private.is_own_image(avatar_url));

-- 2. Product and shop videos: YouTube, TikTok or our Cloudinary, in one fixed link form.
alter table public.products drop constraint if exists products_video_url_check;
alter table public.products add constraint products_video_url_check check (video_url is null or private.is_video_link(video_url));
alter table public.stores drop constraint if exists stores_video_url_check;
alter table public.stores add constraint stores_video_url_check check (video_url is null or private.is_video_link(video_url));

-- 3. Uploaded shop and home-care videos: only our Cloudinary cloud.
alter table public.store_videos drop constraint store_videos_video_url_check;
alter table public.store_videos add constraint store_videos_video_url_check check (private.is_own_video(video_url));
alter table public.videos add constraint videos_video_url_cloudinary check (video_url is null or private.is_own_video(video_url));
alter table public.videos add constraint videos_thumbnail_url_cloudinary check (thumbnail_url is null or thumbnail_url ~ '^https://res\.cloudinary\.com/ymvwhjnv/');

-- 4. No new uploads to Supabase Storage. Old files stay (readable) until the owner approves deleting them.
drop policy if exists "media: users upload to own folder" on storage.objects;
