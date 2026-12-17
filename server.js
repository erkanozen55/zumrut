// Altın fiyat sitesi: kaynaktan fiyat al, kar ekle, siteye ver.
// Node 18+ gerekir. Kurulum gerektirmez (ek paket yok).
const http = require("http");
const fs = require("fs");
const path = require("path");

// ---- AYARLAR (Render/Railway'de ortam değişkeni olarak da verilebilir) ----
const PORT = process.env.PORT || 3000;
const SOURCE_URL = process.env.SOURCE_URL || "";   // Harem Altın'dan alacağınız veri adresi
const SATIS_KAR = Number(process.env.SATIS_KAR ?? 2);   // satış fiyatına %2 ekle
const ALIS_KAR  = Number(process.env.ALIS_KAR  ?? -1);  // alış fiyatından %1 düş
const YENILEME_MS = 10000;

// Gösterilecek ürünler
const URUNLER = [
  { kod: "GRAM",   ad: "Gram Altın" },
  { kod: "CEYREK", ad: "Çeyrek Altın" },
  { kod: "YARIM",  ad: "Yarım Altın" },
  { kod: "TAM",    ad: "Tam Altın" },
  { kod: "AYAR22", ad: "22 Ayar" },
];

let kaynakFiyatlar = {};   // { GRAM: {alis, satis}, ... }
let sonGuncelleme = null;

// ---- 1) KAYNAKTAN FİYAT ÇEKME ----
// Harem Altın'ın veri formatını bana iletince bu fonksiyonu ona göre doldururuz.
// Dönmesi gereken şekil: { GRAM: {alis: 3000.5, satis: 3010.2}, ... }
async function fiyatlariCek() {
  if (!SOURCE_URL) {
    // Kaynak bağlanana kadar örnek (demo) fiyatlar
    const oynama = 1 + (Math.random() - 0.5) * 0.002;
    return {
      GRAM:   { alis: 3000 * oynama, satis: 3012 * oynama },
      CEYREK: { alis: 4900 * oynama, satis: 5040 * oynama },
      YARIM:  { alis: 9800 * oynama, satis: 10080 * oynama },
      TAM:    { alis: 19600 * oynama, satis: 20160 * oynama },
      AYAR22: { alis: 2750 * oynama, satis: 2790 * oynama },
    };
  }
  const r = await fetch(SOURCE_URL);
  const veri = await r.json();
  // TODO: 'veri' içinden yukarıdaki şekle çevirin.
  return veri;
}

async function yenile() {
  try {
    kaynakFiyatlar = await fiyatlariCek();
    sonGuncelleme = new Date().toISOString();
  } catch (e) {
    console.error("Fiyat alınamadı:", e.message);
  }
}
yenile();
setInterval(yenile, YENILEME_MS);

// ---- 2) KAR UYGULA ----
function karliFiyatlar() {
  return URUNLER.filter(u => kaynakFiyatlar[u.kod]).map(u => {
    const f = kaynakFiyatlar[u.kod];
    return {
      kod: u.kod,
      ad: u.ad,
      alis: Math.round(f.alis * (1 + ALIS_KAR / 100) * 100) / 100,
      satis: Math.round(f.satis * (1 + SATIS_KAR / 100) * 100) / 100,
    };
  });
}

// ---- 3) SUNUCU ----
http.createServer((req, res) => {
  if (req.url === "/api/fiyatlar") {
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    return res.end(JSON.stringify({ guncelleme: sonGuncelleme, fiyatlar: karliFiyatlar() }));
  }
  const dosya = path.join(__dirname, "public", "index.html");
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  fs.createReadStream(dosya).pipe(res);
}).listen(PORT, () => console.log("Çalışıyor: http://localhost:" + PORT));
