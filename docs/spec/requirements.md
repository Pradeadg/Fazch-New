# FAZCH — requirements.md

> Spec-driven development (format Kiro): `requirements.md` → `design.md` → `tasks.md`.
> Produk: toko online busana muslim pria & anak (D2C), desktop-first + responsif, visual monokrom editorial.

## 0. Konteks & Sumber Kebenaran

| Hal | Sumber yang dipakai |
|---|---|
| Alur, prinsip UX, edge case | 5 dokumen design thinking (empathy → test) |
| Visual (warna, tipografi, spacing, radius) | `FAZCH – Design token inventory` + frame desain (arahan visual saja) |
| Admin UX & layout shell | Referensi struktur FLUX Dashboard (hanya shell, command palette, analitik & commerce widgets; **monokrom ketat**, tanpa aksen biru/gradien SaaS) |
| Brand & produk | Busana muslim pria & anak (BUKAN streetwear seperti di dokumen) |
| Stack target produksi | Next.js (App Router) / React 19, Tailwind CSS, Supabase (Postgres, Auth, Storage, Realtime), Midtrans, deploy Vercel |
| Stack prototipe repo saat ini | React 19 + Vite 8 + Tailwind CSS v4 + Express (`server.ts`) + JSON store (`data/fazch-store.json`), dengan kontrak API & skema yang sejajar menuju Supabase |

**Catatan integritas data.** Angka di dokumen design thinking (84,8% cart abandonment, SUS 83,5, TCR 100%, dst.) berasal dari riset AI dan simulasi, **bukan** pengujian pengguna nyata. Di spec ini semuanya diperlakukan sebagai **hipotesis desain**. Baseline nyata baru diukur setelah launch (lihat R21).

**Konvensi.** Acceptance criteria memakai notasi EARS: `WHEN <kondisi> THEN sistem SHALL <perilaku>`. Prioritas: **[MUST]** MVP, **[SHOULD]** rilis berikutnya, **[COULD]** jika sempat.

---

## R1 — Navigasi, Announcement Bar & Hero Home [MUST]
**User story:** Sebagai pengunjung, saya ingin langsung paham FAZCH menjual apa, melihat promo/ongkir gratis aktif, dan bisa menuju koleksi dengan cepat.

1. WHEN halaman Home dimuat THEN sistem SHALL menampilkan Announcement Bar tipis (`#1F1F1F`) di atas header yang membaca teks pengumuman dinamis dari `site_settings` (`announcement_text`) atau otomatis dari ambang free ongkir aktif (`D1`), diikuti skip link aksesibel ke `#main-content` dan header (logo, Beranda, Mega Menu *Belanja* yang juga aktif di `/produk/:slug`, Tentang Kami, Kontak Kami, Blog, search, ikon **Lacak Pesanan** icon-only di desktop `> 768px` tanpa label teks terlihat `>= 44×44 px` dengan `aria-label="Lacak Pesanan"` & `title="Lacak Pesanan"`, akun, dan cart dengan badge jumlah) serta hero editorial dengan headline, subheadline, gambar/video dominan, kontrol Pause/Play carousel (`≥ 44×44 px`), dan CTA `<Link>` utama saja (tanpa tombol "Lacak Pesanan" di dalam hero, serta scrim minimal `≤ 15%` atau scrim sudut teks halus agar fotografi busana tetap tajam).
2. WHEN pengunjung membuka dropdown *Belanja* THEN sistem SHALL menampilkan dropdown bersih yang berisi: **Muslim Pria** (`/katalog?kategori=muslim-pria`), **Muslim Anak** (`/katalog?kategori=muslim-anak`), **Moment** (pada desktop `> 768px`, hover atau klik `Moment` dengan ikon `ChevronRight` membuka submenu 4 momen pemakaian secara **flyout ke sisi kanan** sejajar panel *Belanja* dengan fade + geser horizontal `150 ms`, bukan mengembang ke bawah; mendukung fokus keyboard & `Escape`), dan **Lihat semua** (`/katalog`), tanpa kolom *Kurasi* maupun kartu *Sorotan Pilihan*.
3. WHEN pengunjung menekan CTA hero THEN sistem SHALL membawa ke URL tujuan hero (default halaman katalog semua produk).
4. WHILE viewport ≤ 768px THEN sistem SHALL menampilkan logo `FAZCH` di kiri serta tombol **Search** dan tombol **hamburger** di sisi **kanan** header mobile (area sentuh `≥ 44×44 px`, dengan dot/badge jumlah keranjang bila `cartCount > 0`), merender drawer hamburger khusus mobile (`≤ 768px`) dan Search Overlay **di luar** `<header className="... backdrop-blur">` (sebagai sibling atau portal ke `document.body`) dengan `h-dvh max-h-dvh overscroll-contain` agar `backdrop-filter` tidak menjebak `fixed inset-0`, serta merender isi drawer yang bersih, lapang, dan cerminan langsung navbar desktop (`Beranda`, `Belanja` → `Muslim Pria`, `Muslim Anak`, `Moment` nested disclosure, `Lihat semua`, `Tentang Kami`, `Kontak Kami`, `Blog`) beserta baris aksi bersih untuk `Keranjang (N)`, `Lacak Pesanan` (`/lacak`), dan `Akun / Masuk`, yang dapat ditutup bersih dengan tombol `Escape` atau klik backdrop.
5. WHEN data slot hero (`banners` dengan `slot = 'hero'`) tersedia dan aktif THEN Home SHALL merender slide hero dari database secara dinamis (termasuk dukungan multi-slide, tombol Pause/Play, & pause saat hover/focus) tanpa memerlukan perubahan kode.
6. WHEN banner hero memiliki `videoUrl` opsional (MP4/WebM) THEN sistem SHALL merender video latar `<video>` bisu (`muted`, `loop`, `playsInline`, `preload="metadata"`) dengan `imageUrl` sebagai poster/fallback wajib (`R20.4` LCP), menghormati `prefers-reduced-motion` (tidak autoplay saat reduced motion aktif), menyediakan tombol Play/Pause aksesibel (`≥ 44×44 px`, `aria-label`), dan fallback bersih ke `SafeImage` bila gagal muat.
7. WHEN tombol Search ditekan THEN sistem SHALL membuka Search Overlay (`role="dialog"`, `aria-modal="true"`, `useFocusTrap`, `overscroll-contain`) dengan backdrop gelap penuh viewport (`bg-black/50 backdrop-blur-[2px]`), input bebas outline hitam (`focus-visible:outline-none appearance-none`), saran produk aktif (`p.isActive`) saat mengetik ≥ 2 karakter, reset query saat tutup/buka ulang, dan grid 4 kartu produk unggulan aktif (`grid-cols-2 sm:grid-cols-4`) saat query kosong.

