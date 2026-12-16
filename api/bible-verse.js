const USFM_BY_INDEX = [
  "GEN","EXO","LEV","NUM","DEU","JOS","JDG","RUT",
  "1SA","2SA","1KI","2KI","1CH","2CH","EZR","NEH","EST",
  "JOB","PSA","PRO","ECC","SNG","ISA","JER","LAM",
  "EZK","DAN","HOS","JOL","AMO","OBA","JON","MIC","NAM","HAB",
  "ZEP","HAG","ZEC","MAL",
  "MAT","MRK","LUK","JHN","ACT","ROM","1CO","2CO","GAL",
  "EPH","PHP","COL","1TH","2TH","1TI",
  "2TI","TIT","PHM","HEB","JAS","1PE","2PE","1JN","2JN",
  "3JN","JUD","REV"
];

const PT_BOOKS = [
  "gênesis","êxodo","levítico","números","deuteronômio","josué","juízes","rute",
  "1 samuel","2 samuel","1 reis","2 reis","1 crônicas","2 crônicas","esdras","neemias","ester",
  "jó","salmos","provérbios","eclesiastes","cantares","isaías","jeremias","lamentações",
  "ezequiel","daniel","oséias","joel","amós","obadias","jonas","miquéias","naum","habacuque",
  "sofonias","ageu","zacarias","malaquias",
  "mateus","marcos","lucas","joão","atos","romanos","1 coríntios","2 coríntios","gálatas",
  "efésios","filipenses","colossenses","1 tessalonicenses","2 tessalonicenses","1 timóteo",
  "2 timóteo","tito","filemom","hebreus","tiago","1 pedro","2 pedro","1 joão","2 joão",
  "3 joão","judas","apocalipse"
];

function norm(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const BOOK_TO_USFM = new Map();
PT_BOOKS.forEach((b, idx) => {
  BOOK_TO_USFM.set(norm(b), USFM_BY_INDEX[idx]);
});
BOOK_TO_USFM.set("salmo", "PSA");
BOOK_TO_USFM.set("canticos", "SNG");
BOOK_TO_USFM.set("cantico dos canticos", "SNG");
BOOK_TO_USFM.set("atos dos apostolos", "ACT");

function extractTextFromContent(contentArr) {
  if (!Array.isArray(contentArr)) return "";
  return contentArr
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part.text === "string") return part.text;
      if (part && typeof part.lineBreak === "boolean" && part.lineBreak) return " ";
      return "";
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseVerseRange(verseStr, allVerses) {
  const clean = String(verseStr || "").trim();
  if (!clean) {
    // If no verse specified, return first 3 verses as preview
    return allVerses.slice(0, 3);
  }
  const wanted = new Set();
  clean.split(/[,;]+/).forEach((seg) => {
    const m = seg.trim().match(/^(\d+)(?:\s*[-–a]\s*(\d+))?$/);
    if (!m) return;
    const start = parseInt(m[1], 10);
    const end = m[2] ? parseInt(m[2], 10) : start;
    for (let v = Math.min(start, end); v <= Math.max(start, end); v++) {
      wanted.add(v);
    }
  });
  if (!wanted.size) return allVerses.slice(0, 3);
  return allVerses.filter((v) => wanted.has(v.number));
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=86400");
  const book = String((req.query && req.query.book) || "").trim();
  const chapter = parseInt((req.query && req.query.chapter) || "", 10);
  const verse = String((req.query && req.query.verse) || "").trim();
  const trRaw = String((req.query && req.query.translation) || "por_onbv").trim();
  const translation = ["por_onbv", "por_blj"].includes(trRaw) ? trRaw : "por_onbv";

  const usfm = BOOK_TO_USFM.get(norm(book));
  if (!usfm || !chapter || chapter < 1 || chapter > 150) {
    return res.status(400).json({ ok: false, error: "Informe livro e capítulo válidos (ex.: Salmos, capítulo 23)." });
  }

  try {
    const url = `https://bible.helloao.org/api/${translation}/${usfm}/${chapter}.json`;
    const upstream = await fetch(url);
    if (!upstream.ok) {
      return res.status(404).json({ ok: false, error: `Capítulo ${book} ${chapter} não encontrado nesta tradução.` });
    }
    const data = await upstream.json();
    const content = (data && data.chapter && data.chapter.content) || [];
    const verses = content
      .filter((item) => item && item.type === "verse" && typeof item.number === "number")
      .map((item) => ({
        number: item.number,
        text: extractTextFromContent(item.content)
      }))
      .filter((v) => v.text);

    const selected = parseVerseRange(verse, verses);
    if (!selected.length) {
      return res.status(404).json({ ok: false, error: `Versículo(s) "${verse}" não encontrado(s) em ${book} ${chapter}.` });
    }

    const joined =
      selected.length === 1
        ? selected[0].text
        : selected.map((v) => `${v.number}. ${v.text}`).join(" ");

    return res.status(200).json({
      ok: true,
      reference: `${book} ${chapter}${verse ? `:${verse}` : `:${selected[0].number}-${selected[selected.length - 1].number}`}`,
      translationName: translation === "por_onbv" ? "Nova Bíblia Viva (NBV)" : "Bíblia Livre",
      text: joined,
      verses: selected
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: (err && err.message) || "Erro ao consultar a Bíblia online."
    });
  }
};
