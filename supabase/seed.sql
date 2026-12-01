-- =============================================================================
-- FAZCH Storefront & Admin — Initial Seed Data for Supabase SQL Editor
-- Run AFTER supabase/migrations/20261201_init.sql
-- Safe to re-run (uses ON CONFLICT DO NOTHING).
-- =============================================================================

-- 1. Categories
insert into public.categories (id, slug, name, description, image_url, sort_order, is_active)
values
  ('cat-pria', 'muslim-pria', 'Busana Muslim Pria', 'Koko modern, kurta linen, dan jubah berpotongan bersih untuk ibadah serta aktivitas harian.', '/assets/images/cat_muslim_pria_1795944069844.jpg', 1, true),
  ('cat-anak', 'muslim-anak', 'Busana Muslim Anak', 'Setelan koko dan kurta anak berbahan katun lembut yang sejuk dan nyaman bergerak.', '/assets/images/cat_muslim_anak_1795944071571.jpg', 2, true)
on conflict (id) do nothing;

-- 2. Products
insert into public.products (
  id, category_id, category_slug, slug, name, collection_label,
  description, material, care, model_note,
  base_price, compare_price, weight_grams, occasions, sold_count, is_active, created_at
)
values
  (
    'prod-arkan', 'cat-pria', 'muslim-pria', 'koko-kurta-linen-arkan', 'Koko Kurta Linen Arkan', 'Esensial Pria',
    'Kurta pria berpotongan minimalis dengan kerah mandarin rendah dan kancing tersembunyi. Dirancang untuk siluet rapi dari ibadah harian hingga silaturahmi formal.',
    '100% Katun Linen Jepang 165 GSM — ringan, menyerap keringat, bertekstur halus.',
    'Cuci terpisah dengan air dingin dan deterjen lembut. Jemur di tempat teduh, setrika suhu sedang dari sisi dalam.',
    'Model TB 176 cm / BB 70 kg memakai size L',
    215000, 245000, 340, array['shalat','formal','couple']::text[], 148, true, '2026-11-24T08:00:00.000Z'
  ),
  (
    'prod-alfath', 'cat-pria', 'muslim-pria', 'koko-lengan-panjang-al-fath', 'Koko Lengan Panjang Al-Fath', 'Seri Formal',
    'Kemeja koko lengan panjang bernuansa putih tulang dengan detail bordir geometris halus di bagian kerah. Cocok untuk akad, pengajian, dan pertemuan resmi.',
    'Katun Toyobo Fodu Premium — permukaan lembut, tidak menerawang, rapi sepanjang hari.',
    'Cuci mesin mode lembut atau cuci tangan. Hindari pemutih klorin.',
    'Model TB 178 cm / BB 72 kg memakai size L',
    235000, null, 320, array['formal','shalat']::text[], 112, true, '2026-11-22T08:00:00.000Z'
  ),
  (
    'prod-rayyan', 'cat-anak', 'muslim-anak', 'setelan-koko-anak-rayyan', 'Setelan Koko Anak Rayyan', 'Koleksi Anak',
    'Setelan baju koko lengan pendek dan celana panjang anak dengan pinggang karet elastis. Ringan, tidak panas, dan bebas bergerak untuk anak aktif usia 3–11 tahun.',
    '100% Katun Madinah Combed — super lembut di kulit anak dan sangat breathable.',
    'Cuci lembut dengan deterjen ramah anak. Tidak perlu diperas keras.',
    'Model anak TB 124 cm / BB 23 kg memakai size 6T',
    165000, 189000, 260, array['harian','shalat','couple']::text[], 134, true, '2026-11-23T08:00:00.000Z'
  ),
  (
    'prod-haidar', 'cat-pria', 'muslim-pria', 'kurta-pakistan-haidar', 'Kurta Haidar Kerah Shanghai', 'Esensial Pria',
    'Kurta panjang selutut bagian atas dengan belahan samping fungsional dan saku tersembunyi di sisi kanan-kiri untuk menyimpan ponsel maupun dompet.',
    'Katun Slub Linen — jatuhnya tegas namun tetap sejuk di iklim tropis.',
    'Cuci terpisah, setrika uap suhu rendah.',
    'Model TB 176 cm / BB 70 kg memakai size L',
    229000, null, 360, array['shalat','harian']::text[], 86, true, '2026-11-20T08:00:00.000Z'
  ),
  (
    'prod-bilal', 'cat-anak', 'muslim-anak', 'kemeja-koko-anak-bilal', 'Kemeja Koko Linen Anak Bilal', 'Koleksi Anak',
    'Atasan koko lengan panjang anak bernuansa putih tulang dengan kancing kayu natural yang mudah dipasang sendiri oleh anak.',
    'Katun Linen Ramah Kulit — halus setelah pencucian pertama.',
    'Cuci dengan air dingin, keringkan di permukaan datar.',
    'Model anak TB 126 cm / BB 24 kg memakai size 6T',
    139000, null, 210, array['formal','couple']::text[], 97, true, '2026-11-19T08:00:00.000Z'
  ),
  (
    'prod-zayd', 'cat-pria', 'muslim-pria', 'kemko-modern-zayd', 'Kemko Modern Lengan Pendek Zayd', 'Harian Pria',
    'Kemeja koko lengan pendek berpotongan regular-fit untuk penggunaan kantor hingga shalat berjamaah tanpa perlu berganti pakaian.',
    'Katun Oxford Ringan — tidak kaku dan mudah disetrika.',
    'Cuci mesin suhu maks. 30°C.',
    'Model TB 175 cm / BB 68 kg memakai size M',
    179000, 199000, 280, array['harian','formal']::text[], 121, true, '2026-11-17T08:00:00.000Z'
  ),
  (
    'prod-peci-sulaiman', 'cat-pria', 'muslim-pria', 'peci-mikihat-katun-sulaiman', 'Peci Katun Minimalis Sulaiman', 'Pelengkap Ibadah',
    'Peci berbahan katun kanvas lembut yang menjaga bentuk kepala dengan sirkulasi udara baik. Ringan dilipat dan pas dipadukan dengan seluruh koleksi FAZCH.',
    'Katun Twill 100% dengan lapisan dalam katun tipis penyerap keringat.',
    'Cuci tangan perlahan, jangan diperas, keringkan dengan posisi berdiri.',
    null,
    55000, null, 90, array['shalat','harian','couple']::text[], 164, true, '2026-11-16T08:00:00.000Z'
  ),
  (
    'prod-peci-anak', 'cat-anak', 'muslim-anak', 'peci-rajut-anak-umar', 'Peci Rajut Lembut Anak Umar', 'Pelengkap Anak',
    'Peci rajut katun elastis khusus lingkar kepala anak (usia 3–10 tahun), tidak menekan dahi dan nyaman dipakai mengaji.',
    'Benang Katun Rajut Halus (Anti-Gatal).',
    'Cuci tangan dengan air dingin.',
    null,
    42000, null, 70, array['shalat','harian','couple']::text[], 118, true, '2026-11-15T08:00:00.000Z'
  )
