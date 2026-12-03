# FAZCH — design.md

Turunan dari `requirements.md`. Setiap bagian menyebut requirement yang dipenuhi (R#).

## 1. Ringkasan Arsitektur

- **Target & implementasi deployment produksi saat ini:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 (SPA statis disajikan via Vercel CDN dengan aset publik di `public/assets/images/...`) + Express (`server.ts`) yang diekspor melalui Vercel Serverless Function (`api/index.ts` + `vercel.json` rewrites `/api/(.*)`).
- **Database & Persistensi Hybrid:** Supabase (Postgres + Auth + RLS) via adapter `src/server/supabase.ts` dan `src/server/store.ts`. Ketika `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` (atau `SUPABASE_ANON_KEY`) tersedia di environment variable, operasi baca/tulis data disinkronkan ke Postgres Supabase (`supabase/migrations/20261201_init.sql`); bila belum dikonfigurasi, server jatuh kembali (graceful fallback) ke `data/fazch-store.json` / in-memory store.
- **Media Storage & CDN (Supabase Storage / Cloudflare R2):** Gambar katalog dan video editorial (`mp4`/`webm`) mendukung URL absolut HTTPS dari **Cloudflare R2** (S3-compatible object storage tanpa biaya egress, via `R2_PUBLIC_URL`) atau **Supabase Storage** (`product-media`, `editorial-media`, dan bucket publik **`avatars`** untuk foto profil pengguna maks. 5 MB via `supabase/migrations/20261202_avatars_storage.sql`), dengan aset bawaan studio di `public/assets/images/` (`/assets/images/...`) dan fallback upload lokal `/uploads/` (`data/uploads/avatars`) di mode dev.
- **Ongkir & area:** adapter `ShippingProvider` (`src/server/shipping.ts`), default konfigurasi via `site_settings` (`D3`, saat ini menggunakan `IndonesiaShippingProvider` mock adapter yang siap ditukar ke Biteship / RajaOngkir).
- **State klien & Transisi:** React Context (`StoreContext`, `RouterContext`) + hook `useLocalStore` (`fazch:v1:*`) + `motion/react` (`MotionConfig reducedMotion="user"`, `AnimatePresence`) untuk transisi halaman ≤ 200 ms, reset gulir pasca-render (`pathname`, `popstate`, paginasi, & `#hash`), serta focus trap di seluruh dialog/drawer.

```mermaid
flowchart LR
  U[Browser] -->|Static SPA + /assets/images/*| V[Vercel Edge CDN]
  U -->|/api/* Serverless Rewrite| N[api/index.ts -> Express server.ts]
  N -->|service role / anon key| S[(Supabase Postgres + RLS)]
  N -.->|fallback tanpa env Supabase| J[(JSON / In-Memory Store)]
  N -->|media upload / CDN URL| R2[Cloudflare R2 / Supabase Storage]
  N -->|Snap API, server key| M[Midtrans]
  M -->|webhook + signature| N
  N -->|adapter| SH[Shipping Provider]
  S -->|Polling / Realtime order status| U
```

Prinsip: **server menghitung harga/total/ongkir**, client hanya menampilkan (R19.6).

## 2. Design Tokens (dari token inventory, dinormalisasi)

Nama token di inventory adalah usulan dokumentasi. Nilai asli dipertahankan; nilai ganjil dirapikan ke skala 4/8 untuk implementasi. Berlaku seragam untuk **Storefront** maupun **Admin Panel** (monokrom ketat).

### 2.1 Warna (monokrom)

| Token (CSS var) | Hex | Peran |
|---|---|---|
| `--text-primary` / `--action-primary` | `#1F1F1F` | Teks utama, tombol utama, fokus |
| `--text-section` | `#403F3F` | Judul seksi |
| `--text-body-strong` | `#4B4B4B` | Body penekanan |
| `--text-supporting` | `#707070` | Teks pendukung (kontras ≈ 4,9:1 di putih) |
| `--text-secondary` | `#8E8E8E` | Hanya dekoratif/teks besar (kontras ≈ 3,3:1, **tidak** untuk body kecil) |
| `--text-disabled` | `#CACACA` | Nonaktif |
| `--text-inverse` | `#FAFAFA` | Teks di atas gelap |
| `--surface-canvas` | `#FFFFFF` | Latar halaman & kartu |
| `--surface-subtle` | `#F5F5F5` | Seksi alternatif & sidebar admin |
| `--surface-cool` | `#F7F9FB` | Panel lembut |
| `--surface-control` | `#EEEEEE` | Kontrol/input |
| `--surface-placeholder` | `#EFEFF0` | Skeleton |
| `--surface-media` | `#D9D9D9` | Placeholder gambar |
| `--border-default` | `#E1E1E1` | Divider & garis kartu |
| `--rating-star` | `#DDC018` | Bintang ulasan terverifikasi |
| `--product-brown/purple/green/red` | `#96734F / #7054F1 / #58BD7F / #F46A6C` | **Hanya swatch warna produk** (tidak dipakai untuk UI chrome/admin) |
| `--status-success/warning/danger` | `#2E7D5B` / `#B26A00` / `#C62828` | Status sukses, peringatan, error, dan delta KPI positif/negatif |

Catatan: `#000000` (95×) dan `#1E1E1E`, `#181A2F`, `#111827` ada di inventory. Implementasi memakai `--text-primary #1F1F1F` sebagai standar dan hitam murni hanya untuk tombol hitam yang sudah ada di desain. Tidak ada warna aksen biru/ungu SaaS (konflik dokumen & referensi FLUX diselesaikan: **monokrom FAZCH menang**).

### 2.2 Tipografi
Headline, judul produk, dan angka KPI besar: **Urbanist**. Body, tabel, & label: **DM Sans**.

| Token | Font | Size / LH | Weight | Pakai untuk |
|---|---|---|---|---|
| `display` | Urbanist | 52 / 56 | 400–600 | Hero |
| `h1` | Urbanist | 40 / 48 | 600 | Harga PDP, judul halaman |
| `h2` | Urbanist | 32 / 40 | 600 | Judul seksi |
| `h3` | Urbanist | 24 / 32 | 600–700 | Judul card besar, nilai KPI admin |
| `h4` | Urbanist | 20 / 28 | 600–700 | Subjudul, CTA |
| `body-lg` | DM Sans | 18 / 28 | 400–600 | Paragraf utama |
| `body` | DM Sans | 16 / 24 | 400–500 | Paragraf, input |
| `label` | DM Sans | 16 / 18 | 500–600 | Label, tombol, nama produk |
| `small` | DM Sans | 14 / 16–20 | 500–600 | Meta, helper, sel tabel |
| `caption` | DM Sans | 12 / 14–18 | 500 | Qty, catatan, micro-label |

Hero 404 (124 px) khusus halaman 404. Letter-spacing `0.02em` pada judul (sesuai inventory). Minimum teks body mobile 14 px. Angka harga, tanggal, dan metrik memakai `tabular-nums`.

### 2.3 Spacing, radius, stroke, elevation, motion
- **Spacing:** `4, 8, 12, 16, 24, 32, 48, 64, 80` (nilai inventory 3/7/9/10/14/22/30/36/37/52/63 dibulatkan ke terdekat). Gutter halaman desktop 48–80 (`max-w-7xl px-4 md:px-8 lg:px-12`), mobile 16.
- **Radius:** `0` (frame, default), `8` (input kecil, thumbnail, item sidebar), `16` (media/card/panel), `pill` (tombol, chip, badge, avatar).
- **Stroke:** 1 (divider), 1.5 (ikon), 2 (outline/fokus).
- **Elevation:** `popover` = `0 8px 12px rgba(9,30,66,.10)`; `media` = shadow berlapis ringan dari inventory (dipakai hemat, hanya card media/overlay).
- **Fokus:** outline 2px `--text-primary` offset 2px pada semua elemen interaktif.
- **Motion:** transisi ≤ 200 ms menggunakan kurva deselerasi `[0.16, 1, 0.3, 1]` (`MotionConfig reducedMotion="user"`), mencakup 4 lapis terkoordinasi: (1) transisi halaman ~180 ms, (2) indikator tab/navigasi geser `layoutId`, (3) flyout/drawer/accordion halus, dan (4) umpan balik taktil (`scale: 0.98`, zoom kartu `1.03×`, denyut wishlist). Wajib menghormati `@media (prefers-reduced-motion: reduce)`.

## 3. Komponen

### 3.1 Komponen Storefront

| Komponen | Req | Varian / state | Catatan |
|---|---|---|---|
| `AnnouncementBar` | R1.1 | default, dismissed | Bar tipis `#1F1F1F` di atas header; baca `site_settings.announcementText` atau fallback ambang free ongkir `D1` |
| `Header` | R1 | default, scrolled, mobile, mega-menu, search-dialog | Desktop (`> 768px`): Logo, Beranda, dropdown *Belanja* (`Muslim Pria`, `Muslim Anak`, `Moment` dengan `ChevronRight` yang membuka submenu 4 momen **flyout ke sisi kanan** `150 ms` `x: -6 → 0`, dan `Lihat semua` `/katalog` — juga aktif di `/produk/:slug`), Tentang Kami, Kontak Kami, Blog, indikator garis bawah aktif `layoutId`, search, ikon **Lacak Pesanan** icon-only (`/lacak`, `>= 44×44 px`), akun (dropdown ke `/akun?tab=profile\|orders\|wishlist\|password` tanpa Lacak Pesanan), cart badge. Mobile (`≤ 768px`): logo `FAZCH` kiri, Search + burger toggle kanan (dot/badge jumlah keranjang bila `cartCount > 0`). Mobile drawer (`h-dvh max-h-dvh overscroll-contain`, menyertakan `Lihat semua` & `Moment` nested disclosure) & Search Overlay (`role="dialog"`, `bg-black/50 backdrop-blur-[2px]`, `focus-visible:outline-none`, 4 kartu produk unggulan aktif saat kosong) dirender **di luar** `<header className="... backdrop-blur">` |
| `CartPanel` | R9 | empty, loading, filled, error | Dropdown/drawer desktop, full drawer mobile (`h-dvh max-h-dvh overscroll-contain`, kontrol `>= 44×44 px`) dengan focus trap & animasi `motion/react`; tampilkan rincian potongan bundle otomatis (`R5.3`, `R19.6`) |
| `CategoryTile` | R2 | default, hover, focus, video | Label selalu tampil di atas scrim bawah halus tanpa border kotak berulang; mendukung `imageUrl` (poster) + `videoUrl` opsional dari DB |
| `VideoBannerMedia` | R1, R2, R4, R5.4, R20 | image-only, playing, paused, reduced-motion, error-fallback | Komponen media monokrom: `<video playsInline muted loop preload="metadata" poster={imageUrl}>` saat `videoUrl` tersedia; patuh `prefers-reduced-motion`, tombol Play/Pause `≥ 44×44 px` (`aria-label`), fallback bersih ke `SafeImage` (`width`/`height` eksplisit) |
| `ProductCard` | R3 | default, hover(quick checkout), wishlisted, sold-out, loading | Kartu bersih berasio `5:7` tanpa dot swatch warna maupun badge berlebih, ikon cart + heart (`≥ 44×44px`), popup hitam "Checkout"; juga dipakai di `AccountPage` (`tab=wishlist`), `WishlistPage`, & live preview Admin |
| `MaterialCraftsmanshipSplit` | R5.1, R17.2 | editorial split | 2-kolom keunggulan bahan & jahitan FAZCH dari `site_settings.materialHighlight`, ditempatkan di halaman **Tentang Kami** (`/tentang`) di antara seksi alasan dan FAQ |
| `OccasionTabsSection` | R5.2 | `harian`, `shalat`, `formal`, `couple` | Tab filter dengan indikator pil geser `layoutId` tanpa reload penuh berdasarkan `Product.occasions`, horizontal snap-scroll di mobile (`overflow-x-auto snap-x flex-nowrap`), serta tombol CTA pill taktil kontras tinggi (`min-h-[44px]`, ikon panah geser) |
| `BundleBuilderSection` | R5.3 | showcase, configurator-modal | Banner editorial lebar penuh bergaya Athora + tab selector berindikator geser `layoutId` horizontal snap-scroll di mobile (`overflow-x-auto snap-x flex-nowrap`) yang membuka modal konfigurasi warna/ukuran tiap item (`>= 44×44 px`) + tautan **Panduan Ukuran** + 1-klik tambah ke keranjang |
| `LookbookSection` / `LookbookDrawer` | R5.4 | grid, drawer/modal open, video | Seksi **Inspirasi Gaya** berisi 3–4 entri editorial bersih tanpa pill badge clutter di atas foto; klik look membuka drawer/modal (`overscroll-contain`, `max-h-dvh`) ber-focus-trap dengan tombol pilihan `>= 44×44 px` |
| `WishlistButton` | R3, R15 | off, on, pending | Optimistic update |
| `PromoBanner` | R4 | single, carousel, campaign-2up, video | Jadwal & slot dari DB (`slot = 'promo'`); mendukung `videoUrl` opsional + komposisi asimetris `#1F1F1F` dan kartu kampanye 2-kolom |
| `RecommendationRow` | R5 | personalized, fallback | Maks. 6 (dipakai di PDP Produk Terkait / Home) |
| `BlogCard` | R6 | default | Thumbnail, kategori, tanggal |
| `FilterBar` / `SortSelect` | R7 | default, active | State di URL |
| `Swatch` / `SizeChip` | R8 | default, selected, disabled(sold out), error | Tercoret bila habis |
| `SizeGuideModal` | R8 | table, fit-finder | Teks, bukan gambar |
| `ShippingProgress` | R9 | below, reached | Bar + copy dinamis |
| `AreaSearchInput` | R10 | idle, typing, results, selected, error, loading | 1 kolom, baris hasil ≥ 44px |
| `ShippingOption` | R10 | default, selected, unavailable | Tarif + tanggal tiba |
| `PaymentStatus` | R12 | waiting, success, expired, failed | `aria-live` |
| `OrderTimeline` | R13 | per status | Timestamp + tombol salin resi |
| `Toast` / `OfflineBanner` | R16 | info, success, error | Auto-dismiss 2–4 dtk |
| `EmptyState` | R16 | cart, wishlist, search | Selalu ada CTA |
| `Accordion` | R17 | closed, open | Header kontras jelas, target ≥ 48px, transisi tinggi & opasitas halus berbasis `AnimatePresence` + `motion.div` |

Tombol: **primary** = hitam `#1F1F1F` teks `#FAFAFA` pill; **secondary** = outline 1.5px; **disabled** = `#EEEEEE`/`#CACACA`; **loading** = spinner + label "Memproses…".

### 3.2 Komponen Admin Panel (Terinspirasi FLUX, Monokrom)

| Komponen | Req | Fungsi & Perilaku |
|---|---|---|
| `AdminShell` | R18.1 | Sidebar kiri collapsible (260px ↔ 76px di desktop, drawer di mobile) dengan 4 grup (*Overview*, *Commerce*, *Content*, *System*), plus sticky top bar (`h-16`) |
| `CommandPaletteModal` | R18.1 | Shortcut `⌘K` / `Ctrl+K` & klik input search di top bar; navigasi halaman, cari order/produk/pelanggan, dan eksekusi aksi cepat |
| `AdminNotificationsPopover` | R18.1 | Lonceng top bar dengan indikator pesanan `pending_payment` / `paid` perlu diproses & varian stok menipis (≤ 3) |
| `KpiStatCard` | R21.2 | Kartu metrik monokrom (Pendapatan, Total Pesanan, Conversion Rate, AOV) dengan angka `tabular-nums` Urbanist & delta periode |
| `ConversionFunnelCard` | R21.2 | Grafik batang horizontal interaktif berbasis **Recharts** (`ResponsiveContainer` + `BarChart`, palet monokrom `#1F1F1F`/`#4B4B4B`, tooltip monokrom) untuk `view_item → add_to_cart → begin_checkout → payment_success` + ringkasan konversi antar-tahap |
| `RevenueTrendChart` | R21.2 | Grafik **Recharts** (`ResponsiveContainer` + `ComposedChart` / `AreaChart` + `Bar`, monokrom `#1F1F1F` / `#8E8E8E` / `#E1E1E1`) tren pesanan & pendapatan harian untuk rentang `7d / 30d / 90d` |
| `RegionalDistributionCard` | R21.2 | Daftar progress bar distribusi kota/provinsi pesanan (dari `orders.shipping_address`) tanpa PII |
| `OrderDetailDrawer` | R18.2 | Detail item, alamat, status, form update status & resi (tulis `order_events`), tombol "Buka WhatsApp Pelanggan" (`wa.me`), dan pemicu cetak Invoice/Packing Slip |
| `PrintableInvoiceSlip` | R18.2 | Tampilan faktur & packing slip monokrom dengan `@media print` langsung di dalam detail pesanan |
| `ProductEditorSheet` | R18.3 | Editor lengkap produk: info dasar, multi-select `occasions` (`harian`/`shalat`/`formal`/`couple`), deskripsi, selector `material` & `care`, multi-image uploader (validasi MIME/size + reorder/delete), variant builder (warna + swatch hex picker, ukuran, SKU, harga override, stok), dan live `ProductCard` preview |
| `AdminBundles` | R18.3 | CRUD Bundle Ayah & Anak / Paket Hemat: pilih produk & qty, atur diskon `%` atau `bundlePrice`, pratinjau nominal hemat (`Rp`), gambar, urutan, status aktif |
| `AdminLookbook` | R18.4 | CRUD Lookbook editorial: upload/URL foto poster (`imageUrl`) & video MP4/WebM opsional (`videoUrl`) + live preview, judul, caption, multi-tag produk, urutan, status aktif |
| `BannerSlotManager` | R1, R2, R4, R18.4 | Editor terpadu per `slot` (`hero`, `promo`, `category_tile`) dengan jadwal `starts_at`/`ends_at`, urutan, gambar poster, `videoUrl` opsional + upload `.mp4`/`.webm` & live preview, dan toggle aktif |
| `MarkdownPostEditor` | R6.4, R18.4 | Editor Markdown 2-kolom (tulis + pratinjau), status `draft` / `scheduled` / `published`, cover, SEO metadata |

## 4. Spesifikasi Halaman

### 4.1 Home (R1–R6, R17 — Alur 8 Blok Terinspirasi Athora, Monokrom Ketat)
Urutan seksi (dioptimalkan untuk LCP mobile ≤ 2,5s):
- **Top Chrome:** `AnnouncementBar` tipis `#1F1F1F` (`site_settings.announcementText` / ambang free ongkir `D1`), Skip Link aksesibel ke `#main-content`, + `Header` (sticky frosted white `#FFFFFF/95`, border `#EEEEEE`, dropdown *Belanja* ramping: `Muslim Pria`, `Muslim Anak`, expandable `Moment`; Mobile Drawer & Search Overlay dirender di luar `<header className="... backdrop-blur">`)
1. **Blok 1 — Full-Bleed Editorial Hero (`slot = 'hero'`):** dari DB dengan fallback aman:
   - **Komposisi Full-Bleed & Video Showcase:** foto studio atau video editorial (`videoUrl` MP4/WebM opsional dengan `imageUrl` sebagai `poster` wajib & `fetchPriority="high"` untuk LCP `R20.4`) memenuhi lebar viewport (`min-h-[76vh] lg:min-h-[86vh]`) tanpa bingkai samping, dengan framing wajah/subjek rapi (`object-[70%_18%]` / `object-top` aman). Video memakai `muted`, `loop`, `playsInline`, `preload="metadata"`, tidak autoplay saat `prefers-reduced-motion: reduce`, dan menyediakan tombol Play/Pause aksesibel (`≥ 44×44 px`, `aria-label`).
   - **Kontras & Scrim Minimal:** scrim tunggal tipis (`≤ 15%` atau gradien sudut teks bawah-kiri halus) sehingga fotografi busana dan model tetap tajam dan dominan, tanpa 3 lapis overlay gelap pekat.
   - **Tipografi & CTA:** headline **Urbanist** dominan skala `display`, subheadline **DM Sans** ringkas, serta satu `<Link>` CTA pill utama kontras tinggi (`#FAFAFA` teks `#1F1F1F`, `min-h-[48px]`) tanpa tombol sekunder "Lacak Pesanan" di Hero.
   - **Multi-Slide Crossfade:** saat `heroSlides.length > 1`, transisi crossfade halus (`≤ 200 ms`, menghormati `prefers-reduced-motion`), pause saat hover/focus, dengan tombol Pause/Play eksplisit, indikator slide minimal, & tombol navigasi prev/next (`≥ 44×44 px`).
2. **Blok 2 — Shop by Category (`slot = 'category_tile'`):** Pria / Anak / opsional Couple (`R2` — rasio 4:3, framing tanpa border kotak berulang, mendukung `videoUrl` + poster `imageUrl` via `VideoBannerMedia`, scrim bawah ringan, label + CTA selalu tampil, zoom halus `≤ 200 ms`).
3. **Blok 3 — Produk Terbaru:** grid 3 kolom desktop, 2 mobile dengan gutter lega (`20–32 px`) (`ProductCard` rasio `aspect-[5/7]` bersih tanpa swatch dot di kartu, zoom hover `scale-[1.03]` `≤ 200 ms`, tombol cepat keranjang/wishlist `≥ 44×44 px`, tombol popup hitam "Checkout", serta `<Link>` `Lihat Semua` & `Jelajahi Semua Koleksi`).
4. **Blok 4 — Banner Visual Promo/Video Kampanye FAZCH (`aspect-video` `16:9` Bersih):** bingkai video/media kampanye rasio murni `16:9` (`aspect-video`) agar video `1920×1080` tampil utuh tanpa terpotong/gepeng dan **100% bebas teks/CTA overlay** di atas video; headline **Urbanist**, subjudul, dan tombol CTA pill ditempatkan terpisah secara editorial di bawah/samping bingkai video (`slot = 'promo'` atau fallback kampanye FAZCH) — sementara blok Material berada di `/tentang`.
5. **Blok 5 — Koleksi per Momen & Multi-Banner Editorial (`slot = 'promo'`):** tab filter momen (`Harian`, `Shalat & Kajian`, `Formal / Hari Raya`, `Ayah & Anak`) dengan indikator pil geser `layoutId` dan horizontal snap-scroll di mobile (`overflow-x-auto snap-x flex-nowrap`) berdasarkan `Product.occasions` tanpa reload penuh, dilengkapi tombol CTA pill taktil (`min-h-[44px]`, fill/outline `#1F1F1F`), diikuti **Promo & Campaign Banners** (`R4`, `slot = 'promo'`, kondisional sesuai jadwal, dilengkapi kontrol Pause/Play carousel).
6. **Blok 6 — Bundle Ayah & Anak / Paket Hemat (`Bundle`):** judul terpusat ringkas + tab selector horizontal snap-scroll di mobile + banner showcase editorial lebar penuh dengan ringkasan harga hemat & CTA "Pilih Warna & Ukuran" yang membuka modal konfigurasi warna/ukuran tiap item (`>= 44×44 px`, termasuk akses **Panduan Ukuran**) + 1-klik tambah seluruh item ke keranjang (`R19.6`).
7. **Blok 7 — Inspirasi Gaya (`Lookbook`):** grid 3–4 kartu editorial bersih tanpa pill badge berlebih di atas foto; klik look membuka drawer/modal (`overscroll-contain`) ber-focus-trap untuk memilih varian (`>= 44×44 px`) dan menambahkan produk yang di-tag langsung ke keranjang / beli langsung.
8. **Blok 8 — Ulasan Terverifikasi (`D7` kondisional), Jurnal & Panduan (`Blog` 3 artikel `R6`), Trust Band (`R17`), & Footer (`R17.5`):** ulasan hanya tampil bila ada ulasan terverifikasi (`D7`), 3 artikel terbaru, Trust band `#1F1F1F`, dan Footer + newsletter (`>= 44×44 px`).

#### 4.1A Pedoman Ritme Editorial & Card Breathing Room (Desktop & Responsif)
- **Ritme Seksi (`§2.3`):** seluruh seksi utama di Home memakai padding vertikal `64 px` (`py-16`) hingga `80 px` (`lg:py-20`) di desktop dengan gutter grid bersih (`gap-x-5 gap-y-10 md:gap-x-8 md:gap-y-12`).
- **Proporsi `ProductCard`:** rasio gambar studio potret tinggi (`aspect-[5/7]` untuk komposisi editorial yang lega), permukaan `#F5F5F5`/`#EAEAEA` dengan border hairline `#E1E1E1`, zoom gambar halus `scale-[1.03]` (`≤ 200 ms`), floating quick-checkout pill `#1F1F1F` pada hover/focus desktop, serta kontras jelas antara micro-label **DM Sans** (`11 px` uppercase tracked) dan judul produk **Urbanist** (`15–16 px` semibold).
- **Konsistensi Permukaan & Border:** kartu Category Tiles, Material Split, Occasion Tabs, Bundle, Lookbook, Blog, Katalog, Header, dan Primitives memakai border `#E1E1E1`, permukaan `#FFFFFF`/`#F5F5F5`, serta garis fokus `#1F1F1F` secara seragam tanpa warna di luar palet monokrom `§2.1`.

### 4.2 Katalog (R7)
Bilah kontrol atas bergaya Nike: judul kategori + jumlah produk di kiri, tombol **"Tampilkan Filter" / "Sembunyikan Filter"** (`>= 44px`) dan dropdown **Urutkan** di kanan; drawer filter monokrom geser/collapsible berbasis `motion/react` (Kategori, Momen Pemakaian, Warna swatch, Ukuran chip, Rentang Harga) di desktop maupun slide-over sheet di mobile, sehingga grid produk (menggunakan `ProductCard` bersih tanpa swatch warna) melebar penuh 3–4 kolom saat filter ditutup; state tetap tersimpan di URL (`kategori`, `momen`, `warna`, `ukuran`, `harga`, `urut`, `hal`); paginasi; EmptyState + tombol "Hapus Filter" bila 0 hasil.

### 4.3 PDP (R8)
Kiri: galeri gambar (utama rasio 3:4 + thumbnail strip dengan border aktif `#1F1F1F`, otomatis sinkron saat swatch warna diganti). Kanan: breadcrumb/collection label, nama produk, rating terverifikasi (disembunyikan bila 0 ulasan sesuai D7), harga `h1` + `compare_price` coret, swatch warna, size chips (tercoret bila stok 0, label "Sisa N" bila ≤ 3), link "Panduan Ukuran" (membuka tabel teks responsif), badge kebijakan tukar ukuran (kondisional `site_settings.exchange_policy_enabled`), qty stepper, **Beli Langsung** (primary penuh) + **Keranjang** (secondary outline), serta accordion Detail Bahan (`material`), Perawatan (`care`), & Pengiriman. Bawah: Produk Terkait + Ulasan terverifikasi ("Ulasan"). Mobile: sticky bottom action bar.

### 4.4 Cart Panel (R9)
Judul "Keranjang (N item)", daftar item dengan kontrol qty & hapus, `ShippingProgress` (dari `site_settings`), quick add-on pelengkap (R5.6), pemilih kota/kecamatan tujuan + estimasi ongkir real-time, subtotal, estimasi ongkir (atau "Ongkir dihitung setelah pilih tujuan"), total sementara, dan tombol "Bayar Sekarang".

### 4.5 Checkout (R10–R12)
Satu halaman dua kolom (desktop) / bertumpuk (mobile): kiri **Detail Informasi** (nama, WA + microcopy privasi, `AreaSearchInput` 1 kolom, alamat lengkap, checkbox "Ingat data saya" + tautan "Hapus data tersimpan" dengan dialog konfirmasi), **Metode Pengiriman** (tarif + tanggal tiba estimasi), **Metode Pembayaran** (QRIS, VA BCA/Mandiri/BRI/BNI, GoPay/ShopeePay/DANA + panduan ringkas alur pembayaran); kanan **Ringkasan Pesanan** sticky (item, Subtotal, Ongkir, Total identik dengan Cart Panel) + "Pesan Sekarang".

### 4.6 Pembayaran & Sukses (R12)
Midtrans Snap / layar status dengan `PaymentStatus` (countdown timer 15 menit, status realtime/polling, instruksi bayar, tombol 1-ketukan buat kode bayar baru / ganti metode bila expired/gagal). Sukses: nomor pesanan, ringkasan, tautan Track Order, opsi simpan riwayat ke akun (R14.6, dilengkapi toggle tampil/sembunyi kata sandi `≥ 44×44 px`).

### 4.7 Track Order (R13)
Form (no. pesanan + WA) → stepper status 4 tahap + info kurir & tombol salin nomor resi + Riwayat Pengiriman bertimestamp terbalik + tombol kontak CS WA (+ pengajuan tukar ukuran bila diaktifkan D2).

### 4.8 Akun (R14, R15) & Wishlist
- **Belum Login (Masuk / Daftar Akun):** tampilan minimal D2C terinspirasi alur masuk/daftar Nike dalam monokrom ketat FAZCH (`#1F1F1F`, **Urbanist + DM Sans**): kolom editorial terpusat (`max-w-[440px]`), tanpa kotak border luar yang berat, logo `FAZCH` + headline Urbanist tegas (`Masuk atau Daftar Akun FAZCH`), input minimal dengan ruang napas lega, peralihan mode halus (`Masuk` / `Daftar Akun`), tombol submit pill penuh `#1F1F1F`, tombol mata tampil/sembunyi kata sandi (`≥ 44×44 px`), dan pesan validasi inline bersih.
- **Sudah Login:** Sidebar (atau horizontal scrollable pill tabs berindikator geser `layoutId` di mobile `< lg`) tersinkron ke URL `?tab=profile|password|orders|wishlist`: **Profil** (foto avatar maks. 5 MB via Supabase Storage bucket `avatars` dengan preview/unggah/hapus + nama, email, no. telp, CRUD alamat dengan konfirmasi hapus), **Ubah Kata Sandi**, **Pesanan Saya** (skeleton loading & error retry UI; tombol "Lacak" mengarah ke `/lacak?orderNo=...`), **Wishlist Saya** (render inline `ProductCard` di dalam area konten utama), dan **Keluar**. Tab `Lacak Pesanan` dihapus dari Profil & dropdown akun Header; pelacakan tetap diakses dari ikon Navbar & `/lacak`. Seluruh input kata sandi (Masuk, Daftar, Ubah Kata Sandi, Admin Login) memakai tombol tampil/sembunyi mata (`≥ 44×44 px`). `/wishlist` dan `/lacak` tetap berfungsi sebagai halaman standalone dan `WishlistPage` menggunakan `ProductCard` secara konsisten.

### 4.9 Blog (R6), About, Kontak, Privasi, 404 (R17)
- `/blog`: header editorial + filter kategori berindikator geser `layoutId` horizontal snap-scroll di mobile + **featured lead editorial split** untuk artikel terbaru + grid 2–3 kolom artikel berikutnya tanpa rantai titik metadata + paginasi (tersinkron ke URL `?kategori=&hal=`); `/blog/[slug]`: tipografi editorial nyaman baca (`max-w-2xl`), estimasi waktu baca, artikel terkait terkurasi, CTA produk terkait, dan SEO meta tags.
- `/tentang`: komposisi luxury-minimalist monokrom dengan hero editorial asimetris Urbanist tegas, integrasi bersih 4 alasan utama + **Value & Material Craftsmanship** (`site_settings.materialHighlight`) tanpa kotak border berulang, dan FAQ accordion beranimasi halus (`#faq` dengan `scroll-mt-28`) dari DB.
- `/kontak`: info kontak (WA, email, alamat, jam kerja), peta lokasi, dan form pesan cepat menuju WhatsApp.
- `/privasi`: penjelasan penyimpanan lokal & penggunaan nomor WhatsApp.
- `404`: angka display `124px` "404" + "Page not Found" + tombol Back To Home & akses pencarian.

### 4.10 Admin Panel Monokrom Terstruktur (R18, R21)
Terinspirasi struktur navigasi dan kejelasan informasi FLUX Dashboard, **diterjemahkan 100% ke sistem monokrom editorial FAZCH** (`#FFFFFF` / `#F5F5F5` / `#E1E1E1` / `#1F1F1F`, status `#2E7D5B` / `#B26A00` / `#C62828` saja):

1. **Struktur Navigasi Sidebar (4 grup, tanpa modul SaaS/DevTools/Finance):**
   - **Overview:** `Dashboard & Analytics` (`/admin?view=overview`)
   - **Commerce:** `Orders` (dengan badge jumlah pending/perlu diproses), `Products`, `Bundles`, `Categories`, `Customers`
   - **Content:** `Hero & Banners` (slot manager: `hero`, `promo`, `category_tile`), `Lookbook`, `Blog`
   - **System:** `Settings & FAQ` (tab: Store Settings + Announcement/Material, FAQ CRUD, Users / Admin Role)
2. **Top Bar & Command Palette (`⌘K`):**
   - Input trigger `⌘K` untuk membuka modal pencarian cepat (lompat ke menu termasuk **Bundles** & **Lookbook**, cari ID pesanan, cari produk, cari pelanggan, atau buat produk baru).
   - Quick CTA `+ Tambah Produk`, indikator notifikasi pesanan baru/stok tipis, dan avatar admin + tombol keluar.
3. **Alur & Fitur Tiap View Admin:**
   - **Overview & Analytics:** Filter periode `7d / 30d / 90d`, 4 KPI cards (`Pendapatan`, `Total Pesanan`, `Conversion Rate`, `AOV`), `ConversionFunnelCard`, grafik tren order/pendapatan, Top Products, dan distribusi wilayah pengiriman.
   - **Orders:** Filter tabs (`Semua`, `Pending`, `Perlu Diproses`, `Dikirim`, `Selesai`, `Expired`), tabel pesanan, `OrderDetailDrawer` dengan update status + input resi (otomatis tulis `order_events`), tombol `Buka WhatsApp Pelanggan` (`wa.me` pre-filled), dan modal/panel cetak **Invoice / Packing Slip** (`window.print()`).
   - **Customers:** Tabel agregasi pelanggan dari `orders` + `profiles` (termasuk guest checkout, dikelompokkan per nomor WA/email/user) menampilkan total pesanan, total belanja (LTV), tanggal order terakhir, dan riwayat order pelanggan.
   - **Products:** Tabel produk dengan **edit stok cepat inline** per varian + tombol `Edit` / `Duplikat` / `Hapus` / `Tambah Produk` yang membuka `ProductEditorSheet` lengkap (detail dasar, multi-select `occasions`, `material` & `care` selector, multi-image uploader/reorder/delete, variant builder warna+swatch hex/ukuran/SKU/harga/stok, dan live `ProductCard` preview).
   - **Bundles:** CRUD paket hemat / Bundle Ayah & Anak (`title`, `slug`, `subtitle`, `description`, `imageUrl`, produk & qty, `discountPercent` atau `bundlePrice`, pratinjau hemat, urutan, toggle aktif).
   - **Categories:** CRUD kategori (`name`, `slug`, `description`, `image_url`, `sort_order`, `is_active`).
   - **Hero & Banners:** Sub-tab per slot (`Home Hero`, `Promo Banner`, `Category Tile`) dengan editor judul, subjudul/eyebrow, CTA, URL, gambar poster, `videoUrl` opsional (`.mp4`/`.webm`) + upload video & live video/poster preview, jadwal `starts_at`/`ends_at`, urutan, dan status aktif.
   - **Lookbook:** CRUD media editorial Lookbook (`title`, `caption`, `imageUrl` poster, `videoUrl` opsional + upload video & live video/poster preview, tag multi-produk `productIds`, urutan, toggle aktif).
   - **Blog:** Daftar artikel + editor Markdown dengan live preview, status `draft` / `scheduled` / `published`, tanggal publikasi, cover, kategori, slug, SEO title/desc, dan produk terkait.
   - **Settings:** Sub-tab `Toko & Pengiriman` (`free_shipping_threshold`, `announcementText`, `materialHighlight`, `exchange_policy_*`, kontak, map, adapter `ShippingProvider` D3), `FAQ`, dan `Users & Role` (tabel `profiles` untuk toggle role `user` ↔ `admin`).

## 5. Data Model (Supabase / Postgres)

Skema resmi didefinisikan di `supabase/migrations/20261201_init.sql` (beserta data awal di `supabase/seed.sql`). Seluruh primary key memakai `text default gen_random_uuid()::text` agar kompatibel 1:1 dengan ID seed deterministik (`cat-pria`, `prod-arkan`, `ord-demo-1`) maupun ID dinamis server.

```sql
-- Katalog
create table categories (
  id text primary key default gen_random_uuid()::text,
  slug text unique not null,
  name text not null,
  description text not null default '',
  image_url text not null default '',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table products (
  id text primary key default gen_random_uuid()::text,
  category_id text references categories(id) on delete set null,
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
  occasions text[] not null default '{}', -- ('harian' | 'shalat' | 'formal' | 'couple')
  sold_count int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table product_images (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references products(id) on delete cascade,
  url text not null,
  alt text not null default '',
  sort_order int not null default 0
);

create table product_variants (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references products(id) on delete cascade,
  color_name text not null,
  color_hex text not null,
  size text not null,
  sku text unique not null,
  price int check (price is null or price >= 0),
  stock int not null default 0 check (stock >= 0),
  reserved int not null default 0 check (reserved >= 0)
);

create table size_charts (
  id text primary key default gen_random_uuid()::text,
  category_id text references categories(id) on delete set null,
  category_slug text unique not null,
  title text not null,
  note text not null default '',
  rows jsonb not null default '[]'::jsonb
);

create table reviews (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references products(id) on delete cascade,
  order_item_id text,
  author_name text not null,
  verified boolean not null default true,
  rating int not null check (rating between 1 and 5),
  body text not null,
  variant_label text not null default '',
  status text not null default 'published' check (status in ('pending', 'published', 'hidden')),
  created_at timestamptz not null default now()
);

-- Transaksi
create table orders (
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

create table order_items (
  id text primary key default gen_random_uuid()::text,
  order_id text not null references orders(id) on delete cascade,
  variant_id text references product_variants(id) on delete set null,
  product_id text not null default '',
  product_slug text not null default '',
  name_snapshot text not null,
  color_name text not null default '',
  size text not null default '',
  image_url text not null default '',
  price_snapshot int not null,
  qty int not null check (qty > 0)
);

create table order_events (
  id text primary key default gen_random_uuid()::text,
  order_id text not null references orders(id) on delete cascade,
  status text not null,
  title text not null default '',
  note text not null default '',
  created_at timestamptz not null default now()
);

create table payment_events (
  id text primary key default gen_random_uuid()::text,
  order_id text references orders(id) on delete cascade,
  idempotency_key text unique,
  raw jsonb not null default '{}'::jsonb,
  signature_ok boolean not null default false,
  created_at timestamptz not null default now()
);

-- Pengguna
create table profiles (
  id text primary key default gen_random_uuid()::text,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  email text unique,
  full_name text not null default '',
  phone text not null default '',
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  password_hash text,
  cart_items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table addresses (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references profiles(id) on delete cascade,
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

create table wishlists (
  user_id text not null references profiles(id) on delete cascade,
  product_id text not null references products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- Konten, Banner Slot & Pengaturan
create table banners (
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

create table posts (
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

create table faqs (
  id text primary key default gen_random_uuid()::text,
  question text not null,
  answer text not null,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table bundles (
  id text primary key default gen_random_uuid()::text,
  slug text unique not null,
  title text not null,
  subtitle text not null default '',
  description text not null default '',
  image_url text not null default '',
  items jsonb not null default '[]'::jsonb, -- [{productId, qty}]
  discount_percent int check (discount_percent is null or (discount_percent between 1 and 80)),
  bundle_price int check (bundle_price is null or bundle_price >= 0),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table lookbooks (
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

create table site_settings (
  key text primary key,
  value jsonb not null
);

-- Analitik Funnel (tanpa PII — R21.3) & Newsletter
create table analytics_events (
  id text primary key default gen_random_uuid()::text,
  event_name text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table newsletter_subscribers (
  email text primary key,
  created_at timestamptz not null default now()
);

-- Indeks performa
create index idx_products_category_active on products (category_id, is_active, created_at desc);
create index idx_variants_product on product_variants (product_id);
create index idx_orders_status_created on orders (status, created_at desc);
create index idx_orders_phone on orders (customer_phone);
create index idx_order_events_order on order_events (order_id, created_at desc);
create index idx_banners_slot_active on banners (slot, is_active, sort_order);
create index idx_posts_status_pub on posts (status, published_at desc);
create index idx_analytics_event_created on analytics_events (event_name, created_at desc);
```

Status order: `pending_payment → paid → processing → shipped → delivered → completed`; cabang: `expired`, `cancelled`, `failed`, `exchange_requested` (opsional).

Kunci `site_settings` standar:
- `free_shipping`: `{ enabled: boolean, threshold: number }` (`D1`)
- `announcement`: `{ announcementText?: string }`
- `material_highlight`: `{ eyebrow: string, title: string, subtitle: string, body: string, imageUrl: string, highlights: string[], ctaLabel: string, ctaUrl: string }`
- `exchange_policy`: `{ enabled: boolean, days: number, summary: string, terms: string }` (`D2`)
- `contact`: `{ whatsapp: string, email: string, address: string, hours: string, mapEmbedUrl?: string }`
- `shipping_provider`: `{ mode: 'mock' | 'biteship' | 'rajaongkir' }` (`D3`)

## 6. API / Route Handlers

| Route | Metode | Fungsi | Req |
|---|---|---|---|
| `/api/bootstrap` | GET | Muat kategori, produk, slot banner (`hero`/`promo`/`category_tile`), bundles aktif, lookbooks aktif, artikel, FAQ, settings | R1–R6, R17 |
| `/api/shipping/areas?q=` | GET | Pencarian area 1 kolom | R10 |
| `/api/shipping/rates` | POST | Tarif per layanan (area + berat) | R9, R10 |
| `/api/cart/validate` | POST | Validasi stok, hitung ulang harga + diskon bundle server-side | R5.3, R9, R10, R19.6 |
| `/api/orders` | POST | Buat order + reservasi stok + hitung ulang harga/bundle/ongkir + Snap token | R12, R19.6 |
| `/api/payments/notify` | POST | Webhook Midtrans (verifikasi signature, idempoten) | R12 |
| `/api/orders/[no]/status` | GET | Status untuk polling/realtime (butuh no + WA) | R12, R13 |
| `/api/track` | POST | Track order (no + WA, rate limited) | R13 |
| `/api/recommendations` | GET | Rekomendasi (riwayat + fallback) | R5 |
| `/api/analytics` | POST | Catat event funnel tanpa PII | R21 |
| `/api/admin/overview?period=7d\|30d\|90d` | GET | KPI, funnel, tren, top products, wilayah, orders, produk, bundles, lookbooks, kategori, pelanggan, konten | R18, R21 |
| `/api/admin/products` / `[id]` | POST / PATCH / DELETE | CRUD lengkap produk, `occasions`, gambar, & varian + inline stok | R18.3 |
| `/api/admin/bundles` / `[id]` | POST / PATCH / DELETE | CRUD paket hemat / Bundle Ayah & Anak | R5.3, R18.3 |
| `/api/admin/lookbooks` / `[id]` | POST / PATCH / DELETE | CRUD editorial Lookbook ("Shop the Look") | R5.4, R18.4 |
| `/api/admin/categories` / `[id]` | POST / PATCH / DELETE | CRUD kategori | R18.3 |
| `/api/admin/orders/[id]` | PATCH | Update status + resi → tulis `order_events` | R18.2 |
| `/api/admin/banners` / `[id]` | POST / PATCH / DELETE | Kelola slot `hero`, `promo`, `category_tile` | R1, R2, R4, R18.4 |
| `/api/admin/posts` / `[id]` | POST / PATCH / DELETE | Kelola artikel Markdown (`draft`/`scheduled`/`published`) | R6.4, R18.4 |
| `/api/admin/faqs` / `[id]` | POST / PATCH / DELETE | Kelola FAQ | R17.3, R18.4 |
| `/api/admin/settings` | PATCH | Kelola `site_settings` (`D1–D3`, announcement, material highlight, kontak) | R18.4 |
| `/api/admin/users` / `[id]/role` | GET / PATCH | Lihat daftar user & ubah `profiles.role` (`user`/`admin`) | R18.4 |
| `/api/admin/upload` | POST | Upload media tervalidasi (gambar JPEG/PNG/WebP maks. 5 MB & video MP4/WebM maks. 15 MB, validasi MIME + magic-byte/header) ke Storage / folder media | R18.3, R18.4 |
| `/api/auth/avatar` | POST / DELETE | Unggah/hapus foto profil avatar pengguna (JPEG/PNG/WebP maks. 5 MB, magic-byte check) ke Supabase Storage bucket `avatars` atau fallback lokal | R14.3 |

Validasi skema (Zod) di semua handler; respon error seragam `{code, message, fields?}`.

## 7. Alur Pembayaran

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as App Server
  participant S as Supabase / Store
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
  S-->>B: Realtime / polling status → layar sukses
```

Expired: job terjadwal (Supabase cron / Vercel cron / sweeper server) melepas reservasi dan menandai `expired`. Webhook yang datang terlambat diproses idempoten.

## 8. Persistensi Lokal (R11)

Kunci `fazch:v1:*`, nilai JSON dengan `{version, updatedAt, data}`:

| Kunci | Isi |
|---|---|
| `cart` | `[{variantId, qty}]` (harga selalu diambil ulang dari server) |
| `wishlist` | `[productId]` |
| `recent` | `[productId]` maks. 12 |
| `checkout` | `{name, phone, areaCode, areaLabel, city, district, postalCode, streetAddress, shippingRateId, paymentMethod, remember}` |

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

- **RLS default deny.** Kebijakan ringkas di `supabase/migrations/20261201_init.sql`:
  - `categories/products/product_images/product_variants/size_charts/reviews(published)/banners/bundles/lookbooks/posts(published)/faqs/site_settings`: `select` publik (`anon`, `authenticated`); tulis hanya `role='admin'` (via `is_admin()` helper) atau `service_role`.
  - `orders/order_items/order_events`: `select` untuk pemilik (`user_id = auth.uid()::text`) atau admin; **tamu mengakses lewat route server** (`service_role` pada `/api/track` dan `/api/orders/:no/status`), tidak langsung ke tabel.
  - `profiles/addresses/wishlists`: hanya pemilik (`auth_user_id = auth.uid()` / `id = auth.uid()::text`); admin baca/ubah `profiles.role` via service-guarded admin route dengan proteksi anti-self-demotion & anti-last-admin removal.
  - `payment_events`, `analytics_events`, & `newsletter_subscribers`: insert server/service role (atau insert terkontrol di route API); select hanya admin / `service_role`.
- Admin = Supabase Auth + kolom `role` (atau password ter-hash `scrypt` berbasis `ADMIN_PASSWORD` env / first-run bootstrap pada mode Express); cek role di server dan di RLS. Tidak ada PIN hardcoded.
- Secret hanya di env server Vercel (`MIDTRANS_SERVER_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, `ADMIN_PASSWORD`, `SHIPPING_API_KEY`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`); `VITE_*` hanya untuk nilai publik (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_MIDTRANS_CLIENT_KEY`).
- Rate limit pada `/api/track`, `/api/orders`, login user, dan login admin. Header keamanan (`X-Content-Type-Options`, `Referrer-Policy`, CSP, HSTS).
- Upload media: validasi MIME + magic-byte/header container untuk gambar (`image/jpeg`, `image/png`, `image/webp`, maks. 5 MB) dan video showcase (`video/mp4` dengan box `ftyp`, `video/webm` dengan header EBML `0x1A45DFA3`, maks. 15 MB), sanitasi/generate nama file baru, simpan ke **Cloudflare R2** (via URL publik HTTPS) atau Supabase Storage bucket publik-baca / admin-tulis (`product-media`, `editorial-media`), dengan fallback lokal `/uploads/` di dev.

