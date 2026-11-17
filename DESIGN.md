# DESIGN.md (ringkasan)

Sumber lengkap: [docs/04-DESIGN-SYSTEM.md](docs/04-DESIGN-SYSTEM.md). Bila ada beda, docs/04 menang. Bahasa UI: Indonesia.

Arah visual default: **neon gelap + kartu pastel** (referensi dari pemilik, docs/04 bagian 1 dan 9). Gelap adalah mode utama, terang memakai kartu pastel. Bisa diganti lewat token (Open Question Q-002).

## Token inti

Dark (utama): bg `#0A0A0A`, surface `#141414`, ink `#F5F5F5`, muted `#9C9C9C`, primary lime `#C8F31D` (teks di atasnya `#0A0A0A`), border `#2A2A2A`.
Light: bg `#F3F2EF`, surface `#FFFFFF`, ink `#1A1A1A`, primary oranye `#EE7A14` (teks `#1A1A1A`). Kartu pastel: peach `#F9B27C`, yellow `#F7DD72`, lilac `#D9C4F5`, mint `#BFEBB0`, sky `#BBDDF7`.
Uang (light): income `#1F7A4D`, expense `#B3261E`, transfer `#2F6690`, owed-pending `#B26A00`, owed-settled `#5B7F66`. Nilai dark ada di docs/04.
Pihak: Abid `#2F6FB0`, X `#B8466D`, Bersama `#5E8040`.
Status tempat: wishlist `#6D5BB5`, visited `#1F7A4D`, revisit `#C27A1A`, blacklist `#6B6B6B`.
Selalu pakai CSS variable, jangan hardcode hex di komponen. Lime dan pastel hanya dekorasi dan penanda aktif, bukan makna income atau expense.

## Aturan

- Font: Inter saja, angka `tabular-nums`, self-host.
- Radius 8/16/28, kapsul/pill untuk tab aktif dan chip, jarak skala 4px, area tap minimal 48px, teks isi 16px.
- Rupiah: `Rp 87.500`, negatif `-Rp 87.500`, ringkas `Rp 1,5 jt` / `Rp 87 rb`. Simpan integer, format hanya saat tampil.
- Tanggal: `Sen, 9 Nov`, jam 24 jam, zona Asia/Jakarta.
- Warna bukan satu-satunya pembeda: selalu sertakan ikon, tanda, atau teks.
- Pola wajib: QuickPick "Dibayar pakai dana siapa?" dan "Ini buat siapa?"; field confidence rendah di-highlight; setiap layar punya state kosong, loading, error.
- Navigasi bawah kapsul melayang, tab aktif menjadi pill berlabel warna primary. 5 tab: Tempat, Keuangan, Scan, Perlu diganti, Pengaturan (docs/05).