on conflict (id) do nothing;

-- 3. Product Images
insert into public.product_images (id, product_id, url, alt, sort_order)
values
  ('img-arkan-1', 'prod-arkan', '/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg', 'Koko Kurta Linen Arkan warna Hitam Arang tampak depan', 1),
  ('img-arkan-2', 'prod-arkan', '/assets/images/cat_muslim_pria_1795944069844.jpg', 'Koko Kurta Linen Arkan dikenakan model studio', 2),
  ('img-arkan-3', 'prod-arkan', '/assets/images/prod_koko_linen_ivory_1795944073519.jpg', 'Koko Kurta Linen Arkan varian Putih Tulang', 3),
  ('img-alfath-1', 'prod-alfath', '/assets/images/prod_koko_linen_ivory_1795944073519.jpg', 'Koko Lengan Panjang Al-Fath Putih Tulang', 1),
  ('img-alfath-2', 'prod-alfath', '/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg', 'Koko Lengan Panjang Al-Fath detail potongan', 2),
  ('img-rayyan-1', 'prod-rayyan', '/assets/images/prod_koko_anak_taupe_1795944073224.jpg', 'Setelan Koko Anak Rayyan warna Cokelat Taupe', 1),
  ('img-rayyan-2', 'prod-rayyan', '/assets/images/cat_muslim_anak_1795944071571.jpg', 'Setelan Koko Anak Rayyan dipakai model anak', 2),
  ('img-haidar-1', 'prod-haidar', '/assets/images/cat_muslim_pria_1795944069844.jpg', 'Kurta Haidar Kerah Shanghai tampak depan', 1),
  ('img-haidar-2', 'prod-haidar', '/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg', 'Kurta Haidar detail kerah', 2),
  ('img-bilal-1', 'prod-bilal', '/assets/images/cat_muslim_anak_1795944071571.jpg', 'Kemeja Koko Linen Anak Bilal Putih Tulang', 1),
  ('img-bilal-2', 'prod-bilal', '/assets/images/prod_koko_anak_taupe_1795944073224.jpg', 'Kemeja Koko Linen Anak Bilal varian Cokelat', 2),
  ('img-zayd-1', 'prod-zayd', '/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg', 'Kemko Modern Lengan Pendek Zayd', 1),
  ('img-zayd-2', 'prod-zayd', '/assets/images/prod_koko_linen_ivory_1795944073519.jpg', 'Kemko Modern Lengan Pendek Zayd varian terang', 2),
  ('img-sulaiman-1', 'prod-peci-sulaiman', '/assets/images/hero_fazch_editorial_1795944070562.jpg', 'Peci Katun Minimalis Sulaiman dalam koleksi FAZCH', 1),
  ('img-umar-1', 'prod-peci-anak', '/assets/images/prod_koko_anak_taupe_1795944073224.jpg', 'Peci Rajut Lembut Anak Umar', 1)
on conflict (id) do nothing;