## R2 — Kartu Kategori Pria / Anak (di bawah hero) [MUST]
**User story:** Sebagai pengunjung, saya ingin memilih koleksi pria atau anak dengan satu klik.

1. WHEN Home dimuat THEN sistem SHALL menampilkan dua kartu gambar besar: "Busana Muslim Pria" dan "Busana Muslim Anak" tepat di bawah hero.
2. Label kategori dan CTA kecil ("Lihat Koleksi →") SHALL selalu terlihat (bukan hover-only) dengan kontras ≥ 4,5:1 di atas scrim bawah sehingga wajah model tetap bersih.
3. WHEN kursor berada di atas kartu (perangkat hover) THEN sistem SHALL menampilkan efek tambahan halus (zoom gambar ≤ 5%, panah bergeser, durasi ≤ 200 ms) tanpa menyembunyikan label.
4. WHEN kartu ditekan THEN sistem SHALL membuka katalog dengan filter kategori terpilih.
5. WHERE perangkat tidak mendukung hover THEN sistem SHALL berperilaku identik (label tetap tampil).
6. WHERE kategori "Couple Ayah & Anak" diaktifkan di admin THEN sistem SHALL menampilkan kartu ketiga. [COULD]
7. WHEN admin memperbarui gambar, `videoUrl` opsional, atau metadata pada `categories` atau `banners` dengan `slot = 'category_tile'` THEN sistem SHALL memperbarui media kartu kategori di Home (mendukung showcase video `muted`/`loop`/`playsInline` dengan poster `imageUrl` dan kontrol Play/Pause aksesibel `≥ 44×44 px`) tanpa perubahan kode.

## R3 — Product Card: Tampilan Bersih, Cart, Quick Checkout, Wishlist [MUST]
**User story:** Sebagai pembeli, saya ingin melihat kartu produk yang bersih serta menyimpan atau membeli produk dengan cepat, lalu memilih warna dan ukuran di PDP atau pemilih varian.

1. Setiap product card SHALL menampilkan gambar studio berasio seragam (`aspect-[5/7]`), label koleksi, nama, harga (format `Rp 125.000`), ikon keranjang, dan ikon hati (wishlist), tanpa dot swatch warna di kartu (`ProductCard` tetap bersih; pemilihan warna dilakukan di PDP atau `VariantPickerModal`).
2. WHEN ikon keranjang atau tombol Checkout ditekan pada `ProductCard` dengan banyak varian THEN `VariantPickerModal` SHALL membuka pemilih warna + ukuran beserta akses ke **Panduan Ukuran**.
3. WHEN kursor berada di atas card (perangkat hover) THEN sistem SHALL menampilkan tombol popup hitam "Checkout".
4. WHERE perangkat touch THEN tombol aksi SHALL selalu terlihat dalam bentuk ikon (tanpa hover).
5. WHEN ikon hati ditekan THEN sistem SHALL menambah/menghapus produk dari wishlist, mengubah ikon (outline ↔ terisi), dan menampilkan toast singkat tanpa reload halaman.
6. Halaman Wishlist (`WishlistPage`) SHALL memakai komponen `ProductCard` yang sama secara konsisten.
7. WHEN stok semua varian = 0 THEN card SHALL menampilkan label "Habis" dan menonaktifkan tombol beli.
8. Area sentuh setiap ikon SHALL ≥ 44×44 px.

## R4 — In-Page Promotional Banner & Slot Manager [MUST]
**User story:** Sebagai pemilik toko, saya ingin menampilkan promo dan mengelola visual hero serta tile kategori di Home tanpa mengubah kode.

1. WHEN terdapat banner aktif pada `slot = 'promo'` THEN Home SHALL menampilkan banner promosi (gambar/poster wajib + `videoUrl` opsional, judul, subjudul, CTA) dengan komposisi editorial asimetris (`#1F1F1F`) dan dukungan kartu kampanye editorial 2-kolom (*2-up campaign banner cards*) yang memiliki efek zoom/indikator putar halus (`≤ 200 ms`).
2. Banner SHALL dikelola dari admin dengan dukungan `slot` (`hero` | `promo` | `category_tile`), `imageUrl` (poster/fallback wajib), `videoUrl` opsional (`.mp4`/`.webm`), teks/headline/subheadline, CTA label & URL tujuan, metadata opsional, tanggal mulai/selesai, urutan, dan status aktif.
3. WHEN tanggal sekarang di luar rentang jadwal (`starts_at`..`ends_at`) THEN sistem SHALL menyembunyikan banner promo secara otomatis.
4. WHEN tidak ada banner promo aktif THEN seksi promo SHALL tidak dirender (tanpa ruang kosong).
5. WHEN lebih dari satu banner aktif pada slot yang sama THEN sistem SHALL menampilkan carousel atau komposisi multi-banner editorial dengan kontrol manual, pause saat hover/focus, serta menghormati `prefers-reduced-motion` (termasuk tombol Play/Pause `≥ 44×44 px` bila menggunakan video).
6. WHEN banner ditekan THEN sistem SHALL mencatat event `promo_banner_click`.

