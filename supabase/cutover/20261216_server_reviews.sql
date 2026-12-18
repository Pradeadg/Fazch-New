-- R24: ordinary clients use the storefront projection and server-owned write routes.
drop policy if exists "Public read published reviews" on public.reviews;
drop policy if exists "Public insert published reviews" on public.reviews;
drop policy if exists "Admin write reviews" on public.reviews;
revoke all on table public.reviews from anon, authenticated;