-- 4. Product Variants
insert into public.product_variants (id, product_id, color_name, color_hex, size, sku, price, stock, reserved)
values
  ('var-arkan-blk-s', 'prod-arkan', 'Hitam Arang', '#1F1F1F', 'S', 'FZC-ARK-BLK-S', null, 8, 0),
  ('var-arkan-blk-m', 'prod-arkan', 'Hitam Arang', '#1F1F1F', 'M', 'FZC-ARK-BLK-M', null, 12, 0),
  ('var-arkan-blk-l', 'prod-arkan', 'Hitam Arang', '#1F1F1F', 'L', 'FZC-ARK-BLK-L', null, 3, 0),
  ('var-arkan-blk-xl', 'prod-arkan', 'Hitam Arang', '#1F1F1F', 'XL', 'FZC-ARK-BLK-XL', null, 0, 0),
  ('var-arkan-brn-m', 'prod-arkan', 'Cokelat Tanah', '#96734F', 'M', 'FZC-ARK-BRN-M', null, 7, 0),
  ('var-arkan-brn-l', 'prod-arkan', 'Cokelat Tanah', '#96734F', 'L', 'FZC-ARK-BRN-L', null, 2, 0),

  ('var-alfath-ivr-s', 'prod-alfath', 'Putih Tulang', '#EFECE6', 'S', 'FZC-ALF-IVR-S', null, 6, 0),
  ('var-alfath-ivr-m', 'prod-alfath', 'Putih Tulang', '#EFECE6', 'M', 'FZC-ALF-IVR-M', null, 9, 0),
  ('var-alfath-ivr-l', 'prod-alfath', 'Putih Tulang', '#EFECE6', 'L', 'FZC-ALF-IVR-L', null, 5, 0),
  ('var-alfath-ivr-xl', 'prod-alfath', 'Putih Tulang', '#EFECE6', 'XL', 'FZC-ALF-IVR-XL', null, 2, 0),
  ('var-alfath-grn-m', 'prod-alfath', 'Hijau Sage', '#58BD7F', 'M', 'FZC-ALF-GRN-M', null, 4, 0),
  ('var-alfath-grn-l', 'prod-alfath', 'Hijau Sage', '#58BD7F', 'L', 'FZC-ALF-GRN-L', null, 6, 0),

  ('var-rayyan-brn-4t', 'prod-rayyan', 'Cokelat Taupe', '#96734F', '4T', 'FZC-RAY-BRN-4T', null, 9, 0),
  ('var-rayyan-brn-6t', 'prod-rayyan', 'Cokelat Taupe', '#96734F', '6T', 'FZC-RAY-BRN-6T', null, 11, 0),
  ('var-rayyan-brn-8t', 'prod-rayyan', 'Cokelat Taupe', '#96734F', '8T', 'FZC-RAY-BRN-8T', null, 3, 0),
  ('var-rayyan-brn-10t', 'prod-rayyan', 'Cokelat Taupe', '#96734F', '10T', 'FZC-RAY-BRN-10T', null, 5, 0),
  ('var-rayyan-ivr-6t', 'prod-rayyan', 'Putih Tulang', '#EFECE6', '6T', 'FZC-RAY-IVR-6T', null, 7, 0),
  ('var-rayyan-ivr-8t', 'prod-rayyan', 'Putih Tulang', '#EFECE6', '8T', 'FZC-RAY-IVR-8T', null, 0, 0),

  ('var-haidar-blk-m', 'prod-haidar', 'Hitam Arang', '#1F1F1F', 'M', 'FZC-HDR-BLK-M', null, 7, 0),
  ('var-haidar-blk-l', 'prod-haidar', 'Hitam Arang', '#1F1F1F', 'L', 'FZC-HDR-BLK-L', null, 8, 0),
  ('var-haidar-blk-xl', 'prod-haidar', 'Hitam Arang', '#1F1F1F', 'XL', 'FZC-HDR-BLK-XL', null, 4, 0),
  ('var-haidar-red-m', 'prod-haidar', 'Marun Redup', '#F46A6C', 'M', 'FZC-HDR-RED-M', null, 3, 0),

  ('var-bilal-ivr-4t', 'prod-bilal', 'Putih Tulang', '#EFECE6', '4T', 'FZC-BLL-IVR-4T', null, 10, 0),
  ('var-bilal-ivr-6t', 'prod-bilal', 'Putih Tulang', '#EFECE6', '6T', 'FZC-BLL-IVR-6T', null, 6, 0),
  ('var-bilal-ivr-8t', 'prod-bilal', 'Putih Tulang', '#EFECE6', '8T', 'FZC-BLL-IVR-8T', null, 2, 0),
  ('var-bilal-prp-6t', 'prod-bilal', 'Ungu Plum', '#7054F1', '6T', 'FZC-BLL-PRP-6T', null, 5, 0),

  ('var-zayd-blk-s', 'prod-zayd', 'Hitam Arang', '#1F1F1F', 'S', 'FZC-ZYD-BLK-S', null, 8, 0),
  ('var-zayd-blk-m', 'prod-zayd', 'Hitam Arang', '#1F1F1F', 'M', 'FZC-ZYD-BLK-M', null, 10, 0),
  ('var-zayd-blk-l', 'prod-zayd', 'Hitam Arang', '#1F1F1F', 'L', 'FZC-ZYD-BLK-L', null, 7, 0),
  ('var-zayd-brn-l', 'prod-zayd', 'Cokelat Tanah', '#96734F', 'L', 'FZC-ZYD-BRN-L', null, 5, 0),

  ('var-peci-blk-all', 'prod-peci-sulaiman', 'Hitam Arang', '#1F1F1F', 'All Size', 'FZC-PCI-BLK-ALL', null, 25, 0),
  ('var-peci-brn-all', 'prod-peci-sulaiman', 'Cokelat Tanah', '#96734F', 'All Size', 'FZC-PCI-BRN-ALL', null, 14, 0),

  ('var-umar-brn-all', 'prod-peci-anak', 'Cokelat Taupe', '#96734F', 'All Size', 'FZC-UMR-BRN-ALL', null, 20, 0),
  ('var-umar-blk-all', 'prod-peci-anak', 'Hitam Arang', '#1F1F1F', 'All Size', 'FZC-UMR-BLK-ALL', null, 18, 0)