## R5 — Recommendation, Value & Material Split, Occasion Tabs, Bundle & Lookbook [MUST/SHOULD]
**User story:** Sebagai pengunjung, saya ingin memahami kualitas bahan FAZCH, menyaring koleksi sesuai momen pemakaian, merakit paket hemat Ayah & Anak, dan berbelanja langsung dari inspirasi lookbook.

1. WHEN Home dimuat THEN Blok 4 SHALL menampilkan **Banner Visual Promo/Video Kampanye FAZCH** (`VideoBannerMedia` / slot `banners` promo dinamis) dalam bingkai berasio **`aspect-video` (`16:9`)** agar video `1920×1080` tampil utuh tanpa terpotong/gepeng dan **100% bersih** (tanpa teks/CTA overlay di atas video; headline, deskripsi, dan tombol CTA ditempatkan terpisah secara editorial di bawah atau samping frame video), sedangkan blok **Value & Material Craftsmanship** (`site_settings.materialHighlight`) berada di halaman **Tentang Kami** (`/tentang`) di antara seksi alasan dan FAQ. [MUST]
2. WHEN Home dimuat THEN sistem SHALL menampilkan blok **Koleksi per Momen** dengan tab filter (`Harian`, `Shalat & Kajian`, `Formal / Hari Raya`, `Ayah & Anak`) berindikator geser halus (`layoutId`) yang dapat digulir horizontal di mobile (`overflow-x-auto snap-x flex-nowrap`) berdasarkan tag `Product.occasions` tanpa full page reload, serta dilengkapi tombol CTA pill taktil kontras tinggi (`min-h-[44px]`, bukan sekadar tautan teks biasa). [MUST]
3. WHEN Home dimuat THEN sistem SHALL menampilkan blok **Bundle Ayah & Anak / Paket Hemat** bergaya editorial Athora (judul terpusat ringkas, tab selector yang dapat digulir horizontal di mobile `overflow-x-auto snap-x flex-nowrap`, + banner editorial lebar penuh dengan ringkasan harga hemat) yang membuka modal/drawer konfigurasi cepat untuk memilih warna & ukuran tiap item (dilengkapi **Panduan Ukuran**) dan menambahkan seluruh item paket ke keranjang dalam 1 klik dengan perhitungan ulang diskon di server (`R19.6`). [MUST]
4. WHEN Home dimuat THEN sistem SHALL menampilkan blok **Inspirasi Gaya** berisi 3–4 entri editorial terkurasi (mendukung `imageUrl` poster wajib + `videoUrl` MP4/WebM opsional dengan autoplay patuh `prefers-reduced-motion` & kontrol Play/Pause `≥ 44×44 px`, tanpa tumpukan pill dekoratif berlebih di atas foto); WHEN kartu look ditekan THEN sistem SHALL membuka drawer/modal monokrom ber-focus-trap berisi pratinjau media editorial dan daftar produk yang di-tag lengkap dengan pemilih varian langsung (`≥ 44×44 px`) & tombol Tambah ke Keranjang / Beli Langsung. [MUST]
5. WHEN PDP dibuka THEN sistem SHALL menampilkan "Produk Terkait" (sekategori, bukan produk yang sedang dibuka). [MUST]
6. WHEN produk di keranjang THEN rekomendasi di PDP/Home SHALL tidak memprioritaskan produk yang sama. [SHOULD]
7. Rekomendasi di Cart SHALL memprioritaskan produk harga rendah yang membantu menutup selisih free ongkir (lihat R9). [SHOULD]

## R6 — Blog [SHOULD]
**User story:** Sebagai pengunjung, saya ingin membaca konten (tips styling, perawatan bahan, panduan ukuran). Sebagai pemilik, saya ingin konten membantu SEO.

1. WHEN Home dimuat THEN sistem SHALL menampilkan seksi "Blog" berisi 3 artikel terbaru (thumbnail, kategori, judul, ringkasan, tanggal).
2. Halaman `/blog` SHALL menampilkan artikel utama (*featured lead editorial split* untuk artikel terbaru) dan grid artikel editorial 2–3 kolom di bawahnya, paginasi, serta filter kategori berindikator geser halus yang dapat digulir horizontal di mobile (`overflow-x-auto snap-x flex-nowrap`) tanpa rantai titik metadata dekoratif, tersinkron ke URL (`?kategori=&hal=`).
3. Halaman `/blog/[slug]` SHALL menampilkan artikel dengan lebar baca nyaman (`max-w-2xl`), tipografi editorial lega, estimasi waktu baca, artikel terkait yang terkurasi, dan CTA ke produk terkait.
4. Admin SHALL dapat membuat/mengedit/menjadwalkan/menyembunyikan artikel (editor Markdown dengan pratinjau, cover, kategori, slug, status `draft` / `scheduled` / `published`, `published_at`, meta title/description, dan produk terkait).
5. WHEN artikel berstatus `draft` atau jadwal (`published_at`) belum tiba THEN sistem SHALL tidak menampilkannya ke publik.
6. WHEN slug tidak ditemukan THEN sistem SHALL menampilkan halaman 404 (R16).
7. Setiap artikel SHALL memiliki metadata SEO (title, description, OG image).

## R7 — Katalog, Filter, Search [MUST]
1. Halaman kategori (Muslim Pria / Muslim Anak / Semua) SHALL menampilkan kontrol atas bergaya editorial Nike (judul kategori + jumlah produk + tombol toggle **"Tampilkan / Sembunyikan Filter"** + dropdown urutan Paling Populer, Terbaru, Paling Murah, Paling Mahal) beserta drawer filter geser/collapsible (`motion`) untuk filter (kategori, momen pemakaian `harian`/`shalat`/`formal`/`couple`, warna, ukuran, harga), sehingga grid produk (tanpa swatch dot di `ProductCard`) dapat melebar bersih 3–4 kolom saat filter ditutup.
2. WHEN filter/urutan diubah THEN sistem SHALL memperbarui hasil tanpa reload penuh dan mencerminkan state di URL (`kategori`, `momen`, `warna`, `ukuran`, `harga`, `urut`, `hal` — shareable).
3. Paginasi SHALL tersedia (Kembali, 1 2 3 …, Selanjutnya).
4. WHEN pengunjung mengetik ≥ 2 karakter di search THEN sistem SHALL menampilkan saran produk (debounce ≤ 300 ms).
5. WHEN hasil kosong THEN sistem SHALL menampilkan empty state dengan tombol "Hapus Filter" dan saran kategori (EC-1).

