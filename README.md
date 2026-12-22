# Tebak Nada 🎧

Game tebak lagu acak berbasis **Next.js + React + TypeScript** yang nyaman dimainkan di HP maupun desktop, dengan **bar durasi bertahap** di dalam bar penuh (`0,5 dtk → 1 dtk → 2 dtk → 5 dtk → 10 dtk → 16 dtk`).

## Fitur

- **Bar Penuh & Bar Aktif Bertahap**: *Waveform* asli hasil render audio dengan penanda durasi aktif (`0,5 dtk`, `1 dtk`, `2 dtk`, `5 dtk`, `10 dtk`, `16 dtk` pada mode Klasik; `1 dtk`–`20 dtk` pada mode Santai).
- **Lagu Acak Tanpa Pengulangan**: Menggunakan *Fisher-Yates shuffle* sehingga setiap lagu diputar acak sebelum seluruh koleksi habis.
- **16 Lagu Studio Instan/Offline**: Aransemen multi-instrumen Web Audio API (Nusantara, Klasik Dunia, dan Tradisional Dunia).
- **Opsi Pop Online**: Pratinjau 30 detik melalui iTunes Search API (bisa diaktifkan lewat menu **Pengaturan**).
- **Ramah HP & PWA Ready**: Mode **Pilihan Ganda** (4 tombol besar) dan **Ketik Judul**, lengkap dengan `manifest.webmanifest` untuk *Add to Home Screen*.
- **Statistik & Bagikan Skor**: Simpan streak dan histogram kemenangan di `localStorage`, plus tombol salin skor emoji ke clipboard.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Untuk mencoba dari HP di satu jaringan Wi-Fi yang sama:

```bash
npm run dev -- --hostname 0.0.0.0 --port 3000
```

Lalu buka `http://<IP-LAN-komputer>:3000` di browser HP.

## Deploy ke Vercel

1. Push repositori ini ke GitHub.
2. Buka [vercel.com/new](https://vercel.com/new) dan impor repositori **tebak-lagu**.
3. Biarkan pengaturan bawaan Next.js (*Framework Preset: Next.js*), lalu klik **Deploy**.
4. URL publik `https://...vercel.app` siap langsung dibuka dari HP!
