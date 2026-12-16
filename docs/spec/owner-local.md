# Fixture lokal Pemilik Toko

Preview memakai salinan dari commit Git, direktori data baru, katalog demo, ongkir dan pembayaran mock, serta kotak masuk lokal. Operator, akun, sesi, dan audit disimpan per fixture. Gunakan alamat email sintetis berakhiran `.test` untuk pemilik dan calon pemilik.

## Aktivasi

Jalankan preview dari worktree. Gunakan SHA implementasi yang hendak ditinjau dan port loopback yang tersedia.

```powershell
npm run preview:owner -- --revision HEAD --port 3237
```

Salin nilai direktori **Fixture** ke terminal kedua. Isi nama toko dan email yang ingin dipakai untuk simulasi. Gunakan direktori fixture yang sama untuk semua perintah berikut.

```powershell
$fixture = 'C:\path\to\fazch-owner-fixture'
npm run owner:local -- setup "$fixture" "Toko Demo" pemilik@toko.test
npm run owner:local -- inbox "$fixture"
```

Buka `owner-inbox.html` dari direktori fixture di browser dan pilih **Buka tautan** pada pesan **Aktivasi Pemilik Toko**. Buat kata sandi atau masukkan kata sandi akun yang sudah terdaftar dengan email itu. Selesaikan **Daftarkan passkey** atau **Daftarkan aplikasi autentikator**, lalu pilih **Kembali ke Masuk**. Masuk dengan kata sandi dan faktor terdaftar. Jika baru memakai aplikasi autentikator, tunggu kode berikutnya.

Undangan setup berakhir setelah 30 menit. Jika sudah kedaluwarsa, proses persiapannya terputus, atau tautan lama tidak berlaku, terbitkan ulang selama pemilik belum aktif. Buat kembali kotak masuk, muat ulang file di browser, lalu buka pesan terbaru. Penerbitan ulang membatalkan semua undangan setup dan sesi persiapan sebelumnya pada fixture itu.

```powershell
npm run owner:local -- reissue "$fixture"
npm run owner:local -- inbox "$fixture"
```

Untuk melanjutkan fixture setelah server dihentikan, gunakan SHA, hostname, dan port yang sama beserta opsi `--fixture "$fixture"`. Untuk mencoba aktivasi dari awal, mulai fixture baru tanpa opsi `--fixture`. Jika menjalankan dua pemasangan, gunakan port berbeda dan direktori fixture baru untuk masing-masing. Opsi `--host 127.0.0.1` menyediakan alamat kedua untuk menguji pemisahan; default `localhost` dipakai untuk passkey di preview.

## Serah terima

Masuk ke Dashboard dan buka **Pengaturan Toko → Akses pemilik**. Kirim undangan ke email calon pemilik. Buat ulang `owner-inbox.html` dengan perintah `inbox` dan buka pesan **Undangan serah terima Pemilik Toko** pada sesi browser terpisah. Calon memasukkan kata sandi dan menyiapkan faktor.

Di Dashboard pemilik saat ini, pilih **Perbarui status**, **Konfirmasi serah terima**, lalu **Alihkan kepemilikan**. Jika diminta, verifikasi kembali kata sandi dan faktor. Calon masuk melalui **Masuk** setelah konfirmasi sukses. Pemilik sebelumnya dapat masuk sebagai pelanggan. Sesi Dashboard di perangkatnya berakhir saat transaksi.

## Pemulihan faktor

Jika masih ada faktor cadangan, gunakan faktor itu saat Masuk. Untuk simulasi kehilangan semua faktor, catat satu referensi bukti identitas sintetis dan dua referensi persetujuan operator/kustodian yang berbeda. Jalankan perintah pemulihan saat preview aktif.

```powershell
npm run owner:local -- recover "$fixture" KASUS-DEMO PERSETUJUAN-A PERSETUJUAN-B
npm run owner:local -- inbox "$fixture"
```

Buka pesan **Pemulihan faktor Pemilik Toko**. Masukkan kata sandi akun pemilik yang sama dan daftarkan faktor pengganti. Setelah faktor siap, masuk lagi. Untuk grant yang kedaluwarsa, lakukan pemeriksaan dan otorisasi ulang, lalu jalankan kembali perintah `recover`. Akses Dashboard ditahan sampai faktor pengganti selesai.

Simpan `operator.key`, `data/auth-mail.jsonl`, `owner-inbox.html`, dan penyimpanan fixture di direktori privat lokal. Gunakan browser untuk membuka tautan dari kotak masuk dan hindari menyalin nilai rahasia ke terminal, log, tangkapan layar atau laporan.

## Mapping legacy dan rollback fixture

1. Siapkan salinan data sintetis di fixture terisolasi. Simpan salinan data sebelum simulasi. Inventarisasi ID legacy dan status bootstrap dengan `npm run owner:local -- inventory "$fixture"`.
2. Sahkan satu alamat tujuan dan tinjau semua ID hasil inventaris. Pemetaan menggunakan ID akun lama hanya setelah pemegang email membuktikan kata sandi akun tersebut dan mendaftarkan faktor. Akun legacy lain kehilangan kredensial lama dan dipertahankan sebagai data pelanggan.
3. Jalankan `npm run owner:local -- setup "$fixture" "Toko Demo" pemilik@toko.test MAP-DEMO "admin-root,legacy-admin"` dengan ID fixture yang benar. Aktivasi berhenti saat inventaris berbeda, identitas ambigu, atau faktor belum terbukti.
4. Sesudah aktivasi, bandingkan data toko dan pelanggan serta periksa audit. Coba Masuk pemilik, pemulihan faktor, dan penolakan sesi, bootstrap serta role admin lama.
5. Jika data atau hasil pemetaan perlu diperbaiki, hentikan proses fixture untuk menahan Dashboard. Tinjau salinan data dan uji ulang di fixture terpisah. Lanjutkan akses setelah penetapan pemilik dan faktor tervalidasi. Jalur bootstrap legacy tetap tertutup.

OA2 produksi masih membutuhkan store transaksional bersama dan audit RLS/akses langsung, origin HTTPS serta RP ID, penyedia email dan sender terverifikasi, penugasan operator dan kustodian, prosedur pembuktian identitas, dan persetujuan cutover per toko. Preview ini memakai adapter JSON satu proses dan email sink lokal. Pemeriksaan Vercel lokal memastikan akses admin tertutup saat store autentikasi tidak tersedia.