on conflict (id) do nothing;

-- 5. Verified Reviews
insert into public.reviews (id, product_id, author_name, verified, rating, body, variant_label, status, created_at)
values
  ('rev-1', 'prod-arkan', 'Rizky Pratama', true, 5, 'Bahannya jatuh dan adem dipakai shalat Jumat siang. Potongan kerahnya rapi tidak mencekik.', 'Hitam Arang · L', 'published', '2026-11-18T10:15:00.000Z'),
  ('rev-2', 'prod-arkan', 'Hendra Wijaya', true, 5, 'Panduan ukurannya akurat. Pengiriman ke Bandung cepat, kemasan rapi.', 'Hitam Arang · M', 'published', '2026-11-21T14:30:00.000Z'),
  ('rev-3', 'prod-arkan', 'Fauzan Hakim', true, 4, 'Kain linennya nyaman dan tidak mudah kusut. Warna cokelat tanahnya kalem.', 'Cokelat Tanah · M', 'published', '2026-11-25T09:05:00.000Z'),
  ('rev-4', 'prod-alfath', 'Bagus Santoso', true, 5, 'Putih tulangnya bersih dan tidak nerawang sama sekali. Jahitan manset sangat rapi.', 'Putih Tulang · L', 'published', '2026-11-20T16:40:00.000Z'),
  ('rev-5', 'prod-rayyan', 'Nadia Kusuma', true, 5, 'Anak saya betah pakai seharian waktu acara keluarga, tidak mengeluh gerah.', 'Cokelat Taupe · 6T', 'published', '2026-11-26T11:20:00.000Z'),
  ('rev-6', 'prod-zayd', 'Dwi Saputra', true, 5, 'Dipakai ke kantor tetap terlihat seperti kemeja rapi. Bahannya ringan.', 'Hitam Arang · M', 'published', '2026-11-22T08:10:00.000Z')
on conflict (id) do nothing;

-- 6. Size Charts
insert into public.size_charts (id, category_id, category_slug, title, note, rows)
values
  (
    'sc-pria', 'cat-pria', 'muslim-pria',
    'Panduan Ukuran Busana Muslim Pria',
    'Toleransi jahitan ± 1–2 cm. Ukur lebar dada dari ketiak kiri ke kanan pada baju yang biasa pas di badan.',
    '[
      {"size":"S","chestCm":"51 cm","lengthCm":"72 cm","shoulderCm":"44 cm","recommendedHeightCm":"158–168 cm","recommendedWeightKg":"50–60 kg"},
      {"size":"M","chestCm":"54 cm","lengthCm":"75 cm","shoulderCm":"46 cm","recommendedHeightCm":"165–174 cm","recommendedWeightKg":"60–70 kg"},
      {"size":"L","chestCm":"57 cm","lengthCm":"78 cm","shoulderCm":"48 cm","recommendedHeightCm":"172–180 cm","recommendedWeightKg":"70–82 kg"},
      {"size":"XL","chestCm":"60 cm","lengthCm":"81 cm","shoulderCm":"50 cm","recommendedHeightCm":"176–186 cm","recommendedWeightKg":"82–95 kg"}
    ]'::jsonb
  ),
  (
    'sc-anak', 'cat-anak', 'muslim-anak',
    'Panduan Ukuran Busana Muslim Anak',
    'Pilih ukuran berdasarkan tinggi & berat badan anak, bukan usia saja, agar ruang gerak tetap lega.',
    '[
      {"size":"4T","chestCm":"34 cm","lengthCm":"46 cm","shoulderCm":"29 cm","recommendedHeightCm":"98–110 cm","recommendedWeightKg":"14–18 kg"},
      {"size":"6T","chestCm":"37 cm","lengthCm":"51 cm","shoulderCm":"32 cm","recommendedHeightCm":"112–125 cm","recommendedWeightKg":"19–24 kg"},
      {"size":"8T","chestCm":"41 cm","lengthCm":"56 cm","shoulderCm":"35 cm","recommendedHeightCm":"126–138 cm","recommendedWeightKg":"25–31 kg"},
      {"size":"10T","chestCm":"44 cm","lengthCm":"61 cm","shoulderCm":"38 cm","recommendedHeightCm":"139–148 cm","recommendedWeightKg":"32–40 kg"}
    ]'::jsonb
  )
on conflict (id) do nothing;