## R8 — Product Detail Page (PDP) [MUST]
1. PDP SHALL menampilkan galeri gambar, nama, harga (serta `compare_price` coret bila ada), rating & jumlah ulasan (bila ada ulasan nyata), pilihan warna (swatch yang otomatis mengganti foto galeri aktif sesuai warna terpilih), pilihan ukuran (S M L XL, atau ukuran anak, target `≥ 44×44 px`), deskripsi, detail bahan (`material`) & perawatan (`care`), serta tombol "Beli Langsung" dan "Tambah ke Keranjang".
2. "Beli Langsung" SHALL dominan secara visual (tombol hitam penuh); "Tambah ke Keranjang" sekunder.
3. WHEN ukuran/warna belum dipilih dan tombol ditekan THEN sistem SHALL menandai pilihan yang kurang (inline error) tanpa menutup halaman.
4. WHEN varian stok = 0 THEN sistem SHALL menampilkan ukuran itu nonaktif/tercoret.
5. WHEN stok ≤ 3 THEN sistem SHALL menampilkan "Sisa N".
6. WHERE kebijakan tukar ukuran diaktifkan di settings THEN PDP SHALL menampilkan badge kebijakan tepat di bawah pilihan ukuran, dengan link ke syarat klaim yang jelas. (Lihat Open Decision D2.)
7. WHEN "Panduan Ukuran" ditekan THEN sistem SHALL membuka tabel ukuran teks (bukan gambar) yang bisa di-zoom/scroll di mobile. [MUST]
8. WHERE data tinggi/berat model tersedia THEN PDP SHALL menampilkan "Model TB … / BB … memakai size …". [SHOULD]
9. WHEN pengguna memasukkan TB/BB di Fit Finder THEN sistem SHALL merekomendasikan ukuran dari tabel ukuran. [COULD]
10. PDP SHALL menampilkan seksi "Terlaris" / "Produk Terkait" dan ulasan (distribusi bintang + daftar ulasan + "Lihat Lebih Banyak"; disembunyikan bila belum ada ulasan terverifikasi sesuai D7).
11. WHILE halaman discroll di mobile THEN action bar sticky (harga + tombol) SHALL tetap terlihat.

## R9 — Cart & Transparansi Ongkir [MUST]
**User story:** Sebagai pembeli, saya ingin tahu total termasuk ongkir sebelum checkout supaya tidak kaget.

1. WHEN ikon cart ditekan THEN sistem SHALL membuka panel keranjang (dropdown/drawer bersih di desktop dan drawer penuh di mobile) tanpa meninggalkan halaman.
2. Panel SHALL memuat daftar item (gambar, nama, warna, ukuran, qty, harga, hapus), subtotal, estimasi ongkir, total sementara, dan tombol "Bayar Sekarang".
3. WHEN pengguna memilih kota/kecamatan tujuan di panel THEN sistem SHALL menampilkan estimasi ongkir dalam ≤ 2 detik.
4. WHEN tujuan belum dipilih THEN sistem SHALL menampilkan "Ongkir dihitung setelah pilih tujuan" (bukan Rp 0).
5. WHERE ambang free ongkir diaktifkan THEN panel SHALL menampilkan progress bar "Tambah Rp X lagi untuk GRATIS ONGKIR".
6. WHEN qty diubah atau item dihapus THEN sistem SHALL menghitung ulang total secara real-time.
7. WHEN qty melebihi stok THEN sistem SHALL membatasi pada stok dan menampilkan pesan.
8. WHEN keranjang kosong THEN sistem SHALL menampilkan empty state dengan CTA "Mulai Belanja" (EC-1).
9. Keranjang SHALL tersimpan di perangkat (R11) dan disinkronkan ke akun saat login.
10. Total di panel SHALL sama dengan total di checkout dan pembayaran (tidak ada biaya baru yang muncul belakangan, termasuk biaya admin gateway).

## R10 — Guest Checkout [MUST]
**User story:** Sebagai pembeli, saya ingin menyelesaikan pesanan tanpa membuat akun.

1. WHEN "Bayar Sekarang" ditekan THEN sistem SHALL membuka checkout dalam mode tamu; sistem SHALL NOT mewajibkan registrasi/password.
2. Checkout SHALL memuat: Detail Informasi (nama, nomor WhatsApp, alamat — tampil di atas Ringkasan Pesanan atau ringkasan collapsible pada mobile `< lg`), Pilih Metode Pengiriman, Metode Pembayaran (disertai panduan singkat alur bayar QRIS / Virtual Account / e-wallet), Ringkasan Pesanan (kontrol qty `≥ 44×44 px`), dan tombol "Pesan Sekarang".
3. Form alamat SHALL memakai **satu kolom pencarian** (kelurahan/kecamatan/kota/kode pos) + satu kolom alamat lengkap; total input utama ≤ 4 (nama, WA, area, alamat lengkap).
4. WHEN pengguna memilih area THEN sistem SHALL mengisi kota, kecamatan, kode pos otomatis dan menghitung ulang ongkir.
5. Opsi pengiriman SHALL menampilkan nama kurir/layanan, tarif, dan estimasi tiba (tanggal, bukan hanya "2–3 hari").
6. Validasi SHALL inline per kolom; WHEN validasi gagal THEN sistem SHALL mempertahankan semua isian lain (tidak boleh reset). (EC-5)
7. Nomor WhatsApp SHALL divalidasi format Indonesia (10–13 digit, awalan 08 / +62 dinormalisasi).
8. Di bawah kolom WhatsApp SHALL ada microcopy: "Hanya untuk update pesanan & resi. Tanpa pesan promosi."
9. WHEN item di keranjang sudah tidak tersedia/harga berubah saat checkout THEN sistem SHALL memberi tahu per item dan mengizinkan lanjut tanpa kehilangan data.
10. Dari keranjang ke pembayaran SHALL ≤ 3 interaksi utama pada alur normal dengan data tersimpan.
11. Pengguna SHALL dapat kembali ke keranjang kapan saja tanpa kehilangan data.
12. WHEN pengguna sudah login THEN form SHALL terisi dari profil/alamat tersimpan.