## 11. Performa & Aksesibilitas (R20)

- RSC + ISR untuk katalog/blog/home di target Next.js; PDP revalidate saat stok berubah (on-demand).
- `next/image` / `SafeImage` + `sizes` + `loading="lazy"`; font Urbanist & DM Sans dengan `display: swap`.
- Skeleton memakai `--surface-placeholder`. Sistem gerak 4 lapis (`motion/react` + `MotionConfig reducedMotion="user"`, kurva `[0.16, 1, 0.3, 1]`, durasi ≤ 200 ms): (1) transisi halaman ~180 ms (`AnimatePresence` + `opacity` / `y: 6→0`), (2) indikator tab & navigasi geser (`layoutId`), (3) animasi flyout, drawer, dialog, & accordion halus, dan (4) mikro-interaksi taktil (`whileTap={{ scale: 0.98 }}`, zoom gambar `1.03×`, denyut ikon hati wishlist). Seluruh animasi menghormati `prefers-reduced-motion`.
- Semantik HTML, label form, `aria-live` untuk toast/timer/status, `aria-expanded` untuk accordion/dropdown, urutan fokus logis, kontras ≥ 4,5:1.

## 12. Analytics (R21)

Event dikirim lewat util tunggal `track(event, payload)` (`src/utils/analytics.ts`) tanpa data pribadi (strip key PII). Funnel utama yang dihitung: `view_item` → `add_to_cart` → `begin_checkout` → `payment_initiated` → `payment_success`. Abandonment = `begin_checkout` tanpa `payment_success`. Admin Overview menampilkan filter `7d / 30d / 90d`, KPI (Pendapatan, Total Pesanan, Conversion Rate, AOV), visualisasi funnel, tren harian, top products, dan distribusi wilayah.

