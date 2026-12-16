# Batch 2/3 dan integrasi lokal

Implementasi R24–R27 dibangun di atas setup Pemilik Toko dari `0a28aff8de2b2cb7757804f4d4938be198e929ee`. Keputusan OA3/OA4 tercatat di desain §15.3. Checklist fase 9K mempertahankan status tinjauan akhir pemilik.

## Preview gabungan

Preview baseline Pemilik Toko tetap tersedia di `http://localhost:3237`. Untuk mencoba revisi gabungan di fixture baru, jalankan dari worktree pada commit implementasi:

```powershell
npm run preview:owner -- --revision HEAD --port 3238
```

Jika port 3238 sudah menjalankan preview gabungan, gunakan URL tersebut. Untuk membuat pemasangan tambahan, pilih port loopback kosong. Script mengekstrak commit, melakukan build, memakai katalog sintetis, membuat direktori data baru, serta memakai ongkir mock, pembayaran sandbox, dan kotak masuk lokal. Ikuti [panduan Pemilik Toko](owner-local.md) untuk inisialisasi dan faktor kedua. Gunakan akun sintetis dengan domain `.test` dan simpan operator key, tautan kotak masuk, dan file foto fixture di direktori lokal.

1. Buat dan verifikasi satu akun pembeli sintetis serta, dari browser lain, aktifkan satu Pemilik Toko melalui kotak masuk fixture.
2. Buka katalog dengan pencarian **Arkan**, pilih **Lihat cepat**, warna **Hitam Arang**, ukuran **M**, lalu **Tambah ke keranjang**. Lanjutkan ke checkout dan pilih area **Tebet** beserta tarif mock. Masuk dari checkout dengan akun pembeli dan pastikan draf dan satu baris varian pulih.
3. Buat pesanan dan gunakan **Simulasi Berhasil** pada pembayaran sandbox. Buka PDP Arkan dan kirim ulasan dengan foto sintetis. Nama pratinjau berasal dari akun, badge tampil untuk produk yang dibeli, dan foto menunggu keputusan.
4. Pada sesi pemilik dengan faktor terverifikasi, buka **Foto Ulasan** di Dashboard. Setujui foto, perbarui PDP pembeli, periksa media **Dengan foto** dan buka **Foto pembeli**. Aksi **Tarik foto** menghentikan akses publik dan menghapus berkas foto privat lokal.
5. Uji wishlist dari kartu, PDP dan daftar tersimpan. Buka galeri Arkan dan Peci Sulaiman. Coba panah dan Escape di desktop serta swipe/pinch di emulasi sentuh. Dari Dashboard buka toko dan kembali ke tab **Foto Ulasan**.

## Bukti lokal

| Pemeriksaan | Hasil |
|---|---|
| `npm run lint` dan `npm run build` | TypeScript lolos, build frontend dan bundle Express/Vercel berhasil. |
| `npm test` | 47 lulus, termasuk T23 setup/transfer/recovery, R24 API, proyeksi publik dan adapter Vercel lokal. |
| `npm run test:checkout` | 3 lulus, mencakup penggantian area/tarif, hasil ongkir terlambat, serta combobox keyboard/touch. |
| `npm run test:mobile-layout` | 11 lulus, termasuk PDP Arkan/Sulaiman 320, 375, 390 px, focus visibility bar transaksi, dan safe area emulasi. Target tombol tutup modal lama dijaga 44 px selama animasi. |
| `npm run test:auth` | 9 lulus, mencakup verifikasi/reset email, checkout tamu, WebAuthn virtual dan TOTP, sesi kedaluwarsa, transfer/recovery, checkout berbadge hingga moderasi, wishlist, Lihat cepat dan galeri. |
| Smoke test bundle `api/index.js` dengan `VERCEL=1` | Bootstrap dan pembacaan ulasan 200, pengiriman ulasan 503, moderasi tanpa sesi 403, UUID foto yang tidak dikenal 404, serta fixture tanpa penulisan. |