## R11 — Persistensi Data Lokal (Tamu) [MUST]
**User story:** Sebagai pembeli tamu yang kembali, saya ingin data saya terisi otomatis.

1. Sistem SHALL menyimpan di perangkat (localStorage): keranjang, wishlist, produk terakhir dilihat, dan draf checkout (nama, WA, area, alamat lengkap, pilihan kurir).
2. WHEN pengguna kembali berkunjung THEN sistem SHALL mengisi otomatis form checkout dari data tersimpan.
3. WHEN pengguna mengetik di form THEN sistem SHALL menyimpan draf secara berkala (debounce ≤ 500 ms), sehingga data tidak hilang saat tab tertutup atau koneksi putus.
4. Sistem SHALL NOT menyimpan data pembayaran (nomor kartu, PIN, token pembayaran) di perangkat.
5. Pengguna SHALL dapat menghapus semua data tersimpan lewat tautan "Hapus data tersimpan di perangkat ini".
6. WHEN pesanan sukses dibayar THEN draf checkout SHALL dibersihkan, sedangkan nama/WA/alamat tetap tersimpan hanya jika pengguna mencentang "Ingat data saya di perangkat ini" (default aktif, dapat dimatikan).
7. WHERE localStorage tidak tersedia THEN sistem SHALL tetap berfungsi tanpa persistensi (graceful degradation).
8. Data lokal SHALL punya versi skema; WHEN skema usang THEN sistem SHALL bermigrasi atau membuang tanpa error.

## R12 — Pembayaran (Midtrans) [MUST]
1. WHEN "Order Sekarang" ditekan THEN server SHALL membuat order berstatus `pending_payment`, membuat transaksi Midtrans (Snap), dan menampilkan pembayaran.
2. Metode SHALL mencakup QRIS, Virtual Account (BCA/Mandiri/BRI/BNI), dan e-wallet (GoPay, ShopeePay, DANA) sesuai ketersediaan akun Midtrans. Transfer manual + unggah struk SHALL NOT menjadi opsi.
3. WHEN Midtrans mengirim notifikasi (webhook) THEN server SHALL memverifikasi `signature_key`, lalu memperbarui status order secara idempoten.
4. WHEN pembayaran berhasil THEN halaman SHALL berganti ke layar sukses otomatis (realtime/polling) tanpa pengguna reload.
5. WHEN batas waktu pembayaran habis THEN sistem SHALL menampilkan opsi "Buat kode bayar baru" dan "Ganti metode" tanpa mengisi ulang data (EC-3).
6. Stok SHALL ditahan selama pembayaran berlangsung (reservasi) dan dilepas saat expired/dibatalkan.
7. WHEN pembayaran gagal/ditolak THEN sistem SHALL menampilkan alasan yang dapat dipahami dan opsi ganti metode.
8. Server key SHALL hanya ada di server; client hanya memakai client key.
9. Halaman sukses SHALL menampilkan nomor pesanan, ringkasan, dan tautan Track Order; WHERE WA notifikasi aktif THEN faktur & resi dikirim ke WhatsApp. [SHOULD]

## R13 — Track Order [MUST]
1. Halaman Track Order SHALL dapat diakses tanpa login dengan input **nomor pesanan + nomor WhatsApp**.
2. Hasil SHALL menampilkan status 4 tahap (Menunggu Konfirmasi, Pesanan Diproses, Sedang Dikirim, Sampai Tujuan), kurir, nomor resi (dengan tombol salin + toast konfirmasi), dan Track History bertimestamp.
3. WHEN kombinasi tidak cocok THEN sistem SHALL menampilkan pesan generik "Pesanan tidak ditemukan" (tanpa membocorkan mana yang salah) dan memberi opsi hubungi CS.
4. Sistem SHALL membatasi percobaan (rate limit) untuk mencegah enumerasi.
5. WHEN pengguna login THEN daftar pesanannya SHALL muncul di akun.
6. WHERE kebijakan tukar ukuran aktif THEN tombol "Ajukan Tukar Ukuran" SHALL muncul selama jendela klaim berlaku setelah status Sampai Tujuan. [SHOULD]

## R14 — Akun (Opsional) [SHOULD]
1. Pengguna SHALL dapat mendaftar/login (email+password) sebagai opsi, bukan syarat checkout, dengan tampilan autentikasi minimal D2C bergaya Nike dalam palet monokrom FAZCH (kolom editorial terpusat `max-w-[440px]` tanpa kotak border luar yang berat, logo `FAZCH` + headline Urbanist tegas, mode switch `Masuk` / `Daftar Akun`, input minimal dengan ruang napas lega, tombol CTA pill penuh `#1F1F1F`, dan validasi inline bersih); seluruh input kata sandi (Masuk, Daftar, Ubah Kata Sandi, Simpan Akun Pembayaran, Login Admin) SHALL menyediakan tombol tampil/sembunyikan kata sandi (`≥ 44×44 px`).
2. Menu akun SHALL mencakup **Profil**, **Ubah Kata Sandi**, **Pesanan Saya**, **Wishlist Saya**, dan **Keluar** yang seluruhnya dirender **inline** di dalam area konten utama `AccountPage` dan tersinkron ke parameter URL `?tab=profile|password|orders|wishlist` (dengan navigasi tab horizontal scrollable di mobile `< lg`), serta tautan dropdown akun di `Header` menuju `/akun?tab=profile|orders|wishlist|password` (tanpa tab/menu `Lacak Pesanan` di dalam Profil maupun dropdown akun; pelacakan pesanan tetap tersedia melalui ikon **Lacak Pesanan** di Navbar dan rute `/lacak`).
3. Profil SHALL memuat foto avatar (unggah/ubah/hapus gambar JPEG/PNG/WebP maks. 5 MB ke Supabase Storage bucket `avatars` dengan fallback lokal di mode dev), nama, email, nomor telepon, dan alamat (CRUD dengan konfirmasi sebelum hapus alamat).
4. Ubah Kata Sandi SHALL meminta password lama, baru, dan konfirmasi; validasi inline.
5. WHEN login THEN sistem SHALL menggabungkan (merge) keranjang & wishlist lokal dengan data akun tanpa duplikasi.
6. WHEN pengguna selesai checkout sebagai tamu THEN sistem SHALL menawarkan "Simpan riwayat pesanan" (satu kali, dapat dilewati, tanpa memblokir). [COULD]
7. WHEN memuat riwayat pesanan akun THEN sistem SHALL menampilkan skeleton loading dan pesan error beserta tombol "Coba Lagi" bila permintaan gagal.

