// Yazı tiplerini public/fonts.css içine gömer (data: URI).
// Neden gömülü: Yerel ağ oyunu internetsiz çalışmalı (CDN yok) ve çevrimiçi öğrenci sayfası (PHP)
// sıkı bir CSP ile yalnızca tek dosya olarak yayımlanıyor. Yazı tipleri SIL Open Font License 1.1 ile lisanslıdır
// (assets/fonts/OFL.txt). Kullanım: node tools/build-fonts.js
const fs = require("node:fs"),
  path = require("node:path");
const root = path.join(__dirname, "..");
const dir = path.join(root, "assets", "fonts");
const LATIN =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT =
  "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";
const faces = [
  ["WV Display", "bodoni-moda", "400 900", "wght"],
  ["WV Sans", "montserrat", "100 900", "wght"],
  ["WV Mono", "jetbrains-mono", "500", "500"],
];
let css =
  "/* Word Vault — gömülü yazı tipleri (tools/build-fonts.js üretir). Bodoni Moda, Montserrat, JetBrains Mono: SIL OFL 1.1 */\n";
for (const [family, file, weight, variant] of faces) {
  for (const [subset, range] of [
    ["latin", LATIN],
    ["latin-ext", LATIN_EXT],
  ]) {
    const name = `${file}-${subset}-${variant}-normal.woff2`;
    const b64 = fs.readFileSync(path.join(dir, name)).toString("base64");
    css += `@font-face{font-family:"${family}";font-style:normal;font-display:swap;font-weight:${weight};src:url(data:font/woff2;base64,${b64}) format("woff2");unicode-range:${range}}\n`;
  }
}
fs.writeFileSync(path.join(root, "public", "fonts.css"), css);
console.log(`public/fonts.css hazır (${Math.round(css.length / 1024)} KB)`);