-- 7. Banners (hero, promo, category_tile)
insert into public.banners (
  id, slot, eyebrow, title, subtitle, image_url, video_url,
  cta_label, cta_url, metadata, starts_at, ends_at, sort_order, is_active
)
values
  (
    'ban-hero-1', 'hero', 'Koleksi Terbaru FAZCH', 'Tampil Rapi & Modern Bersama Fazch',
    'Busana muslim pria dan anak berdesain monokrom bersih dengan kain katun linen pilihan yang sejuk untuk ibadah dan keseharian keluarga.',
    '/assets/images/hero_fazch_editorial_1795944070562.jpg', null,
    'Belanja Sekarang', '/katalog', '{"imagePosition":"70% 18%"}'::jsonb,
    '2026-01-01T00:00:00.000Z', '2028-12-31T23:59:59.000Z', 1, true
  ),
  (
    'ban-hero-2', 'hero', 'Busana Muslim Pria', 'Potongan Kurta & Koko Linen Minimalis',
    'Jahitan rapi, bahan ringan tidak mudah kusut, dan warna netral yang mudah dipadukan dari Jumat hingga acara formal.',
    '/assets/images/cat_muslim_pria_1795944069844.jpg', null,
    'Lihat Koleksi Pria', '/katalog?kategori=muslim-pria', '{"imagePosition":"center"}'::jsonb,
    '2026-01-01T00:00:00.000Z', '2028-12-31T23:59:59.000Z', 2, true
  ),
  (
    'ban-hero-3', 'hero', 'Busana Muslim Anak', 'Nyaman & Sejuk untuk Aktivitas Si Kecil',
    'Setelan koko anak berbahan katun lembut yang ramah kulit, tersedia serasi untuk momen kompak ayah dan anak.',
    '/assets/images/cat_muslim_anak_1795944071571.jpg', null,
    'Lihat Koleksi Anak', '/katalog?kategori=muslim-anak', '{"imagePosition":"center"}'::jsonb,
    '2026-01-01T00:00:00.000Z', '2028-12-31T23:59:59.000Z', 3, true
  ),
  (
    'ban-1', 'promo', 'Penawaran Koleksi FAZCH', 'Koleksi Harmoni Ayah & Anak',
    'Padukan Koko Kurta Linen Arkan dan Setelan Rayyan — gratis ongkir otomatis untuk belanja mulai Rp 250.000.',
    '/assets/images/hero_fazch_editorial_1795944070562.jpg', null,
    'Lihat Koleksi', '/katalog', '{}'::jsonb,
    '2026-01-01T00:00:00.000Z', '2027-12-31T23:59:59.000Z', 1, true
  ),
  (
    'ban-2', 'promo', 'Penawaran Koleksi FAZCH', 'Seri Formal Al-Fath Kembali Tersedia',
    'Katun Toyobo Fodu lembut yang tetap rapi dari pagi hingga malam. Pesan sebelum pukul 15.00 WIB, dikirim hari yang sama.',
    '/assets/images/cat_muslim_pria_1795944069844.jpg', null,
    'Belanja Muslim Pria', '/katalog?kategori=muslim-pria', '{}'::jsonb,
    '2026-01-01T00:00:00.000Z', '2027-12-31T23:59:59.000Z', 2, true
  ),
  (
    'ban-3', 'promo', 'Kurasi Ibadah & Harian', 'Kurta Linen Sejuk untuk Jumat & Kajian',
    'Siluet modern berkerah mandarin rendah dengan serat linen 165 GSM yang menyerap keringat.',
    '/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg', null,
    'Lihat Koleksi Shalat', '/katalog?momen=shalat', '{}'::jsonb,
    '2026-01-01T00:00:00.000Z', '2027-12-31T23:59:59.000Z', 3, true
  ),
  (
    'ban-tile-pria', 'category_tile', 'Koleksi Dewasa', 'Busana Muslim Pria',
    'Koko modern, kurta linen, dan jubah berpotongan bersih untuk ibadah serta aktivitas harian.',
    '/assets/images/cat_muslim_pria_1795944069844.jpg', null,
    'Lihat Koleksi', '/katalog?kategori=muslim-pria', '{"categorySlug":"muslim-pria"}'::jsonb,
    '2026-01-01T00:00:00.000Z', '2028-12-31T23:59:59.000Z', 1, true
  ),
  (
    'ban-tile-anak', 'category_tile', 'Koleksi Anak', 'Busana Muslim Anak',
    'Setelan koko dan kurta anak berbahan katun lembut yang sejuk dan nyaman bergerak.',
    '/assets/images/cat_muslim_anak_1795944071571.jpg', null,
    'Lihat Koleksi', '/katalog?kategori=muslim-anak', '{"categorySlug":"muslim-anak"}'::jsonb,
    '2026-01-01T00:00:00.000Z', '2028-12-31T23:59:59.000Z', 2, true
  )
on conflict (id) do nothing;

-- 8. Bundles
insert into public.bundles (id, slug, title, subtitle, description, image_url, items, discount_percent, bundle_price, sort_order, is_active, created_at)
values
  (
    'bnd-ayah-anak-harmoni', 'set-koko-ayah-anak-harmoni',
    'Set Koko Ayah & Anak Harmoni', 'Koko Kurta Linen Arkan + Setelan Koko Anak Rayyan',
    'Kombinasi serasi untuk shalat berjamaah dan silaturahmi keluarga. Pilih warna dan ukuran masing-masing dalam satu klik.',
    '/assets/images/hero_fazch_editorial_1795944070562.jpg',
    '[{"productId":"prod-arkan","qty":1},{"productId":"prod-rayyan","qty":1}]'::jsonb,
    12, null, 1, true, '2026-11-25T08:00:00.000Z'
  ),
  (
    'bnd-ibadah-minimalis', 'paket-ibadah-minimalis-pria',
    'Paket Ibadah Minimalis Pria', 'Kurta Haidar Kerah Shanghai + Peci Katun Sulaiman',
    'Paket siap pakai untuk shalat Jumat dan kajian akhir pekan dengan harga paket spesial yang otomatis terhitung di keranjang.',
    '/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg',
    '[{"productId":"prod-haidar","qty":1},{"productId":"prod-peci-sulaiman","qty":1}]'::jsonb,
    null, 255000, 2, true, '2026-11-25T08:30:00.000Z'
  ),
  (
    'bnd-formal-raya', 'set-formal-hari-raya-ayah-anak',
    'Set Formal Hari Raya Ayah & Anak', 'Koko Al-Fath Putih Tulang + Kemeja Koko Anak Bilal',
    'Tampilan serasi bernuansa putih tulang bersih untuk akad, pengajian keluarga, dan momen Hari Raya.',
    '/assets/images/prod_koko_linen_ivory_1795944073519.jpg',
    '[{"productId":"prod-alfath","qty":1},{"productId":"prod-bilal","qty":1}]'::jsonb,
    10, null, 3, true, '2026-11-25T09:00:00.000Z'
  )
