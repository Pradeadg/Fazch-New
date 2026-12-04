-- =============================================================================
-- FAZCH — Public Live Product Reviews & Comments Support
-- =============================================================================

-- Ensure `author_name` and `verified` defaults support guest & authenticated live reviews
alter table public.reviews
  add column if not exists author_name text not null default 'Pembeli FAZCH';

alter table public.reviews
  alter column verified set default false;

create index if not exists idx_reviews_product_created
  on public.reviews (product_id, status, created_at desc);

-- Public Read Policy: only published reviews are readable by storefront visitors
drop policy if exists "Public read published reviews" on public.reviews;
create policy "Public read published reviews"
  on public.reviews for select to anon, authenticated
  using (status = 'published' or public.is_admin());

-- Controlled Public Insert Policy: storefront visitors/guests can submit unverified live reviews
-- (validated & rate-limited at API route `/api/products/:id/reviews` when using service role)
drop policy if exists "Public insert published reviews" on public.reviews;
create policy "Public insert published reviews"
  on public.reviews for insert to anon, authenticated
  with check (
    status = 'published'
    and verified = false
    and rating between 1 and 5
    and char_length(trim(body)) >= 5
    and char_length(trim(body)) <= 1000
  );
