# elmaOS — Web Telefon

Tarayıcıda çalışan, iOS esintili bir telefon simülatörü. Saf HTML/CSS/JavaScript (ES modülleri) — **derleme adımı yok**, doğrudan Netlify'a deploy edilir.

## Netlify'a yükleme

**Yöntem 1 – GitHub ile:** Netlify → *Add new site → Import an existing project* → bu depoyu seç.
Build command: *(boş)*, Publish directory: `.` (ayarlar `netlify.toml` içinde zaten hazır).

**Yöntem 2 – Sürükle bırak:** Depo klasörünü https://app.netlify.com/drop adresine sürükle.

Yerelde denemek için (ES modülleri `file://` ile çalışmaz):

```bash
python3 -m http.server 8000
```

## Özellikler

- **Kilit ekranı:** saat/tarih, bildirimler, müzik kontrolü, fener ve kamera düğmeleri, 4/6 haneli parola
- **Ana ekran:** widget'lar, sayfalar, dock, rozetler, Spotlight arama (uygulama, kişi, not, hesaplama, web)
- **Düzenleme modu:** simgeye basılı tut → hızlı işlemler / "Ana Ekranı Düzenle", sürükleyerek taşı
- **Jestler:** alttan kaydır → ana ekran, kaydırıp bekle → uygulama değiştirici (kartı yukarı at → kapat)
- **Denetim Merkezi** (sağ üst) ve **Bildirim Merkezi** (sol üst), **Dinamik Ada**, yan tuşlar (kilit, ses, sessiz mod)
- **Uygulamalar:** Safari, Ayarlar, Telefon, Mesajlar, Müzik, Kamera, Fotoğraflar, Saat, Takvim, Hava Durumu, Haritalar, Notlar, Anımsatıcılar, Hesap Makinesi, Kişiler, Ses Kayıtları

Tüm veriler yalnızca tarayıcıda (localStorage / IndexedDB) saklanır.

### Kısayollar
`Esc` ana ekran · `Alt+L` / `F1` kilitle/uyandır · `Alt+S` uygulama değiştirici · kilit ekranında `Enter`

### Notlar
- Safari siteleri `iframe` içinde açar; bazı siteler (YouTube, GitHub, Instagram…) buna izin vermez, bu durumda "Tarayıcıda Aç" seçeneği çıkar.
- Hava Durumu verisi [Open-Meteo](https://open-meteo.com), haritalar OpenStreetMap + Leaflet ile gelir.
- Kamera / mikrofon / konum tarayıcı izni ister; Netlify HTTPS sağladığı için sorunsuz çalışır. Kamera yoksa demo görüntü kullanılır.
- Müzikteki parçalar WebAudio ile anlık üretilen özgün melodilerdir.
- Bu proje Apple ile ilişkili değildir; tüm simgeler ve tasarımlar bu proje için çizilmiştir.