## R15 — Wishlist [MUST]
1. Halaman My Wishlist SHALL menampilkan produk tersimpan dengan tombol pindah ke keranjang dan hapus.
2. Tamu: wishlist tersimpan lokal (R11). Login: disimpan di database dan sinkron antar-perangkat.
3. WHEN produk di wishlist habis stok THEN card SHALL menandai "Habis" dan opsi "Kabari saya" tidak wajib di MVP.
4. WHEN wishlist kosong THEN sistem SHALL menampilkan empty state dengan CTA ke katalog (EC-1).

## R16 — Kondisi Batas & Error (Zero Dead-End) [MUST]
| ID | Kondisi | Perilaku wajib |
|---|---|---|
| EC-1 | Empty: cart/wishlist/search kosong | Ilustrasi sederhana, pesan jelas, CTA pemulihan |
| EC-2 | Jaringan putus / timeout API | Banner offline, draf tersimpan, tombol coba lagi, auto-retry saat `online` |
| EC-3 | Pembayaran expired/gagal | Buat kode baru 1 ketukan, ganti metode, data tetap utuh, info reservasi stok |
| EC-4 | Izin lokasi ditolak (jika fitur deteksi lokasi dipakai) | Fokus otomatis ke pencarian area manual, tanpa dialog penghalang |
| EC-5 | Input tidak valid | Pesan inline di bawah kolom, tidak ada reset, auto-scroll ke kolom pertama yang salah |
| EC-6 | 404 | Halaman "Page not Found" dengan tombol Back To Home + search |
| EC-7 | Stok berubah saat checkout | Pesan per item, opsi hapus/kurangi qty |
| EC-8 | Area di luar jangkauan kurir | Tawarkan layanan alternatif, tanpa memblokir |

Setiap layar/modal SHALL memiliki jalur keluar (tutup, kembali, atau batal), fokus keyboard terperangkap di dalam dialog/drawer (focus trap + kembalikan fokus saat ditutup), serta dialog konfirmasi sebelum aksi destruktif (hapus alamat, hapus data tersimpan di perangkat, dan hapus data di Admin).

## R17 — Konten Kepercayaan, About, Kontak, FAQ [MUST]
1. Trust band ("Kami Membangun Produk Yang Terpercaya": Check Ekspedisi, Dikirim dalam 24 Jam, Amanah) SHALL tampil di halaman utama; untuk halaman lain boleh disingkat agar tidak berulang berlebihan.
2. About (`/tentang`) SHALL memuat komposisi editorial luxury-minimalist monokrom: hero editorial asimetris dengan hierarki Urbanist kuat, "Alasan Kenapa Kamu Harus Pakai Fazch" (4 poin terintegrasi bersih tanpa kotak border berulang), seksi **Value & Material Craftsmanship** (`site_settings.materialHighlight`), dan FAQ accordion beranimasi halus (`#faq` dengan `scroll-mt-28`).
3. FAQ SHALL dikelola dari admin dan memuat jawaban final untuk: bahan, ukuran, COD, cara membeli, retur/tukar.
4. Kontak SHALL memuat form/tautan WhatsApp, email, alamat, jam operasional, dan peta.
5. Footer SHALL memuat navigasi, kontak, tautan sosial, dan form newsletter ("Jangan Ketinggalan").
6. Tidak boleh ada teks placeholder (lorem ipsum, `Youremailhere@gmail.com`, `125.000.00,-`, "Cek Ekspedisi/ C e kou") di produksi.
7. Format harga SHALL konsisten: `Rp 125.000`.

## R18 — Admin Panel Monokrom Terstruktur (di Next.js/React + Supabase) [MUST]
**User story:** Sebagai pemilik/admin toko, saya ingin panel operasional yang cepat, rapi, dan lengkap untuk memantau penjualan, memproses pesanan, dan mengelola seluruh konten toko tanpa menyentuh kode.

### 18.1 Autentikasi & Shell Navigasi
1. Akses admin SHALL memakai Supabase Auth dengan role `admin` (atau password ter-hash server-side berbasis env pada mode prototipe; tanpa PIN hardcoded).
2. Admin Panel SHALL menggunakan shell sidebar kiri yang dapat diciutkan (*collapsible* di desktop, *drawer* di mobile) dengan pengelompokan menu **Overview**, **Commerce**, **Content**, dan **System** — **strictly monochrome** sesuai token `design.md §2` (tanpa aksen biru/gradien SaaS).
3. Top bar Admin SHALL menyediakan **Command Palette (`⌘K` / `Ctrl+K`)** untuk pencarian cepat halaman, pesanan, produk, pelanggan, dan aksi cepat; tombol CTA cepat (mis. *Tambah Produk*); indikator notifikasi (pesanan baru/pending & stok rendah); serta menu profil admin & logout.
4. Modul SaaS/DevTools/Apps di luar e-commerce (CRM, Mail, Chat, Files, Kanban, Calendar, Wizard, Roadmap, Feature Flags, Deployments, Sprints, Changelog, serta menu Finance/Billing/Invoices terpisah) SHALL NOT dimasukkan ke Admin Panel.