## 13. Strategi Pengujian

| Level | Cakupan | Alat |
|---|---|---|
| Unit | Kalkulasi total/ongkir, validasi WA, migrasi skema lokal, rekomendasi, agregasi funnel/customer | Node test / Vitest |
| Integrasi | Webhook idempoten, RLS (user A tidak bisa baca order user B), reservasi stok, upload validasi & role guard admin | Vitest + Supabase local / supertest |
| E2E | Tamu: katalog → PDP → cart → checkout → bayar (sandbox) → track; wishlist; EC-2/3/5; Admin CRUD & order status | Playwright |
| A11y | Axe pada halaman utama & admin, navigasi keyboard (`⌘K`, modal, focus ring) | axe + manual |
| Uji pengguna nyata | 5 pengguna per putaran setelah staging siap, task = alur beli tamu | Moderated, skrip dari dokumen Phase 5 |

Metrik uji pengguna (SEQ, SUS, TCR) hanya dilaporkan dari **sesi nyata**, bukan dari dokumen simulasi.

## 14. Jejak Dokumen Design Thinking → Spec

| Dari dokumen | Dipakai | Diubah / dibuang |
|---|---|---|
| 4 pilar friksi (pembayaran, ongkir, akun paksa, kepercayaan ukuran) | R9, R10, R12, R8.6–8.9 | Angka persentase dianggap hipotesis |
| Express Guest Checkout | R10, R11 | Tidak butuh WA Magic Token di MVP |
| Cart Drawer + progress free ongkir | R9 | Jadi dropdown/drawer di desktop |
| 1-field address + localStorage | R10.3, R11 | — |
| Dynamic QRIS & webhook | R12 | Lewat Midtrans Snap, bukan integrasi custom |
| Fit Finder, return portal | R8.8–9, R13.6 | SHOULD/COULD; kebijakan tukar = D2 |
| Plus/Delta Phase 5 (quick add-on, microcopy WA, toast salin, auto-retry, accordion kontras) | R5.6, R10.8, R12 (toast), R16 EC-2, Accordion | — |
| FLUX Dashboard Reference | R18, R21 (shell collapsible, `⌘K`, KPI/funnel/trend/regional cards, order drawer) | Dibuang aksen biru/gradien SaaS & modul non-e-commerce (CRM, Mail, Chat, Files, Kanban, Dev Tools, Billing/Invoices terpisah) |
| Bottom nav 4 tab, bottom sheet, token biru, 2 font weight | — | Dibuang (desktop-first, monokrom) |
| Copy streetwear (Boxy Tee, Cargo Pants) | — | Diganti produk busana muslim pria/anak |
