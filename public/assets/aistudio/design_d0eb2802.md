# FAZCH — design.md

Turunan dari `requirements.md`. Setiap bagian menyebut requirement yang dipenuhi (R#).

## 1. Ringkasan Arsitektur

- **Frontend & server:** Next.js (App Router) + TypeScript + Tailwind CSS, deploy di Vercel.
- **Data & auth & storage:** Supabase (Postgres, Auth, Storage, Realtime).
- **Pembayaran:** Midtrans Snap + webhook.
- **Ongkir & area:** adapter `ShippingProvider` (implementasi dipilih nanti, D3).
- **State klien:** React Context + hook `useLocalStore` (localStorage, bersertifikat versi skema).

```mermaid
flowchart LR
  U[Browser] -->|RSC / Route Handlers| N[Next.js on Vercel]
  U -->|Supabase JS anon key + RLS| S[(Supabase)]
  N -->|service role, server only| S
  N -->|Snap API, server key| M[Midtrans]
  M -->|webhook + signature| N
  N -->|adapter| SH[Shipping Provider]
  S -->|Realtime order status| U
```

Prinsip: **server menghitung harga/total/ongkir**, client hanya menampilkan (R19.6).

## 2. Design Tokens (dari token inventory, dinormalisasi)

Nama token di inventory adalah usulan dokumentasi. Nilai asli dipertahankan; nilai ganjil dirapikan ke skala 4/8 untuk implementasi.

### 2.1 Warna (monokrom)

| Token (CSS var) | Hex | Peran |
|---|---|---|
| `--text-primary` / `--action-primary` | `#1F1F1F` | Teks utama, tombol utama |
| `--text-section` | `#403F3F` | Judul seksi |
| `--text-body-strong` | `#4B4B4B` | Body penekanan |
| `--text-supporting` | `#707070` | Teks pendukung (kontras ≈ 4,9:1 di putih) |
| `--text-secondary` | `#8E8E8E` | Hanya dekoratif/teks besar (kontras ≈ 3,3:1, **tidak** untuk body kecil) |
| `--text-disabled` | `#CACACA` | Nonaktif |
| `--text-inverse` | `#FAFAFA` | Teks di atas gelap |
| `--surface-canvas` | `#FFFFFF` | Latar halaman |
| `--surface-subtle` | `#F5F5F5` | Seksi alternatif |
| `--surface-cool` | `#F7F9FB` | Panel lembut |
| `--surface-control` | `#EEEEEE` | Kontrol/input |
| `--surface-placeholder` | `#EFEFF0` | Skeleton |
| `--surface-media` | `#D9D9D9` | Placeholder gambar |
| `--border-default` | `#E1E1E1` | Divider |
| `--rating-star` | `#DDC018` | Bintang |
| `--product-brown/purple/green/red` | `#96734F / #7054F1 / #58BD7F / #F46A6C` | **Hanya swatch warna produk** |
| status success/warning/danger | `#2E7D5B` / `#B26A00` / `#C62828` | Ditambahkan (tidak ada di inventory) agar error/status tetap terbaca |

Catatan: `#000000` (95×) dan `#1E1E1E`, `#181A2F`, `#111827` ada di inventory. Implementasi memakai `--text-primary #1F1F1F` sebagai standar dan hitam murni hanya untuk tombol hitam yang sudah ada di desain. Tidak ada warna aksen biru (konflik dokumen diselesaikan: **monokrom menang**).

### 2.2 Tipografi
Headline & judul produk: **Urbanist**. Body & label: **DM Sans**. Kombinasi aktual 33 gaya dirapikan menjadi skala:

| Token | Font | Size / LH | Weight | Pakai untuk |
|---|---|---|---|---|
| `display` | Urbanist | 52 / 56 | 400–600 | Hero |
| `h1` | Urbanist | 40 / 48 | 600 | Harga PDP, judul halaman |
| `h2` | Urbanist | 32 / 40 | 600 | Judul seksi |
| `h3` | Urbanist | 24 / 32 | 600–700 | Judul card besar |
| `h4` | Urbanist | 20 / 28 | 600–700 | Subjudul, CTA |
| `body-lg` | DM Sans | 18 / 28 | 400–600 | Paragraf utama |
| `body` | DM Sans | 16 / 24 | 400–500 | Paragraf, input |
| `label` | DM Sans | 16 / 18 | 500–600 | Label, tombol, nama produk |
| `small` | DM Sans | 14 / 16–20 | 500–600 | Meta, helper |
| `caption` | DM Sans | 12 / 14–18 | 500 | Qty, catatan |

Hero 404 (124 px) khusus halaman 404. Letter-spacing 2% pada judul (sesuai inventory). Minimum teks body mobile 14 px.

### 2.3 Spacing, radius, stroke, elevation
- **Spacing:** `4, 8, 12, 16, 24, 32, 48, 64, 80` (nilai inventory 3/7/9/10/14/22/30/36/37/52/63 dibulatkan ke terdekat). Gutter halaman desktop 64–96, mobile 16.
- **Radius:** `0` (frame, default), `8` (input kecil, thumbnail), `16` (media/card), `pill` (tombol, chip, avatar; inventory 42/44/49 → satu token pill).
- **Stroke:** 1 (divider), 1.5 (ikon), 2 (outline/fokus).
- **Elevation:** `popover` = `0 8px 12px rgba(9,30,66,.10)`; `media` = shadow berlapis ringan dari inventory (dipakai hemat, hanya card media/overlay).
- **Fokus:** outline 2px `--text-primary` offset 2px pada semua elemen interaktif.

## 3. Komponen

| Komponen | Req | Varian / state | Catatan |
|---|---|---|---|
| `Header` | R1 | default, scrolled, mobile | Cart badge, dropdown Kategori & Akun |
| `CartPanel` | R9 | empty, loading, filled, error | Dropdown (desktop) / drawer (mobile) |
| `CategoryTile` | R2 | default, hover, focus | Label selalu tampil |
| `ProductCard` | R3 | default, hover(quick checkout), wishlisted, sold-out, loading | Ikon cart + heart, popup hitam "Checkout" |
| `WishlistButton` | R3, R15 | off, on, pending | Optimistic update |
| `PromoBanner` | R4 | single, carousel | Jadwal dari DB |
| `RecommendationRow` | R5 | personalized, fallback | Maks. 6 |
| `BlogCard` | R6 | default | Thumbnail, kategori, tanggal |
| `FilterBar` / `SortSelect` | R7 | default, active | State di URL |
| `Swatch` / `SizeChip` | R8 | default, selected, disabled(sold out), error | Tercoret bila habis |
| `SizeGuideModal` | R8 | table, fit-finder | Teks, bukan gambar |
| `ShippingProgress` | R9 | below, reached | Bar + copy dinamis |
| `AreaSearchInput` | R10 | idle, typing, results, selected, error, loading | 1 kolom, baris hasil ≥ 44px |
| `ShippingOption` | R10 | default, selected, unavailable | Tarif + tanggal tiba |
| `PaymentStatus` | R12 | waiting, success, expired, failed | `aria-live` |
| `OrderTimeline` | R13 | per status | Timestamp |
| `Toast` / `OfflineBanner` | R16 | info, success, error | Auto-dismiss 2–4 dtk |
| `EmptyState` | R16 | cart, wishlist, search | Selalu ada CTA |
| `Accordion` | R17 | closed, open | Header kontras jelas, target ≥ 48px |

Tombol: **primary** = hitam `#1F1F1F` teks `#FAFAFA` pill; **secondary** = outline 1.5px; **disabled** = `#EEEEEE`/`#CACACA`; **loading** = spinner + label "Memproses…".

## 4. Spesifikasi Halaman

### 4.1 Home (R1–R6, R17)
Urutan seksi:
1. Header
2. Hero (foto model, headline "Unleash The Latest Trends With Fazch" → disesuaikan ke copy final, CTA Belanja Sekarang)
3. **Category tiles** Pria / Anak (R2)
4. Latest Product (grid 3 kolom desktop, 2 mobile) + tombol MORE (R3)
5. **Promo banner** (R4, kondisional)
6. **Recommendation** (R5)
7. Koleksi pilihan / Terlaris (opsional)
8. **Blog** — 3 artikel (R6)
9. Trust band (hitam) — Check Ekspedisi, Dikirim 24 Jam, Amanah (R17)
10. Footer + newsletter

### 4.2 Katalog (R7)
Judul kategori + sort di kanan; sidebar filter (Kategori, Warna swatch, Harga) di desktop, bottom sheet di mobile; grid 3×N; paginasi. Empty state bila 0 hasil.

### 4.3 PDP (R8)
Kiri: galeri (thumbnail + utama). Kanan: nama, rating, harga (`h1`), swatch warna, size chips, link Panduan Ukuran, (badge kebijakan bila aktif), qty, **Beli Langsung** (primary) + **Keranjang** (secondary). Bawah: Terlaris/Terkait, Review (distribusi bintang + daftar), accordion bahan & perawatan. Mobile: sticky action bar.

### 4.4 Cart Panel (R9)
Judul "Kamu memiliki N item", daftar item, ShippingProgress, pemilih tujuan + estimasi ongkir, subtotal, total sementara, "Bayar Sekarang". Catatan "Belum termasuk pajak" dari frame dihapus bila pajak sudah termasuk harga (jangan menampilkan teks yang membingungkan).

### 4.5 Checkout (R10–R12)
Satu halaman dua kolom (desktop) / bertumpuk (mobile): kiri **Detail Informasi** (nama, WA + microcopy privasi, AreaSearchInput, alamat lengkap, "Ingat data saya"), **Metode Pengiriman**, **Metode Pembayaran**; kanan **Order Summary** (item, Jumlah, Pengiriman, Total) + "Order Sekarang". Total identik dengan Cart Panel.

### 4.6 Pembayaran & Sukses (R12)
Midtrans Snap (popup/redirect) → halaman status dengan `PaymentStatus` (timer, status realtime). Sukses: nomor pesanan, ringkasan, tautan Track Order, opsi simpan akun (R14.6).

### 4.7 Track Order (R13)
Form (no. pesanan + WA) → status 4 tahap + Track History (tanggal, jam, keterangan: Barang Terverifikasi, Permintaan Pickup, Transit, Dikirim oleh kurir, Terkirim).

### 4.8 Akun (R14, R15)
Sidebar: Profile, Ubah Kata Sandi, Order, Wishlist, Track Order. Tiap halaman punya form/daftar sesuai frame.

### 4.9 Blog (R6) & Lainnya
`/blog` (grid + kategori + paginasi), `/blog/[slug]` (artikel + terkait + CTA produk). About (alasan + FAQ), Kontak (info + peta), 404 (Page not Found + Back To Home).

## 5. Data Model (Supabase / Postgres)

```sql
-- Katalog
categories(id, slug, name, image_url, sort_order, is_active)
products(id, category_id, slug, name, collection_label, description, material, care,
         base_price int, compare_price int null, is_active, created_at)
product_images(id, product_id, url, alt, sort_order)
product_variants(id, product_id, color_name, color_hex, size, sku, price int null,
                 stock int, reserved int default 0)
size_charts(id, category_id, rows jsonb)             -- tabel ukuran (teks)
reviews(id, product_id, order_item_id, rating 1..5, body, status, created_at)

-- Transaksi
orders(id, order_no text unique, user_id null, customer_name, customer_phone,
       shipping_address jsonb, area_code, courier, service, shipping_cost int,
       subtotal int, total int, status, payment_status, midtrans_order_id,
       expires_at, tracking_no null, created_at)
order_items(id, order_id, variant_id, name_snapshot, price_snapshot int, qty)
order_events(id, order_id, status, note, created_at)  -- Track History
payment_events(id, order_id, raw jsonb, signature_ok bool, created_at)

-- Pengguna
profiles(id=auth.users.id, full_name, phone, role default 'user')
addresses(id, user_id, label, address jsonb, is_default)
wishlists(user_id, product_id, created_at, primary key(user_id, product_id))

-- Konten
banners(id, title, subtitle, image_url, cta_label, cta_url, starts_at, ends_at, sort_order, is_active)
posts(id, slug unique, title, excerpt, body_md, cover_url, category, status, published_at, meta_title, meta_desc)
faqs(id, question, answer, sort_order, is_active)
site_settings(key primary key, value jsonb)  -- free_shipping_threshold, exchange_policy, contact, dll
```

Status order: `pending_payment → paid → processing → shipped → delivered → completed`; cabang: `expired`, `cancelled`, `failed`, `exchange_requested` (opsional).

## 6. API / Route Handlers

| Route | Metode | Fungsi | Req |
|---|---|---|---|
| `/api/shipping/areas?q=` | GET | Pencarian area 1 kolom | R10 |
| `/api/shipping/rates` | POST | Tarif per layanan (area + berat) | R9, R10 |
| `/api/cart/validate` | POST | Validasi stok & hitung ulang harga | R9, R10 |
| `/api/orders` | POST | Buat order + reservasi stok + Snap token | R12 |
| `/api/payments/notify` | POST | Webhook Midtrans (verifikasi signature, idempoten) | R12 |
| `/api/orders/[no]/status` | GET | Status untuk polling/realtime (butuh no + WA) | R12, R13 |
| `/api/track` | POST | Track order (no + WA, rate limited) | R13 |
| `/api/recommendations` | GET | Rekomendasi (riwayat + fallback) | R5 |

Validasi skema (mis. Zod) di semua handler; respon error seragam `{code, message, fields?}`.

## 7. Alur Pembayaran

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js
  participant S as Supabase
  participant M as Midtrans
  B->>N: POST /api/orders (cart, alamat, kurir)
  N->>N: Hitung ulang harga + ongkir
  N->>S: Buat order pending + reservasi stok
  N->>M: Buat transaksi Snap
  M-->>N: token / redirect_url
  N-->>B: token
  B->>M: Bayar (QRIS / VA / e-wallet)
  M->>N: Webhook (signature_key)
  N->>N: Verifikasi + idempoten
  N->>S: order = paid, tulis order_events
  S-->>B: Realtime status → layar sukses
```

Expired: job terjadwal (Supabase cron / Vercel cron) melepas reservasi dan menandai `expired`. Webhook yang datang terlambat diproses idempoten.

## 8. Persistensi Lokal (R11)

Kunci `fazch:v1:*`, nilai JSON dengan `{version, updatedAt, data}`:

| Kunci | Isi |
|---|---|
| `cart` | `[{variantId, qty}]` (harga selalu diambil ulang dari server) |
| `wishlist` | `[productId]` |
| `recent` | `[productId]` maks. 12 |
| `checkout` | `{name, phone, areaCode, areaLabel, address, courier, remember}` |

Aturan: tulis dengan debounce 500 ms; bungkus try/catch; skema usang → migrasi atau dibuang; tidak ada data pembayaran; tersedia aksi "Hapus data tersimpan". Merge saat login: gabungkan berdasarkan `variantId`/`productId`, ambil qty terbesar.

## 9. Error Handling & Edge Case (R16)

| Kondisi | Deteksi | UI | Pemulihan |
|---|---|---|---|
| EC-1 empty | list.length = 0 | EmptyState | CTA katalog |
| EC-2 offline | `navigator.onLine` / fetch timeout > 8s | OfflineBanner | Draf lokal; auto-retry pada event `online`; tombol manual |
| EC-3 expired/gagal | status webhook / `expires_at` | PaymentStatus expired | Buat ulang transaksi 1 ketukan; ganti metode |
| EC-4 lokasi ditolak | Geolocation error | Toast ringan | Fokus ke AreaSearchInput |
| EC-5 validasi | Skema Zod | Pesan inline | Pertahankan data; scroll ke error pertama |
| EC-6 404 | `notFound()` | Halaman 404 | Back To Home + search |
| EC-7 stok berubah | `/cart/validate` | Pesan per item | Kurangi/hapus, lanjut |
| EC-8 area di luar jangkauan | Rate API kosong | Pesan + layanan lain | Pilih layanan reguler |

## 10. Keamanan (R19)

- **RLS default deny.** Kebijakan ringkas:
  - `products/categories/banners/posts(published)/faqs`: `select` publik; tulis hanya `role='admin'`.
  - `orders/order_items/order_events`: `select` untuk `user_id = auth.uid()` atau admin; **tamu mengakses lewat route server** (no. pesanan + WA), tidak langsung ke tabel.
  - `profiles/addresses/wishlists`: hanya pemilik; admin baca bila perlu.
  - `payment_events`: hanya service role.
- Admin = Supabase Auth + kolom `role`; cek role di server dan di RLS. Tidak ada PIN hardcoded.
- Secret di env Vercel; `NEXT_PUBLIC_*` hanya untuk nilai publik (Supabase anon, Midtrans client key).
- Rate limit pada `/api/track`, `/api/orders`, login. Header keamanan (CSP, HSTS, X-Frame-Options).
- Upload: validasi MIME & ukuran, nama file di-generate.

## 11. Performa & Aksesibilitas (R20)

- RSC + ISR untuk katalog/blog/home; PDP revalidate saat stok berubah (on-demand).
- `next/image` + `sizes`; font via `next/font` (Urbanist, DM Sans) dengan `display: swap`.
- Skeleton memakai `--surface-placeholder`. Animasi ≤ 200 ms dan menghormati `prefers-reduced-motion`.
- Semantik HTML, label form, `aria-live` untuk toast/timer/status, `aria-expanded` untuk accordion/dropdown, urutan fokus logis.

## 12. Analytics (R21)

Event dikirim lewat util tunggal `track(event, payload)` tanpa data pribadi. Funnel yang dihitung: view_item → add_to_cart → begin_checkout → payment_initiated → payment_success. Abandonment = begin_checkout tanpa payment_success dalam 24 jam.

## 13. Strategi Pengujian

| Level | Cakupan | Alat |
|---|---|---|
| Unit | Kalkulasi total/ongkir, validasi WA, migrasi skema lokal, rekomendasi | Vitest |
| Integrasi | Webhook idempoten, RLS (user A tidak bisa baca order user B), reservasi stok | Vitest + Supabase local |
| E2E | Tamu: katalog → PDP → cart → checkout → bayar (sandbox) → track; wishlist; EC-2/3/5 | Playwright |
| A11y | Axe pada halaman utama, navigasi keyboard | axe + manual |
| Uji pengguna nyata | 5 pengguna per putaran setelah staging siap, task = alur beli tamu | Moderated, skrip dari dokumen Phase 5 |

Metrik uji pengguna (SEQ, SUS, TCR) hanya dilaporkan dari **sesi nyata**, bukan dari dokumen simulasi.

## 14. Jejak Dokumen Design Thinking → Spec

| Dari dokumen | Dipakai | Diubah / dibuang |
|---|---|---|
| 4 pilar friksi (pembayaran, ongkir, akun paksa, kepercayaan ukuran) | R9, R10, R12, R8.6–8.9 | Angka persentase dianggap hipotesis |
| Express Guest Checkout | R10, R11 | Tidak butuh WA Magic Token di MVP |
| Cart Drawer + progress free ongkir | R9 | Jadi dropdown di desktop |
| 1-field address + localStorage | R10.3, R11 | — |
| Dynamic QRIS & webhook | R12 | Lewat Midtrans Snap, bukan integrasi custom |
| Fit Finder, return portal | R8.8–9, R13.6 | SHOULD/COULD; kebijakan tukar = D2 |
| Plus/Delta Phase 5 (quick add-on, microcopy WA, toast salin, auto-retry, accordion kontras) | R5.6, R10.8, R12 (toast), R16 EC-2, Accordion | — |
| Bottom nav 4 tab, bottom sheet, token biru, 2 font weight | — | Dibuang (desktop-first, monokrom) |
| Copy streetwear (Boxy Tee, Cargo Pants) | — | Diganti produk busana muslim pria/anak |
