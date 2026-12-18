/**
 * GET /api/check-word?word=FORMA
 * Validates whether a guessed word is a real Portuguese word (accent-insensitive)
 * using Dicionário Aberto (/near/) + Portuguese Wiktionary API.
 */

function normalizePT(str) {
  return String(str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z]/g, "");
}

async function fetchJsonWithTimeout(url, timeoutMs = 4000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        "User-Agent": "Re-Brain/1.0 (word-validator)",
        Accept: "application/json"
      }
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const raw = String(req.query.word || "").trim();
  const norm = normalizePT(raw);
  if (!norm || norm.length < 3 || norm.length > 16) {
    return res.status(400).json({ ok: false, valid: false, error: "Palavra inválida" });
  }

  // Quick structural sanity check for Portuguese words
  if (!/[aeiou]/.test(norm) || /(.)\1{3}/.test(norm)) {
    return res.status(200).json({ ok: true, valid: false, word: norm, source: "rules" });
  }

  try {
    // 1. Check Dicionário Aberto (/near/ returns accent-insensitive headword matches)
    const daNear = await fetchJsonWithTimeout(
      `https://api.dicionario-aberto.net/near/${encodeURIComponent(norm)}`,
      3500
    );
    if (Array.isArray(daNear) && daNear.some((w) => normalizePT(w) === norm)) {
      res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=604800");
      return res.status(200).json({ ok: true, valid: true, word: norm, source: "dicionario-aberto" });
    }

    // 2. Check Portuguese Wiktionary (exact title + search to catch plurals, conjugations & accented forms)
    const wiktExact = await fetchJsonWithTimeout(
      `https://pt.wiktionary.org/w/api.php?action=query&titles=${encodeURIComponent(norm)}&format=json`,
      3500
    );
    const pages = wiktExact?.query?.pages || {};
    const hasExactPage = Object.values(pages).some((p) => p && !("missing" in p) && normalizePT(p.title) === norm);
    if (hasExactPage) {
      res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=604800");
      return res.status(200).json({ ok: true, valid: true, word: norm, source: "wiktionary-exact" });
    }

    const wiktSearch = await fetchJsonWithTimeout(
      `https://pt.wiktionary.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(norm)}&srnamespace=0&srlimit=12&format=json`,
      3500
    );
    const hits = wiktSearch?.query?.search || [];
    const hasAccentOrFlexMatch = hits.some((h) => {
      const titleClean = String(h.title || "").trim();
      if (!titleClean || /\s/.test(titleClean)) return false;
      return normalizePT(titleClean) === norm;
    });
    if (hasAccentOrFlexMatch) {
      res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=604800");
      return res.status(200).json({ ok: true, valid: true, word: norm, source: "wiktionary-search" });
    }

    // If at least one dictionary answered cleanly and neither matched, reject as non-word
    if (daNear !== null || wiktExact !== null || wiktSearch !== null) {
      res.setHeader("Cache-Control", "s-maxage=3600");
      return res.status(200).json({ ok: true, valid: false, word: norm, source: "verified-absent" });
    }

    // Both upstream APIs unreachable: fail-open so user isn't blocked offline
    return res.status(200).json({ ok: true, valid: true, word: norm, source: "offline-fallback" });
  } catch {
    return res.status(200).json({ ok: true, valid: true, word: norm, source: "error-fallback" });
  }
}
