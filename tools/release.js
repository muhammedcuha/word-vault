// Dağıtım paketi: dist/WordVault-<sürüm>.zip ve dist/SHA256SUMS.txt
// Güvenlik: Yalnızca aşağıdaki izin listesindeki dosyalar pakete girer. data/ (anahtarlar, öğrenci adları),
// bin/, deploy/, test-artifacts/, yedek zip'ler ve günlükler hiçbir koşulda eklenmez.
// Kullanım: npm run release
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { zip } = require("./zip");
const root = path.join(__dirname, "..");
const { version } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const name = `WordVault-${version}`;

const INCLUDE = [
  "BASLAT.bat", "TEST.bat", "ONLINE_BASLAT.bat", "ONLINE_KAPAT.bat", "ONLINE_KONTROL.bat", "CLOUDFLARED_INDIR.bat",
  "launch.ps1", "server.js", "game.js", "schedule.js", "online-gateway.js",
  "package.json", "package-lock.json",
  "README.md", "OKU.txt", "ONLINE.md", "RAPOR.md", "CHANGELOG.md", "SECURITY.md", "LICENSE", "LICENSE-CONTENT.md",
  "test.js", "schedule-test.js", "joker-test.js", "classroom-test.js", "gateway-test.js",
  "public/", "online/", "tools/", "assets/fonts/", "docs/",
];
const NEVER = /(^|\/)(data|bin|deploy|node_modules|test-artifacts|\.beta|kaynak)(\/|$)|\.(log|zip|pem|key)$|(^|\/)\./;

function collect(rel) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) throw Error("Eksik dosya: " + rel);
  if (fs.statSync(abs).isDirectory())
    return fs.readdirSync(abs).flatMap((f) => collect(path.posix.join(rel.replace(/\/$/, ""), f)));
  return [rel];
}
const files = [...new Set(INCLUDE.flatMap(collect))].filter((f) => !NEVER.test(f)).sort();
for (const f of files) if (/admin\.key|online-signing|state\.json|archive-/.test(f)) throw Error("Gizli dosya pakete giremez: " + f);

const buf = zip(
  files.map((rel) => {
    const abs = path.join(root, rel);
    return { name: `${name}/${rel}`, data: fs.readFileSync(abs), mtime: fs.statSync(abs).mtime };
  }),
);
const dist = path.join(root, "dist");
fs.mkdirSync(dist, { recursive: true });
const file = path.join(dist, name + ".zip");
fs.writeFileSync(file, buf);
const sha = crypto.createHash("sha256").update(buf).digest("hex");
fs.writeFileSync(path.join(dist, "SHA256SUMS.txt"), `${sha}  ${name}.zip\n`);
console.log(`${path.relative(root, file)} · ${files.length} dosya · ${Math.round(buf.length / 1024)} KB`);
console.log(`SHA-256: ${sha}`);