on conflict (id) do nothing;

-- 9. Lookbooks
insert into public.lookbooks (id, title, caption, image_url, video_url, product_ids, sort_order, is_active, created_at)
values
  ('look-1', 'Jumat Minimalis di Studio', 'Siluet monokrom hitam arang dengan kurta linen bernapas & peci twill katun.', '/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg', null, array['prod-arkan','prod-peci-sulaiman']::text[], 1, true, '2026-11-26T08:00:00.000Z'),
  ('look-2', 'Harmoni Ayah & Anak', 'Paduan serasi untuk perjalanan akhir pekan, kajian keluarga, dan momen silaturahmi.', '/assets/images/hero_fazch_editorial_1795944070562.jpg', null, array['prod-arkan','prod-rayyan','prod-peci-anak']::text[], 2, true, '2026-11-26T08:15:00.000Z'),
  ('look-3', 'Putih Tulang Seremonial', 'Potongan lengan panjang Toyobo Fodu yang tetap rapi untuk akad dan acara resmi.', '/assets/images/prod_koko_linen_ivory_1795944073519.jpg', null, array['prod-alfath','prod-bilal']::text[], 3, true, '2026-11-26T08:30:00.000Z'),
  ('look-4', 'Nyaman Mengaji Seharian', 'Katun Madinah lembut dan peci rajut ringan agar anak bebas bergerak tanpa gerah.', '/assets/images/prod_koko_anak_taupe_1795944073224.jpg', null, array['prod-rayyan','prod-peci-anak','prod-bilal']::text[], 4, true, '2026-11-26T08:45:00.000Z')
on conflict (id) do nothing;

-- 10. Blog Posts
insert into public.posts (id, slug, title, excerpt, body_md, cover_url, category, status, published_at, meta_title, meta_desc, related_product_slugs)
values
  (
    'post-1', 'cara-memilih-bahan-koko-yang-sejuk-untuk-iklim-tropis',
    'Cara Memilih Bahan Koko yang Sejuk untuk Iklim Tropis',
    'Kenali perbedaan Katun Linen Jepang, Toyobo Fodu, dan Katun Madinah agar ibadah dan aktivitas seharian tetap nyaman.',
    E'Memilih baju koko tidak hanya soal potongan yang rapi, tetapi juga kenyamanan kain saat dipakai berjam-jam di cuaca tropis Indonesia.\n\n## 1. Katun Linen Jepang untuk Sirkulasi Udara Maksimal\nSerat linen memiliki rongga alami yang mengalirkan udara lebih cepat dibanding poliester. Ketika dipadukan dengan katun, teksturnya menjadi lebih lembut di kulit dan tidak kaku.\n\n## 2. Katun Toyobo Fodu untuk Tampilan Formal\nJika Anda membutuhkan koko yang jatuh rapi tanpa mudah kusut untuk acara akad atau rapat, Toyobo Fodu memberikan ketebalan ideal yang tidak menerawang.\n\n## 3. Perhatikan Detail Kerah dan Jahitan Dalam\nKerah mandarin yang terlalu tinggi sering menimbulkan rasa gerah di leher. Pilih kerah dengan tinggi proporsional 2,5–3 cm dan jahitan obras dalam yang halus.',
    '/assets/images/cat_muslim_pria_1795944069844.jpg', 'Panduan Bahan', 'published', '2026-11-24T09:00:00.000Z',
    'Cara Memilih Bahan Koko yang Sejuk — Jurnal FAZCH',
    'Perbandingan Katun Linen Jepang, Toyobo Fodu, dan Katun Madinah untuk busana muslim pria.',
    array['koko-kurta-linen-arkan','koko-lengan-panjang-al-fath']::text[]
  ),
  (
    'post-2', 'panduan-memilih-ukuran-baju-muslim-anak-tanpa-salah-ukur',
    'Panduan Memilih Ukuran Baju Muslim Anak Tanpa Salah Ukur',
    'Mengapa patokan usia saja sering meleset, dan 3 langkah cepat mengukur lebar dada anak di rumah dalam dua menit.',
    E'Setiap anak memiliki laju pertumbuhan yang berbeda. Dua anak berusia 6 tahun bisa membutuhkan ukuran baju yang berbeda satu hingga dua tingkat.\n\n## Ukur Baju Favorit Anak, Bukan Langsung ke Tubuh\nBentangkan kemeja atau kaos yang paling nyaman dipakai anak di atas permukaan rata, lalu ukur dari ketiak kiri ke ketiak kanan menggunakan penggaris atau meteran kain.\n\n## Sisakan Ruang Gerak 2–3 cm\nUntuk bahan non-stretch seperti katun tenun dan linen, tambahkan kelonggaran 2–3 cm pada lebar dada agar anak tetap leluasa mengangkat tangan dan berlari.\n\n## Cek Pinggang Karet pada Setelan Celana\nPastikan celana setelan menggunakan karet pinggang fleksibel yang tidak meninggalkan bekas merah setelah dipakai berjam-jam.',
    '/assets/images/cat_muslim_anak_1795944071571.jpg', 'Panduan Ukuran', 'published', '2026-11-19T10:00:00.000Z',
    'Panduan Ukuran Baju Muslim Anak — Jurnal FAZCH',
    'Langkah praktis mengukur baju koko anak agar pas dan nyaman dipakai seharian.',
    array['setelan-koko-anak-rayyan','kemeja-koko-anak-bilal']::text[]
  ),
  (
    'post-3', 'merawat-kemeja-koko-putih-tulang-agar-tidak-menguning',
    'Merawat Kemeja Koko Putih Tulang Agar Tetap Cerah Bertahun-tahun',
    'Kebiasaan kecil saat mencuci dan menjemur yang menjaga serat katun tetap bersih tanpa merusak warna alami.',
    E'Warna putih tulang adalah pilihan paling serbaguna dalam lemari busana muslim pria, namun sering berubah kusam karena cara pencucian yang keliru.\n\n## Pisahkan dari Pakaian Berwarna Gelap\nSekalipun baju gelap sudah sering dicuci, residu pewarna mikroskopis dapat menempel pada serat katun terang dan membuatnya tampak keabu-abuan.\n\n## Hindari Pemutih Berbasis Klorin\nPemutih keras memang memutihkan sesaat, tetapi mengikis lapisan serat alami katun dan justru memicu warna kekuningan saat terkena sinar matahari.\n\n## Jemur Terbalik di Tempat Teduh\nAngin-anginkan baju koko putih tulang di ruang teduh berventilasi baik agar serat tetap lembut dan bentuk kerah terjaga.',
    '/assets/images/prod_koko_linen_ivory_1795944073519.jpg', 'Perawatan Kain', 'published', '2026-11-12T08:30:00.000Z',
    'Tips Merawat Kemeja Koko Putih Tulang — Jurnal FAZCH',
    'Cara mencuci, menjemur, dan menyetrika kemeja koko putih agar awet dan tidak menguning.',
    array['koko-lengan-panjang-al-fath','kemko-modern-zayd']::text[]
  )
