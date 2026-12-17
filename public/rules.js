// Yalnızca sınıfa gösterilecek bilgiler. Sunucu bu dizinin uzunluğuyla sayfa numarasını doğrular.
const rulePages = [
  {
    label: "Takımlar",
    title: "Sıra kimde?",
    lead: "Türkçe kelimeyi görünce İngilizcesini oluştur. 20 turun sonunda en yüksek puanı alan takım kazanır.",
    visual:
      '<span class="piece green">01</span><span class="divider">×</span><span class="piece blue">02</span>',
    notes: [
      "Her turda iki takımdan birer öğrenci yarışır. Ekranda adı vurgulanan oyuncu cevap verir.",
      "Sıra her tur otomatik değişir. Takım kaptanını ♛ işaretinden tanırsın.",
    ],
  },
  {
    label: "Harfler",
    title: "Harfleri sırala",
    lead: "12 bölmeli ıstakaya harfleri yerleştirmek için taşlara tıkla veya klavyeyi kullan.",
    visual:
      '<span class="piece">A</span><span class="piece">B</span><span class="piece empty"></span><span class="piece empty"></span>',
    notes: [
      "İlk harflerin A, B, D, E, G, O, R, S, T ve W. Aynı harfi iki kez yazmak için iki kopya gerekir.",
      "Bir harfi çıkarmak için üzerine tıkla. Backspace son harfi siler. Her turda harflerini tekrar kullanabilirsin.",
    ],
  },
  {
    label: "Cevap",
    title: "Cevabını kilitle",
    lead: "Emin olduğunda Enter tuşuna bas veya “Cevabı kilitle”yi seç. Kilitlenen cevap değişmez.",
    visual: '<span class="piece wide">Enter ↵</span>',
    notes: [
      "İki takım da kilitlerse sonuç hemen açıklanır. Süre biterse sunucuya ulaşan son dizilim değerlendirilir.",
      "Öğretmen oyunu duraklattığında saat de durur. Oyun devam edene kadar harf veya cevap seçemezsin.",
    ],
  },
  {
    label: "Puanlama",
    title: "Önce doğru, sonra hızlı",
    lead: "Doğru cevap 100 puan getirir. Yanlış veya boş cevap 0 puandır. Son turda puanlar ikiye katlanır.",
    visual:
      '<span class="piece wide green">100</span><span class="piece wide blue">+20</span>',
    notes: [
      "Tek doğruyu veren takım 20 ek puan alır. İki cevap da doğruysa rakibinden yarım saniyeden fazla erken kilitleyen takım bonusu kazanır.",
      "Fark yarım saniye veya daha azsa iki doğru cevap da eşit puan alır. Bu turda market açılmaz.",
    ],
  },
  {
    label: "Altın joker",
    title: "İki öğrenci, iki doğru",
    lead: "4. turdan itibaren aynı takımdan iki farklı öğrenci art arda birer doğru cevap verirse takım kalıcı altın joker kazanır.",
    visual:
      '<span class="piece green">✓</span><span class="piece green">✓</span><span class="divider">→</span><span class="piece star">★</span>',
    notes: [
      "Örneğin 4. turda Ece, 5. turda Ali doğru cevap verirse yıldız 6. turda açılır. Yanlış veya boş cevap seriyi keser.",
      "Her tur bir harfin yerine ★ taşını seç veya klavyede * yaz. Joker sonraki turda tekrar kullanılabilir.",
    ],
  },
  {
    label: "Letter Market",
    title: "Takımına harf seç",
    lead: "Her turun sonunda iki takım da aynı yeni harfi alır. Hız bonusunu kazanan takım bir harf daha seçebilir.",
    visual:
      '<span class="piece">+1</span><span class="divider">+</span><span class="piece wide blue">♛ +1</span>',
    notes: [
      "Kaptanın marketten bir harf seçmek için 10 saniyesi var. Seçmezse ilk stoktaki harf otomatik eklenir.",
      "Harfler oyun boyunca takımda kalır. Her soruyu başlangıç ve ortak harflerle çözebilirsin.",
    ],
  },
];
if (typeof module !== "undefined") module.exports = rulePages;