### 18.2 Manajemen Pesanan, Pelanggan & Invoice
5. Halaman **Orders** SHALL menyediakan tab filter cepat status (`Semua`, `Pending`, `Perlu Diproses`, `Dikirim`, `Selesai`, `Expired`), pencarian nomor pesanan/pelanggan, serta drawer/halaman detail pesanan.
6. WHEN admin memperbarui status pesanan atau nomor resi (`tracking_no`) THEN sistem SHALL menulis entri baru ke `order_events` (Track History) secara otomatis dengan timestamp.
7. Di dalam detail pesanan SHALL tersedia tampilan **Invoice / Packing Slip siap cetak** (`@media print` bersih, tanpa menu Invoices terpisah di sidebar) dan tombol **"Buka WhatsApp Pelanggan"** (`https://wa.me/...`) dengan template pesan otomatis berisi nomor pesanan, status, dan resi.
8. Halaman **Customers** SHALL menampilkan daftar pelanggan teragregasi dari `orders` dan `profiles` (dikelompokkan berdasarkan user ID / nomor WhatsApp / email) yang menampilkan jumlah pesanan, total belanja (LTV), dan tanggal pesanan terakhir — mendukung pembeli tamu (`R10`).

### 18.3 Manajemen Produk, Varian, Kategori, Bundle & Media
9. Admin SHALL dapat membuat, mengedit, mengaktifkan/menonaktifkan (`draft`/`active`), dan menghapus produk lengkap dengan info dasar (`name`, `slug`, `category_id`, `collection_label`, `occasions` multi-select `harian`/`shalat`/`formal`/`couple`, `base_price`, `compare_price`, `weight_grams`, `model_note`), deskripsi, pemilih/kolom **bahan (`material`)** dan **instruksi perawatan (`care`)**.
10. Editor produk SHALL menyediakan **multi-image upload / reorder / delete** dengan validasi tipe MIME (`image/jpeg`, `image/png`, `image/webp`) dan batas ukuran file menuju Supabase Storage (atau penyimpanan media server), **variant builder** (nama warna + swatch color picker, ukuran, SKU, harga override opsional, stok), serta **pratinjau langsung `ProductCard`** yang diperbarui real-time saat form diedit.
11. Daftar produk SHALL mendukung **edit stok cepat secara inline** per varian.
12. Halaman **Categories** SHALL menyediakan CRUD kategori (`slug`, `name`, `description`, `image_url`, `sort_order`, `is_active`).
13. Halaman **Bundles** (di bawah grup *Commerce* & `⌘K` Palette) SHALL menyediakan CRUD paket hemat (`title`, `slug`, `subtitle`, `description`, `image_url`, daftar produk & qty, pilihan `discount_percent` atau `bundle_price`, pratinjau nominal hemat, `sort_order`, `is_active`).

### 18.4 Hero & Banner Slot Manager, Lookbook, Blog, FAQ & Pengaturan
14. Halaman **Hero & Banners** SHALL mengelola tabel `banners` berdasarkan `slot` (`hero` | `promo` | `category_tile`) sehingga admin dapat mengubah gambar poster, `videoUrl` opsional (`.mp4`/`.webm`), headline, subheadline, CTA label & URL, jadwal `starts_at`/`ends_at`, urutan, dan toggle aktif pada **Home Hero**, **Promo Banners**, dan **Category Tile** lengkap dengan unggah video tervalidasi (`POST /api/admin/upload` hingga 15 MB dengan pemeriksaan MIME + magic-byte/header) dan pratinjau langsung video/poster tanpa perubahan kode.
15. Halaman **Lookbook** (di bawah grup *Content* & `⌘K` Palette) SHALL menyediakan CRUD entri lookbook editorial (`title`, `caption`, `image_url`, `video_url` opsional + upload video & pratinjau langsung, tagging multi-produk `product_ids`, `sort_order`, `is_active`).
16. Halaman **Blog** SHALL menyediakan editor Markdown (status `draft` / `scheduled` / `published`, tanggal terbit, cover upload/pilih, kategori, slug, excerpt, `meta_title`, `meta_desc`, produk terkait).
17. Halaman **Settings** SHALL mengelola FAQ CRUD dan `site_settings` (`free_shipping_threshold`, `free_shipping_enabled`, `announcement_text`, `material_highlight`, `exchange_policy_*`, kontak WA/email/alamat/jam/peta, adapter penyedia ongkir default `D3`), serta tab ringan **Users / Admin Role** untuk melihat dan mengatur `profiles.role` (`user` ↔ `admin`) dengan proteksi agar admin terakhir tidak dapat menurunkan perannya sendiri.

## R19 — Keamanan & Privasi [MUST]
1. Semua tabel SHALL memakai Row Level Security; kebijakan default adalah menolak.
2. Pengguna biasa SHALL hanya dapat membaca/mengubah datanya sendiri; katalog publik hanya baca.
3. Kunci rahasia (Midtrans server key, Supabase service role, session secret) SHALL hanya di environment server dan tidak pernah dikirim ke client atau ditaruh di repo.
4. Webhook SHALL memverifikasi signature dan menolak payload tidak valid.
5. Endpoint Track Order, login (termasuk login admin), dan pembuatan order SHALL memiliki rate limiting.
6. Harga dan total SHALL dihitung ulang di server; client tidak dipercaya.
7. Input SHALL divalidasi server-side (skema) dan output di-escape (cegah XSS).
8. Data pribadi (nama, WA, alamat) SHALL tersedia hanya untuk pemilik order dan admin; log dan analitik tidak boleh memuat data pribadi.
9. Situs SHALL menyediakan halaman Kebijakan Privasi yang menjelaskan penggunaan data lokal & nomor WhatsApp.