on conflict (id) do nothing;

-- 11. FAQs
insert into public.faqs (id, question, answer, sort_order, is_active)
values
  ('faq-1', 'Bahan apa yang digunakan pada koleksi FAZCH?', 'Kami menggunakan bahan serat alami pilihan seperti Katun Linen Jepang, Katun Toyobo Fodu, dan Katun Madinah Combed yang menyerap keringat, halus di kulit, serta nyaman untuk iklim tropis.', 1, true),
  ('faq-2', 'Bagaimana cara memastikan ukuran yang pas sebelum membeli?', 'Setiap halaman produk dilengkapi tombol Panduan Ukuran berisi tabel ukuran dalam sentimeter (lebar dada, panjang baju, bahu) beserta rekomendasi tinggi dan berat badan.', 2, true),
  ('faq-3', 'Apakah tersedia metode pembayaran COD (Bayar di Tempat)?', 'Saat ini FAZCH belum melayani COD agar proses verifikasi dan pengiriman dalam 24 jam tetap cepat. Anda dapat membayar instan dan aman via QRIS, Virtual Account (BCA, Mandiri, BRI, BNI), GoPay, ShopeePay, atau DANA.', 3, true),
  ('faq-4', 'Apakah harus membuat akun dulu untuk berbelanja?', 'Tidak perlu. Anda dapat langsung berbelanja sebagai tamu cukup dengan nama, nomor WhatsApp untuk update resi, dan alamat pengiriman. Data Anda dapat disimpan secara lokal di perangkat agar belanja berikutnya lebih cepat.', 4, true),
  ('faq-5', 'Bagaimana kebijakan tukar ukuran jika kebesaran atau kekecilan?', 'Anda dapat mengajukan tukar ukuran maksimal 7 hari sejak paket diterima selama hangtag masih terpasang, pakaian belum dicuci/dipakai, dan stok ukuran pengganti tersedia. Hubungi CS WhatsApp kami dengan menyertakan nomor pesanan.', 5, true)
on conflict (id) do nothing;