- **T24.1–T24.5**: alias acak per ulasan, snapshot profil, penolakan identitas dari klien, warisan badge tanpa bukti dan pesanan produk salah atau belum lunas. Uji browser melakukan pembayaran mock sebelum badge diterbitkan. API menolak data gambar rusak, menyingkirkan metadata, menahan URL pending/ditolak, dan memperbarui proyeksi setelah approve/tarik. Filter media/topik/bintang menjaga ringkasan tetap global. Uji batas kategori mencakup 179/200 → 90% dan 178/200 → 89%. Suara paralel dihitung sekali, digabung saat login, dan dapat dibatalkan.
- **Migrasi**: Arkan memakai enam baris legacy di fixture. Empat tetap publik dengan isi, tanggal, dan rating semula. Satu tersembunyi dan satu berbintang invalid dikeluarkan dari proyeksi publik. Nama lama yang asalnya tidak terbukti diganti alias, badge lama tanpa bukti dicabut, dan pemeriksaan kedua menghasilkan data yang sama. JSON asli sudah disalin ke `fazch-store.json.before-review-migration` pada fixture yang sudah memiliki file store. Untuk pemeriksaan ulang, buat salinan backup di fixture tambahan dengan proses pada port terpisah.
- **T25.1–T27.1**: Chromium Headless Shell 160 di Windows, keyboard/mouse desktop, sentuh dan pinch CDP mobile. Cakupan Lihat cepat adalah 320, 375, 390, 768, 769, 1280 px, dengan pengujian produk habis, satu varian, stok berubah, klik ganda, halaman katalog lanjutan, fokus kembali, dan pemicu hilang. Wishlist mencakup warna dan durasi normal/reduced motion, retry akun, dan fokus setelah penghapusan. Galeri mencakup foto aktif, navigasi keyboard, foto tunggal, kegagalan aset, swipe, pinch, pan dan reset.
- **T-INT**: katalog terfilter → tambah varian sekali → checkout → Masuk → draf pulih → pembayaran sandbox → ulasan Arkan berbadge → proses moderasi dari sesi pemilik terpisah → galeri pembeli, filter, suara, dan wishlist. Skenario R23 terkait menguji penolakan mantan pemilik pada API moderasi dan alur masuk ulang.
- **Regresi pemasangan**: nama toko panjang dari setup pemilik sebelumnya melebarkan viewport mobile dan mengganggu ketukan pada tautan detail Lihat cepat. Wordmark kini menyesuaikan lebar header dan nama di footer dapat dibungkus. Uji browser memeriksa lebar dokumen, akses nama toko, dan ketukan ke PDP dengan nama toko panjang.

Fixture pengujian memakai salinan katalog demo, akun `.test`, gambar PNG sintetis, direktori sementara `FAZCH_DATA_DIR`, server loopback, email sink lokal, tarif mock dan simulasi bayar. Dataset dan dana nyata tidak dipakai. Bukti geometri lokal dapat dihasilkan ulang dengan `FAZCH_MOBILE_EVIDENCE_DIR` di luar worktree.

## NOT RUN dan prasyarat hosted

- **NOT RUN** pada perangkat iOS Safari fisik, passkey perangkat nyata, pembaca layar fisik, email eksternal, settlement Midtrans, ongkir eksternal, database/Supabase hosted dan runtime Vercel hosted. Pengujian Vercel lokal membuktikan baca publik dan penolakan API tulis/akses admin saat adapter transaksional belum tersedia.
- Hosted memerlukan store transaksional bersama untuk akun/sesi/pemilik, ulasan, suara dan audit. Siapkan staging media privat, pembatasan ukuran unggah di hosting, otorisasi publikasi yang berlaku saat akses gambar, dan retensi/SLA oleh operator. Tinjau dan terapkan migrasi RLS beserta pembatasan akses langsung. Akses server membutuhkan kredensial service role yang hanya dipakai server. Validasi origin HTTPS/RP ID, penyedia email dan prosedur OA2 sebelum penerimaan hosted.
- Klaim pesanan tamu menunggu bukti yang bisa diperiksa server. Hover zoom desktop PDP tetap opsi lanjutan terpisah. Tidak ada deploy atau cutover dalam tahap lokal ini.
