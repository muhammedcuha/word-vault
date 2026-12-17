// cPanel paketi: öğrenci/tanıtım sitesinin kök klasörüne "Extract" edilecek tek zip.
// İçerik: index.php (online/build.js üretir; yalnızca AÇIK anahtar içerir), og.jpg, onizleme.webp, robots.txt, sitemap.xml
// Kullanım: npm run cpanel  →  dist/<alan-adı>-cpanel.zip
// Not: Hosting klasöründeki .wv-presence.json (PHP'nin canlı yayın kaydı) zip'te yoktur ve Extract ile silinmez.
const fs = require("node:fs"),
  path = require("node:path"),
  { execFileSync } = require("node:child_process");
const { zip } = require("./zip");
const root = path.join(__dirname, "..");
const project = JSON.parse(fs.readFileSync(path.join(root, "online", "project.json"), "utf8"));
const site = new URL(project.site);
const today = new Date().toISOString().slice(0, 10);

// öğrenci sayfasını güncel kaynaklardan yeniden üret
execFileSync(process.execPath, [path.join(root, "online", "build.js")], { stdio: "inherit" });
const php = fs.readFileSync(path.join(root, "deploy", "index.php"));
if (/PRIVATE KEY|admin\.key/.test(php.toString())) throw Error("index.php gizli bilgi içeriyor");

const entries = [
  { name: "index.php", data: php },
  { name: "og.jpg", data: fs.readFileSync(path.join(root, "online", "static", "og.jpg")) },
  { name: "onizleme.webp", data: fs.readFileSync(path.join(root, "online", "static", "onizleme.webp")) },
  { name: "robots.txt", data: Buffer.from(`User-agent: *\nAllow: /\nSitemap: ${site.origin}/sitemap.xml\n`) },
  {
    name: "sitemap.xml",
    data: Buffer.from(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${site.origin}/</loc><lastmod>${today}</lastmod><priority>1.0</priority></url>\n</urlset>\n`,
    ),
  },
];
const dist = path.join(root, "dist");
fs.mkdirSync(dist, { recursive: true });
const file = path.join(dist, `${site.hostname}-cpanel-${today}.zip`);
fs.writeFileSync(file, zip(entries));
console.log(`${path.relative(root, file)} · ${entries.map((e) => e.name).join(", ")}`);
