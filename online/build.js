// Çevrimiçi öğrenci sayfasını tek bir PHP dosyasında birleştirir: deploy/index.php
// İçerik: öğrenci arayüzü (app.js), kural kitapçığı (rules.js + book.js), tanıtım sayfası (portal.js),
// gömülü yazı tipleri ve SEO etiketleri. Özel imza anahtarı data/ içinde kalır; PHP'ye yalnızca açık anahtar yazılır.
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const root = path.join(__dirname, "..");
const data = path.join(root, "data");
fs.mkdirSync(data, { recursive: true });
const pem = path.join(data, "online-signing.pem");
if (!fs.existsSync(pem)) {
  const { privateKey } = crypto.generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });
  fs.writeFileSync(pem, privateKey.export({ type: "pkcs8", format: "pem" }), {
    flag: "wx",
    mode: 0o600,
  });
}
const pub = crypto
  .createPublicKey(fs.readFileSync(pem))
  .export({ type: "spki", format: "pem" })
  .trim();
const read = (f) => fs.readFileSync(path.join(root, f), "utf8").trim();
const project = JSON.parse(read("online/project.json"));
const SITE = project.site.replace(/\/$/, "");

const js = read("public/app.js").replaceAll('fetch("/api",', "fetch(apiURL,");
if ((js.match(/fetch\(apiURL,/g) || []).length !== 2)
  throw Error("Beklenmedik API sürümü");
const portalJs = read("online/portal.js").replace(
  "/*@@PROJECT@@*/ {}",
  () => JSON.stringify(project),
);
// Kitapçık bekleme/tanıtım ekranında da açılabilsin diye rules.js ve book.js üst düzeydedir.
const script =
  read("public/rules.js") +
  "\n" +
  read("public/book.js") +
  "\n" +
  portalJs +
  "\nfunction startStudent(apiURL){\n" +
  js +
  "\n}";
new Function(script);

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const title = "Word Vault — Sınıfta İngilizce kelime yarışması | Mesleki Yabancı Dil I";
const description =
  "İki takımlı, harf taşlarıyla oynanan İngilizce kelime yarışması. Mesleki Yabancı Dil I dersi için Muhammed Çuha tarafından geliştirildi. Açık kaynak; öğretmen bilgisayarında yerel ağda ya da internetten oynanır.";
const ld = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": ["SoftwareApplication", "LearningResource"],
      name: "Word Vault",
      alternateName: "Word Vault — İngilizce kelime yarışması",
      description,
      url: SITE + "/",
      image: SITE + "/og.jpg",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Windows 10, Windows 11 (öğretmen); güncel tarayıcı (öğrenci)",
      softwareVersion: project.version,
      inLanguage: ["tr", "en"],
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "TRY" },
      learningResourceType: "Game",
      educationalLevel: "Higher education",
      teaches: "English vocabulary recall and spelling",
      audience: { "@type": "EducationalAudience", educationalRole: "student" },
      author: { "@type": "Person", name: project.author, url: project.portfolio },
      codeRepository: project.repository,
      license: "https://opensource.org/licenses/MIT",
    },
  ],
};
const head = [
  `<title>${esc(title)}</title>`,
  `<meta name="description" content="${esc(description)}" />`,
  `<link rel="canonical" href="${SITE}/" />`,
  `<meta property="og:type" content="website" />`,
  `<meta property="og:site_name" content="Word Vault · cuha.tr" />`,
  `<meta property="og:locale" content="tr_TR" />`,
  `<meta property="og:title" content="${esc(title)}" />`,
  `<meta property="og:description" content="${esc(description)}" />`,
  `<meta property="og:url" content="${SITE}/" />`,
  `<meta property="og:image" content="${SITE}/og.jpg" />`,
  `<meta property="og:image:width" content="1200" />`,
  `<meta property="og:image:height" content="630" />`,
  `<meta name="twitter:card" content="summary_large_image" />`,
  `<meta name="author" content="${esc(project.author)}" />`,
  `<script type="application/ld+json" nonce="<?= $nonce ?>">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
].join("\n    ");

const html = read("public/index.html")
  .replace(/<title>[\s\S]*?<\/title>/, () => head)
  .replace(
    /<link rel="stylesheet"[\s\S]*?<\/head>/,
    () =>
      '<style nonce="<?= $nonce ?>">' +
      read("public/fonts.css") +
      "\n" +
      read("public/style.css") +
      "\n" +
      read("public/rules.css") +
      "\n" +
      read("online/landing.css") +
      "</style></head>",
  )
  .replace("WORDVAULT.CUHA.TR</footer>", () => '<a href="/?hakkinda">BU OYUN HAKKINDA</a></footer>')
  .replace(
    "</body>",
    () => '<script nonce="<?= $nonce ?>">\n' + script + "\n</script></body>",
  );
if (!html.includes("BU OYUN HAKKINDA")) throw Error("Altbilgi bağlantısı eklenemedi");
const portal = read("online/portal.php")
  .replaceAll("@@HOST@@", new URL(SITE).hostname)
  .replace("@@PUBLIC@@", pub)
  .replace("@@HTML@@", () => html);
if (
  portal.includes("PRIVATE KEY") ||
  portal.includes("CONSERVATION") ||
  portal.includes("admin.key")
)
  throw Error("Yayın içeriği güvenli değil");
fs.mkdirSync(path.join(root, "deploy"), { recursive: true });
fs.writeFileSync(path.join(root, "deploy", "index.php"), portal);
console.log(`Öğrenci sayfası hazır: deploy/index.php (${Math.round(portal.length / 1024)} KB)`);
