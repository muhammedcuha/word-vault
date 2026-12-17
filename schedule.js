const { randomInt } = require("node:crypto");

const initial = "ABDEGORSTW";
const roundCount = 20;
const prompts = {
  BE: "Olmak",
  BED: "Yatak",
  DO: "Yapmak",
  EAT: "Yemek",
  GET: "Almak",
  GO: "Gitmek",
  ROAD: "Yol",
  STAY: "Kalmak",
  TEA: "Çay",
  THROW: "Fırlatmak",
  WATER: "Su",
  BUS: "Otobüs",
  FLIGHT: "Uçuş",
  GATE: "Kapı",
  HOTEL: "Otel",
  MAP: "Harita",
  MARKET: "Pazar",
  PASSPORT: "Pasaport",
  ROOM: "Oda",
  ROUTE: "Güzergah",
  TICKET: "Bilet",
  TRAIN: "Tren",
  TRAVEL: "Seyahat",
  TRIP: "Gezi",
  CASTLE: "Kale",
  CONSERVATION: "Koruma",
  GUIDE: "Rehber",
  HERITAGE: "Miras",
  HISTORY: "Tarih",
  MONUMENT: "Anıt",
  MUSEUM: "Müze",
  PALACE: "Saray",
  TEMPLE: "Tapınak",
  TOUR: "Tur",
  TOURISM: "Turizm",
};
const pool = Object.keys(prompts);
const openers = ["GO", "BE", "DO"];
const warmup = [...openers, "BED", "EAT", "GET", "TEA"];
const everyday =
  "ROAD STAY WATER GATE BUS ROOM MAP TOUR TRIP TRAIN HOTEL".split(" ");
const medium =
  "THROW TICKET MARKET ROUTE FLIGHT TRAVEL GUIDE CASTLE TEMPLE PALACE".split(
    " ",
  );
const advanced =
  "PASSPORT CONSERVATION HERITAGE HISTORY MONUMENT MUSEUM TOURISM".split(" ");

function draw(words, count) {
  const available = words.slice();
  return Array.from(
    { length: count },
    () => available.splice(randomInt(available.length), 1)[0],
  );
}

// Bir harfin her ek kopyasını ilk gerektiği tura göre sıraya koy.
// i numaralı turdan önce yalnızca i - 1 hediye dağıtılmış olabilir.
function planGifts(words) {
  let gifts = "";
  for (const [index, word] of words.entries()) {
    let bag = initial + gifts;
    for (const c of word) {
      if (bag.includes(c)) bag = bag.replace(c, "");
      else gifts += c;
    }
    if (gifts.length > index) return null;
  }
  while (gifts.length < words.length)
    gifts += initial[randomInt(initial.length)];
  return gifts;
}

function makeSchedule(words, gifts) {
  if (
    words.length !== roundCount ||
    new Set(words).size !== roundCount ||
    gifts.length !== roundCount ||
    !/^[A-Z]+$/.test(gifts)
  )
    throw Error("Geçersiz tur sayısı, tekrarlı kelime veya eksik hediye");
  let letters = initial;
  const rounds = words.map((word, i) => {
    let bag = letters;
    if (!Object.hasOwn(prompts, word) || word.length > 12)
      throw Error("Geçersiz yarışma kelimesi");
    for (const c of word) {
      if (!bag.includes(c))
        throw Error("Ortak harfler yetersiz, tur " + (i + 1));
      bag = bag.replace(c, "");
    }
    letters += gifts[i];
    return [prompts[word], word];
  });
  return { rounds, gifts };
}

// Önceki sürümde kaydedilmiş, başlamış oyunlar aynı sırada devam eder.
const legacy = makeSchedule(
  "GO BE WATER ROAD TRAIN HOTEL THROW TOUR GUIDE CASTLE TICKET MARKET TEMPLE PALACE TOURISM HERITAGE MUSEUM MONUMENT PASSPORT CONSERVATION".split(
    " ",
  ),
  "INHLUCKTMPEAUMNSPVOE",
);

function createSchedule(previousOpening) {
  const [first] = draw(
    openers.filter((word) => word !== previousOpening),
    1,
  );
  for (let attempt = 0; attempt < 64; attempt++) {
    const words = [
      first,
      ...draw(
        warmup.filter((word) => word !== first),
        2,
      ),
      ...draw(everyday, 6),
      ...draw(medium, 6),
      ...draw(advanced, 5),
    ];
    const gifts = planGifts(words);
    if (gifts) return makeSchedule(words, gifts);
  }
  // Kura tekrarlarının süresi sınırlıdır. Yedek planda da dört zorluk
  // grubunu ve önceki oyundan farklı açılışı koru.
  const words = [
    first,
    "BED",
    "TEA",
    "ROAD",
    "TRAIN",
    "HOTEL",
    "WATER",
    "TOUR",
    "TRIP",
    "THROW",
    "GUIDE",
    "CASTLE",
    "TICKET",
    "MARKET",
    "TEMPLE",
    "HERITAGE",
    "MUSEUM",
    "MONUMENT",
    "PASSPORT",
    "CONSERVATION",
  ];
  return makeSchedule(words, planGifts(words));
}

module.exports = { createSchedule, initial, legacy, pool, roundCount };