-- 12. Site Settings
insert into public.site_settings (key, value)
values
  ('free_shipping', '{"enabled":true,"threshold":250000}'::jsonb),
  ('announcement', '{"announcementText":""}'::jsonb),
  ('material_highlight', '{
    "eyebrow":"Material & Jahitan Studio FAZCH",
    "title":"Serat Alami Bernapas untuk Iklim Tropis",
    "subtitle":"Setiap potongan koko dan kurta FAZCH dijahit menggunakan Katun Linen Jepang, Toyobo Fodu, dan Madinah Combed yang lembut, sejuk, dan tidak menerawang.",
    "body":"Kami mengutamakan kenyamanan kulit saat beribadah maupun beraktivitas seharian. Kerah mandarin rendah berjahitan presisi dan saku tersembunyi dirancang fungsional tanpa mengganggu siluet monokrom yang bersih.",
    "imageUrl":"/assets/images/cat_muslim_pria_1795944069844.jpg",
    "highlights":[
      "Katun Linen Jepang & Toyobo Fodu 165 GSM — menyerap keringat & tidak mudah kusut",
      "Jahitan obras dalam halus, nyaman di leher anak maupun dewasa",
      "Kontrol kualitas 2 tahap sebelum pengiriman dalam 24 jam dari Bandung"
    ],
    "ctaLabel":"Pelajari Filosofi Bahan",
    "ctaUrl":"/tentang"
  }'::jsonb),
  ('exchange_policy', '{
    "enabled":true,
    "days":7,
    "summary":"Garansi Tukar Ukuran 7 Hari",
    "terms":"Berlaku maksimal 7 hari kalender sejak status pesanan Sampai Tujuan. Produk harus dalam kondisi baru, belum dicuci, tidak berbau parfum, dan label hangtag masih utuh. Ongkir pengiriman balik ditanggung pembeli kecuali terdapat kesalahan kirim dari FAZCH."
  }'::jsonb),
  ('contact', '{
    "email":"halo@fazch.id",
    "whatsapp":"6281288004420",
    "address":"Jl. Cisangkuy No. 48, Cihapit, Kec. Bandung Wetan, Kota Bandung, Jawa Barat 40114",
    "hours":"Senin – Sabtu, 09.00 – 18.00 WIB",
    "mapUrl":"https://maps.google.com/?q=Jl.+Cisangkuy+No.+48,+Bandung"
  }'::jsonb),
  ('shipping_provider', '{"mode":"mock"}'::jsonb)
on conflict (key) do nothing;

-- 13. Initial Demo Order & Analytics
insert into public.orders (
  id, order_no, user_id, customer_name, customer_phone, shipping_address, area_code,
  courier, service, estimated_arrival, shipping_cost, free_shipping_applied,
  bundle_discount, applied_bundles, subtotal, total, status, payment_status,
  payment_method, payment_code, midtrans_order_id, expires_at, tracking_no, created_at
)
values (
  'ord-demo-1', 'FZC-20261128-001', null, 'Rizky Pratama', '081234567890',
  '{"areaCode":"jks-kebayoran-baru","areaLabel":"Kebayoran Baru, Jakarta Selatan, DKI Jakarta (12160)","city":"Jakarta Selatan","district":"Kebayoran Baru","postalCode":"12160","streetAddress":"Jl. Wijaya IX No. 18, RT 04/RW 02, Melawai"}'::jsonb,
  'jks-kebayoran-baru', 'JNE', 'REG', 'Tiba 30 Nov – 1 Des', 14000, true,
  0, '[]'::jsonb, 380000, 380000, 'shipped', 'settlement',
  'qris', 'QRIS-FZC-20261128-001', 'FZC-20261128-001', '2026-11-28T09:30:00.000Z', 'JNE042611289014', '2026-11-28T08:45:00.000Z'
)
on conflict (id) do nothing;

insert into public.order_items (
  id, order_id, variant_id, product_id, product_slug, name_snapshot, color_name, size, image_url, price_snapshot, qty
)
values
  ('oi-demo-1', 'ord-demo-1', 'var-arkan-blk-l', 'prod-arkan', 'koko-kurta-linen-arkan', 'Koko Kurta Linen Arkan', 'Hitam Arang', 'L', '/assets/images/prod_koko_kurta_charcoal_1795944071359.jpg', 215000, 1),
  ('oi-demo-2', 'ord-demo-1', 'var-rayyan-brn-6t', 'prod-rayyan', 'setelan-koko-anak-rayyan', 'Setelan Koko Anak Rayyan', 'Cokelat Taupe', '6T', '/assets/images/prod_koko_anak_taupe_1795944073224.jpg', 165000, 1)
on conflict (id) do nothing;

insert into public.order_events (id, order_id, status, title, note, created_at)
values
  ('evt-1', 'ord-demo-1', 'paid', 'Pembayaran Terverifikasi', 'Pembayaran QRIS diterima otomatis.', '2026-11-28T08:47:00.000Z'),
  ('evt-2', 'ord-demo-1', 'processing', 'Barang Terverifikasi & Dikemas', 'Tim gudang Bandung selesai melakukan QC jahitan dan pengemasan.', '2026-11-28T11:20:00.000Z'),
  ('evt-3', 'ord-demo-1', 'shipped', 'Permintaan Pickup & Transit Kurir', 'Paket diserahkan ke kurir JNE REG dengan resi JNE042611289014.', '2026-11-28T15:10:00.000Z')
on conflict (id) do nothing;

insert into public.analytics_events (id, event_name, payload, created_at)
values
  ('ana-1', 'view_item', '{"productId":"prod-arkan"}'::jsonb, '2026-11-28T08:00:00.000Z'),
  ('ana-2', 'add_to_cart', '{"productId":"prod-arkan"}'::jsonb, '2026-11-28T08:15:00.000Z'),
  ('ana-3', 'begin_checkout', '{"itemCount":2}'::jsonb, '2026-11-28T08:40:00.000Z'),
  ('ana-4', 'payment_initiated', '{"method":"qris"}'::jsonb, '2026-11-28T08:45:00.000Z'),
  ('ana-5', 'payment_success', '{"method":"qris"}'::jsonb, '2026-11-28T08:47:00.000Z')
on conflict (id) do nothing;
