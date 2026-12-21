# DESIGN.md (ringkasan)

Sumber lengkap: [docs/04-DESIGN-SYSTEM.md](docs/04-DESIGN-SYSTEM.md). Bila ada beda, docs/04 menang. Bahasa UI: Indonesia.

Arah visual default: **fintech ungu bersih** (referensi E-Wallet di `design-reference/`, D-038, docs/04 bagian 1 dan 9). Terang adalah mode default, gelap diturunkan dari palet ungu. Bisa diganti lewat token.

## Token inti

Nilai sebenarnya ada di `apps/web/src/app/globals.css`; kontras diuji oleh `tokens.test.ts`.
Light (default): bg `#FFFFFF`, surface-2 `#F7F5FA`, ink `#0E0023`, muted `#6A6673`, border `#E9E5EF`, primary ungu `#6F12F6` (teks di atasnya putih), soft `#F1E9FF`. Hero: gradient `#1C0044` ke `#4C00BB`, teks putih.
Dark: bg `#0E0023`, surface `#1A0A38`, ink `#F4F0FF`, muted `#B3A9C9`, primary `#B48CFF` (teks di atasnya `#0E0023`). Kartu pastel (dekoratif): peach, yellow, lilac, mint, sky.
Uang (light): income `#1F7A4D`, expense `#B3261E`, transfer `#2F6690`, owed-pending `#8F5400`, owed-settled `#4F7259`. Nilai dark ada di docs/04.
Pihak: Abid `#2F6FB0`, X `#B8466D`, Bersama `#4E6E35`.
Status tempat: wishlist `#6D5BB5`, visited `#1F7A4D`, revisit `#9A5C08`, blacklist `#6B6B6B`.
Selalu pakai CSS variable, jangan hardcode hex di komponen. Ungu dan pastel hanya dekorasi dan penanda aktif, bukan makna income atau expense.

## Aturan

- Font: Inter saja, angka `tabular-nums`, self-host.
- Radius xs 8, sm 12, md 18 (tombol, tile), lg 22 (kartu), xl 32 (sheet dan hero), input 20, pill untuk chip dan FAB. Jarak skala 4px, margin layar 24, area tap minimal 48px, teks isi 16px.
- Rupiah: `Rp 87.500`, negatif `-Rp 87.500`, ringkas `Rp 1,5 jt` / `Rp 87 rb`. Simpan integer, format hanya saat tampil.
- Tanggal: `Sen, 9 Nov`, jam 24 jam, zona Asia/Jakarta.
- Warna bukan satu-satunya pembeda: selalu sertakan ikon, tanda, atau teks.
- Pola wajib: QuickPick "Dibayar pakai dana siapa?" dan "Ini buat siapa?"; field confidence rendah di-highlight; setiap layar punya state kosong, loading, error.
- Navigasi bawah menempel dengan lekukan dan FAB Scan di tengah. 5 tab: Tempat, Keuangan, Scan (FAB), Perlu diganti, Pengaturan (docs/05). Tab aktif berwarna primary dengan ikon solid dan label.