## R20 — Responsif, Aksesibilitas, Performa & Estetika Editorial [MUST]
1. Breakpoint: mobile ≤ 768, tablet 769–1024, desktop > 1024.
2. Area sentuh seluruh kontrol interaktif SHALL ≥ 44×44 px (`touch-action: manipulation`); fokus keyboard terlihat (`outline: 2px solid #1F1F1F`); `overscroll-contain` pada seluruh modal/drawer; kontras teks ≥ 4,5:1; navigasi antar-rute memakai `<Link>` semantik; form memakai `name`, `spellCheck={false}` pada email/kode, `inputMode`, `autoComplete`, `<label>`, dan `aria-invalid`/`aria-describedby`; `ToastViewport` tidak menabrak sticky action bar mobile PDP.
3. Gambar SHALL memakai `next/image` (atau komponen `SafeImage` responsif dengan `loading="lazy"`, `width`/`height` eksplisit untuk CLS, & `alt` bermakna).
4. Target Core Web Vitals (mobile, 4G): LCP ≤ 2,5 s, CLS ≤ 0,1, INP ≤ 200 ms pada Home & PDP.
5. Seluruh status dinamis (error, toast, timer) SHALL diumumkan via `aria-live`.
6. Seluruh teks UI dalam Bahasa Indonesia yang konsisten (termasuk `Beranda`, `Tentang Kami`, `Lihat Semua`, `Simpan`, `Ringkasan Pesanan`, `Riwayat Pengiriman`, `Ulasan`, `Profil`, `Wishlist Saya`, `Lacak Pesanan`).
7. Seluruh halaman storefront (Home, Katalog, PDP, Cart, Checkout, Track Order, Blog, About, Kontak, 404) SHALL mematuhi palet monokrom editorial pada `design.md §2` (`#1F1F1F` primary/action, skala `#403F3F`–`#F5F5F5`, warna status `#2E7D5B`/`#B26A00`/`#C62828`, dan swatch produk `#96734F`/`#7054F1`/`#58BD7F`/`#F46A6C` khusus varian produk di PDP/modal), tipografi **Urbanist** + **DM Sans**, skala spacing `4..80`, dan radius `0 / 8 / 16 / pill` dengan estetika editorial bersih terinspirasi Athora (tanpa kartu kotak berulang, pill buram berlebihan, atau scrim gelap pekat).
8. Seluruh transisi dan mikro-interaksi UI (`motion/react` dengan `MotionConfig reducedMotion="user"` dan kurva deselerasi `[0.16, 1, 0.3, 1]`) SHALL berdurasi ≤ 200 ms dan menghormati `prefers-reduced-motion: reduce` — meliputi transisi halaman ~180 ms, indikator tab/navigasi geser (`layoutId`), animasi flyout/drawer/accordion yang halus, serta umpan balik taktil (`scale: 0.98` saat tekan, zoom kartu `1.03×`, dan denyut ikon hati wishlist) — serta perpindahan rute/paginasi/`popstate` SHALL mengembalikan posisi gulir ke atas halaman (atau menggulir halus ke target `#hash` seperti `/tentang#faq`) setelah DOM ter-render.

## R21 — Analytics & Pengukuran [SHOULD]
1. Sistem SHALL mencatat event funnel: `view_item`, `add_to_cart`, `wishlist_add`, `view_cart`, `begin_checkout`, `add_shipping_info`, `payment_initiated`, `payment_success`, `payment_expired`, `promo_banner_click`, `blog_view`.
2. Dashboard Admin **Overview & Analytics** SHALL menyediakan pemilih periode (`7d / 30d / 90d`), kartu KPI (**Pendapatan**, **Total Pesanan**, **Conversion Rate**, **AOV**), serta grafik interaktif monokrom berbasis **Recharts** untuk **Conversion Funnel** (`view_item → add_to_cart → begin_checkout → payment_success`) dan tren pesanan/pendapatan, daftar produk terlaris, dan distribusi wilayah (kota/provinsi) tanpa PII.
3. Analytics SHALL tidak mengirim atau menyimpan data pribadi (nama, WA, alamat).

---

## Open Decisions (asumsi default — mohon dikonfirmasi)

| ID | Keputusan | Asumsi default di spec |
|---|---|---|
| D1 | Ambang free ongkir | Dikonfigurasi di `site_settings` (`free_shipping_threshold`, `free_shipping_enabled`); nilai awal ditentukan klien dan dapat diubah dari Admin Settings (dokumen menyebut Rp 250.000 sebagai nilai awal contoh, bukan fakta permanen) |
| D2 | Kebijakan tukar ukuran (mis. 7 hari) | **Fitur dapat dimatikan** via `site_settings` (`exchange_policy_enabled`, `exchange_policy_days`, `exchange_policy_summary`, `exchange_policy_terms`); badge PDP hanya tampil bila diaktifkan |
| D3 | Penyedia tarif kurir & data area | Lewat adapter `ShippingProvider` (kandidat Biteship / RajaOngkir) dengan pilihan penyedia dikonfigurasi di `site_settings`; MVP/staging memakai mock adapter `IndonesiaShippingProvider` |
| D4 | Notifikasi WhatsApp otomatis | Pasca-MVP; MVP: halaman sukses + tombol pre-filled `wa.me` di Admin Orders & CS + Track Order |
| D5 | COD | Tidak tersedia di MVP; jawaban FAQ disesuaikan |
| D6 | Biaya admin gateway | Dimasukkan ke harga/total sejak keranjang atau ditanggung toko (tidak boleh muncul belakangan) |
| D7 | Konten ulasan | Hanya dari pembeli terverifikasi; sampai ada ulasan nyata, seksi disembunyikan (bukan diisi dummy) |

## Di Luar Cakupan
- Storefront: AR try-on, gamifikasi/roda diskon, sosial feed, poin loyalitas bertingkat, chatbot AI, aplikasi native.
- Admin: modul SaaS/CRM, Mail, Chat, Files, Kanban, Calendar, Wizard, Dev Tools (Roadmap, Feature Flags, Deployments, Sprints, Changelog), serta menu Finance/Billing/Invoices terpisah di sidebar.
