-- =============================================================================
-- FAZCH Storefront & Admin — Initial Supabase / Postgres Schema & RLS Policies
-- =============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Catalog Tables
-- ---------------------------------------------------------------------------

create table if not exists public.categories (
  id text primary key default gen_random_uuid()::text,
  slug text unique not null,
  name text not null,
  description text not null default '',
  image_url text not null default '',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key default gen_random_uuid()::text,
  category_id text references public.categories(id) on delete set null,
  category_slug text not null default '',
  slug text unique not null,
  name text not null,
  collection_label text not null default '',
  description text not null default '',
  material text not null default '',
  care text not null default '',
  model_note text,
  base_price int not null check (base_price >= 0),
  compare_price int check (compare_price is null or compare_price >= 0),
  weight_grams int not null default 300,
  occasions text[] not null default '{}',
  sold_count int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.product_images (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references public.products(id) on delete cascade,
  url text not null,
  alt text not null default '',
  sort_order int not null default 0
);

create table if not exists public.product_variants (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references public.products(id) on delete cascade,
  color_name text not null,
  color_hex text not null,
  size text not null,
  sku text unique not null,
  price int check (price is null or price >= 0),
  stock int not null default 0 check (stock >= 0),
  reserved int not null default 0 check (reserved >= 0)
);

create table if not exists public.size_charts (
  id text primary key default gen_random_uuid()::text,
  category_id text references public.categories(id) on delete set null,
  category_slug text unique not null,
  title text not null,
  note text not null default '',
  rows jsonb not null default '[]'::jsonb
);

create table if not exists public.reviews (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references public.products(id) on delete cascade,
  order_item_id text,
  author_name text not null,
  verified boolean not null default true,
  rating int not null check (rating between 1 and 5),
  body text not null,
  variant_label text not null default '',
  status text not null default 'published' check (status in ('pending', 'published', 'hidden')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. Transaction & Order Tables
-- ---------------------------------------------------------------------------

create table if not exists public.orders (
  id text primary key default gen_random_uuid()::text,
  order_no text unique not null,
  user_id text,
  customer_name text not null,
  customer_phone text not null,
  shipping_address jsonb not null,
  area_code text not null default '',
  courier text not null,
  service text not null,
  estimated_arrival text not null default '',
  shipping_cost int not null default 0,
  free_shipping_applied boolean not null default false,
  bundle_discount int not null default 0,
  applied_bundles jsonb not null default '[]'::jsonb,
  subtotal int not null,
  total int not null,
  status text not null,
  payment_status text not null,
  payment_method text not null,
  payment_code text not null default '',
  midtrans_order_id text unique not null,
  expires_at timestamptz not null,
  tracking_no text,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id text primary key default gen_random_uuid()::text,
  order_id text not null references public.orders(id) on delete cascade,
  variant_id text references public.product_variants(id) on delete set null,
  product_id text not null default '',
  product_slug text not null default '',
  name_snapshot text not null,
  color_name text not null default '',
  size text not null default '',
  image_url text not null default '',
  price_snapshot int not null,
  qty int not null check (qty > 0)
);

create table if not exists public.order_events (
  id text primary key default gen_random_uuid()::text,
  order_id text not null references public.orders(id) on delete cascade,
  status text not null,
  title text not null default '',
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.payment_events (
  id text primary key default gen_random_uuid()::text,
  order_id text references public.orders(id) on delete cascade,
  idempotency_key text unique,
  raw jsonb not null default '{}'::jsonb,
  signature_ok boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3. User Profile, Address & Wishlist Tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id text primary key default gen_random_uuid()::text,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  email text unique,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  password_hash text,
  cart_items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.addresses (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references public.profiles(id) on delete cascade,
  label text not null,
  recipient_name text not null default '',
  phone text not null default '',
  area_code text not null default '',
  area_label text not null default '',
  city text not null default '',
  district text not null default '',
  postal_code text not null default '',
  street_address text not null default '',
  address jsonb not null default '{}'::jsonb,
  is_default boolean not null default false
);

create table if not exists public.wishlists (
  user_id text not null references public.profiles(id) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- ---------------------------------------------------------------------------
-- 4. Editorial, Promo, Bundle, Lookbook, Blog, FAQ & Settings Tables
-- ---------------------------------------------------------------------------

create table if not exists public.banners (
  id text primary key default gen_random_uuid()::text,
  slot text not null default 'promo' check (slot in ('hero', 'promo', 'category_tile')),
  eyebrow text default '',
  title text not null,
  subtitle text not null default '',
  image_url text not null,
  video_url text,
  cta_label text not null default '',
  cta_url text not null default '/katalog',
  metadata jsonb not null default '{}'::jsonb,
  starts_at timestamptz,
  ends_at timestamptz,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.bundles (
  id text primary key default gen_random_uuid()::text,
  slug text unique not null,
  title text not null,
  subtitle text not null default '',
  description text not null default '',
  image_url text not null default '',
  items jsonb not null default '[]'::jsonb,
  discount_percent int check (discount_percent is null or (discount_percent between 1 and 80)),
  bundle_price int check (bundle_price is null or bundle_price >= 0),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.lookbooks (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  caption text not null default '',
  image_url text not null,
  video_url text,
  product_ids text[] not null default '{}',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id text primary key default gen_random_uuid()::text,
  slug text unique not null,
  title text not null,
  excerpt text not null default '',
  body_md text not null,
  cover_url text not null default '',
  category text not null default '',
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'published')),
  published_at timestamptz,
  meta_title text not null default '',
  meta_desc text not null default '',
  related_product_slugs text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.faqs (
  id text primary key default gen_random_uuid()::text,
  question text not null,
  answer text not null,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null
);

create table if not exists public.analytics_events (
  id text primary key default gen_random_uuid()::text,
  event_name text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.newsletter_subscribers (
  email text primary key,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5. Performance Indexes
-- ---------------------------------------------------------------------------

create index if not exists idx_products_category_active on public.products (category_id, is_active, created_at desc);
create index if not exists idx_variants_product on public.product_variants (product_id);
create index if not exists idx_orders_status_created on public.orders (status, created_at desc);
create index if not exists idx_orders_phone on public.orders (customer_phone);
create index if not exists idx_order_events_order on public.order_events (order_id, created_at desc);
create index if not exists idx_banners_slot_active on public.banners (slot, is_active, sort_order);
create index if not exists idx_posts_status_pub on public.posts (status, published_at desc);
create index if not exists idx_analytics_event_created on public.analytics_events (event_name, created_at desc);

-- ---------------------------------------------------------------------------
-- 6. Row Level Security (Default Deny + Explicit Policies)
-- ---------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where role = 'admin'
      and (auth_user_id = auth.uid() or id = auth.uid()::text)
  );
$$;

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;
alter table public.size_charts enable row level security;
alter table public.reviews enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.payment_events enable row level security;
alter table public.profiles enable row level security;
alter table public.addresses enable row level security;
alter table public.wishlists enable row level security;
alter table public.banners enable row level security;
alter table public.bundles enable row level security;
alter table public.lookbooks enable row level security;
alter table public.posts enable row level security;
alter table public.faqs enable row level security;
alter table public.site_settings enable row level security;
alter table public.analytics_events enable row level security;
alter table public.newsletter_subscribers enable row level security;

-- Public Read Policies (Catalog, Content, Settings)
drop policy if exists "Public read active categories" on public.categories;
create policy "Public read active categories"
  on public.categories for select to anon, authenticated
  using (is_active = true or public.is_admin());

drop policy if exists "Admin write categories" on public.categories;
create policy "Admin write categories"
  on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read active products" on public.products;
create policy "Public read active products"
  on public.products for select to anon, authenticated
  using (is_active = true or public.is_admin());

drop policy if exists "Admin write products" on public.products;
create policy "Admin write products"
  on public.products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read product images" on public.product_images;
create policy "Public read product images"
  on public.product_images for select to anon, authenticated
  using (true);

drop policy if exists "Admin write product images" on public.product_images;
create policy "Admin write product images"
  on public.product_images for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read product variants" on public.product_variants;
create policy "Public read product variants"
  on public.product_variants for select to anon, authenticated
  using (true);

drop policy if exists "Admin write product variants" on public.product_variants;
create policy "Admin write product variants"
  on public.product_variants for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read size charts" on public.size_charts;
create policy "Public read size charts"
  on public.size_charts for select to anon, authenticated
  using (true);

drop policy if exists "Admin write size charts" on public.size_charts;
create policy "Admin write size charts"
  on public.size_charts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read published reviews" on public.reviews;
create policy "Public read published reviews"
  on public.reviews for select to anon, authenticated
  using (status = 'published' or public.is_admin());

drop policy if exists "Admin write reviews" on public.reviews;
create policy "Admin write reviews"
  on public.reviews for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read active banners" on public.banners;
create policy "Public read active banners"
  on public.banners for select to anon, authenticated
  using (is_active = true or public.is_admin());

drop policy if exists "Admin write banners" on public.banners;
create policy "Admin write banners"
  on public.banners for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read active bundles" on public.bundles;
create policy "Public read active bundles"
  on public.bundles for select to anon, authenticated
  using (is_active = true or public.is_admin());

drop policy if exists "Admin write bundles" on public.bundles;
create policy "Admin write bundles"
  on public.bundles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read active lookbooks" on public.lookbooks;
create policy "Public read active lookbooks"
  on public.lookbooks for select to anon, authenticated
  using (is_active = true or public.is_admin());

drop policy if exists "Admin write lookbooks" on public.lookbooks;
create policy "Admin write lookbooks"
  on public.lookbooks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read published posts" on public.posts;
create policy "Public read published posts"
  on public.posts for select to anon, authenticated
  using (
    status = 'published'
    or (status = 'scheduled' and published_at <= now())
    or public.is_admin()
  );

drop policy if exists "Admin write posts" on public.posts;
create policy "Admin write posts"
  on public.posts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read active faqs" on public.faqs;
create policy "Public read active faqs"
  on public.faqs for select to anon, authenticated
  using (is_active = true or public.is_admin());

drop policy if exists "Admin write faqs" on public.faqs;
create policy "Admin write faqs"
  on public.faqs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Public read site settings" on public.site_settings;
create policy "Public read site settings"
  on public.site_settings for select to anon, authenticated
  using (key <> 'admin_credential' or public.is_admin());

drop policy if exists "Admin write site settings" on public.site_settings;
create policy "Admin write site settings"
  on public.site_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- User & Order Policies (Owner or Admin; Guest access goes via Server / Service Role)
drop policy if exists "Users read own profile or admin" on public.profiles;
create policy "Users read own profile or admin"
  on public.profiles for select to authenticated
  using (auth_user_id = auth.uid() or id = auth.uid()::text or public.is_admin());

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update to authenticated
  using (auth_user_id = auth.uid() or id = auth.uid()::text or public.is_admin())
  with check (auth_user_id = auth.uid() or id = auth.uid()::text or public.is_admin());

drop policy if exists "Users manage own addresses" on public.addresses;
create policy "Users manage own addresses"
  on public.addresses for all to authenticated
  using (
    user_id = auth.uid()::text
    or exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
    or public.is_admin()
  )
  with check (
    user_id = auth.uid()::text
    or exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
    or public.is_admin()
  );

drop policy if exists "Users manage own wishlists" on public.wishlists;
create policy "Users manage own wishlists"
  on public.wishlists for all to authenticated
  using (
    user_id = auth.uid()::text
    or exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
    or public.is_admin()
  )
  with check (
    user_id = auth.uid()::text
    or exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
    or public.is_admin()
  );

drop policy if exists "Users read own orders or admin" on public.orders;
create policy "Users read own orders or admin"
  on public.orders for select to authenticated
  using (
    user_id = auth.uid()::text
    or exists (select 1 from public.profiles p where p.id = user_id and p.auth_user_id = auth.uid())
    or public.is_admin()
  );

drop policy if exists "Admin write orders" on public.orders;
create policy "Admin write orders"
  on public.orders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Users read own order items or admin" on public.order_items;
create policy "Users read own order items or admin"
  on public.order_items for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (
          o.user_id = auth.uid()::text
          or exists (select 1 from public.profiles p where p.id = o.user_id and p.auth_user_id = auth.uid())
        )
    )
    or public.is_admin()
  );

drop policy if exists "Admin write order items" on public.order_items;
create policy "Admin write order items"
  on public.order_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Users read own order events or admin" on public.order_events;
create policy "Users read own order events or admin"
  on public.order_events for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (
          o.user_id = auth.uid()::text
          or exists (select 1 from public.profiles p where p.id = o.user_id and p.auth_user_id = auth.uid())
        )
    )
    or public.is_admin()
  );

drop policy if exists "Admin write order events" on public.order_events;
create policy "Admin write order events"
  on public.order_events for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Payment, Analytics & Newsletter (Service Role / Admin)
drop policy if exists "Admin read payment events" on public.payment_events;
create policy "Admin read payment events"
  on public.payment_events for select to authenticated
  using (public.is_admin());

drop policy if exists "Public insert analytics events" on public.analytics_events;
create policy "Public insert analytics events"
  on public.analytics_events for insert to anon, authenticated
  with check (true);

drop policy if exists "Admin read analytics events" on public.analytics_events;
create policy "Admin read analytics events"
  on public.analytics_events for select to authenticated
  using (public.is_admin());

drop policy if exists "Public insert newsletter" on public.newsletter_subscribers;
create policy "Public insert newsletter"
  on public.newsletter_subscribers for insert to anon, authenticated
  with check (true);

drop policy if exists "Admin read newsletter" on public.newsletter_subscribers;
create policy "Admin read newsletter"
  on public.newsletter_subscribers for select to authenticated
  using (public.is_admin());
