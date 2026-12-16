# Preview dan pengujian Batch 1

Panduan ini berlaku untuk revisi historis Batch 1 `842df77a7383e7d58690ac6743bbe618acf72c64`. Untuk setup Pemilik Toko pada revisi terbaru, gunakan [fixture lokal Pemilik Toko](owner-local.md).

Jalankan dari worktree Batch 1 dengan Node.js 22 LTS atau lebih baru, npm, Git, dan tar. Ganti SHA dengan revisi implementasi yang hendak ditinjau, lalu pilih port yang kosong.

```powershell
npm run preview:batch1 -- --revision <implementation-sha> --port 3219 --seed-admin
```

Script mengekstrak revisi tersebut dan memasang dependensi dari lockfile di direktori sementara. Build, data JSON, akun uji, unggahan dan email sink berada di direktori fixture yang dicetak ke terminal. Express hanya mendengarkan di loopback. Buka origin `http://localhost:3219` yang dicetak, karena passkey browser memakai RP ID `localhost`. Simpan terminal tetap terbuka untuk memakai preview.

- Buka `data/local-admin.json` di folder fixture untuk melihat akun uji dan tautan enrollment yang berlaku 15 menit. Buka tautannya, masukkan kredensial lokal, lalu pilih **Daftarkan passkey** atau **Daftarkan aplikasi autentikator**. Masuk kembali dengan faktor terdaftar. TOTP yang dipakai saat enrollment tidak dapat dipakai kembali untuk login. Untuk passkey cadangan, buka **Kelola faktor admin** dari menu profil Dashboard sesudah login dengan faktor. [W3C WebAuthn](https://www.w3.org/TR/webauthn-3/)
- Buat akun pelanggan dengan alamat `example.test` dan buka tautan dari `data/auth-mail.jsonl`. Klik konfirmasi untuk menebus tautan. Ulangi dengan **Lupa kata sandi?** untuk menguji reset dan pencabutan sesi.
- Setelah server fixture berhenti, jalankan kembali dengan SHA dan port yang sama serta `--fixture <folder-fixture>` untuk memuat data yang sama. Gunakan satu proses Express per fixture.

## Uji pemulihan admin lokal

Simulasikan dua persetujuan yang terpisah, hentikan proses fixture, lalu jalankan dari direktori `source` di folder fixture. Isi dua referensi persetujuan lokal dan sesuaikan lokasi serta port.

```powershell
$env:FAZCH_DATA_DIR = '<folder-fixture>\data'
$env:FAZCH_AUTH_ORIGIN = 'http://localhost:3219'
node --import tsx scripts/seed-batch1-admin.ts recover admin@fazch.test fixture-owner-check fixture-custodian-check
```

Mulai ulang preview dari worktree dengan `--fixture`. Catatan `local-admin.json` yang baru memberikan tautan enrollment. Sesi dan faktor sebelumnya telah dicabut. Lihat hasil audit di data fixture dan pemberitahuan di email sink. Dua referensi merupakan persetujuan yang disimulasikan dalam fixture.

## Menjalankan pengujian

```powershell
npm run lint
npm test
npx playwright-core install chromium
npm run test:checkout
npm run test:mobile-layout
npm run test:auth
npm run build:api
```

Pengujian Playwright memakai build dan data sementara. Suite API memakai jam fixture untuk batas masa berlaku, tebus paralel, perubahan peran, serta proses Express baru untuk memeriksa penyimpanan sesi. Pengujian Vercel lokal mencakup konfigurasi rewrite dan handler HTTP yang menutup akses admin ketika belum ada penyimpanan autentikasi bersama.

## Gerbang deployment

Autentikasi Batch 1 aktif hanya pada origin loopback dengan data JSON terisolasi. Vercel dan Express yang memakai Supabase menutup akses akun/admin sampai tersedia adapter autentikasi transaksional bersama. Deployment juga memerlukan origin dan RP ID HTTPS, email delivery dengan antrean dan retry, pemetaan admin individual, audit RLS dan akses data langsung, serta custodian recovery yang sudah ditetapkan. Pemetaan/cutover nyata, pengiriman eksternal, Vercel hosted, Supabase hosted dan verifikasi di perangkat fisik berstatus **NOT RUN**.
