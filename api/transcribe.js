async function verifySupabaseUser(req) {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const supabaseAnonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  if (!supabaseUrl || !supabaseAnonKey) {
    return { ok: true, user: null };
  }
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) {
    return { ok: false, error: "Faça login para usar a transcrição de voz." };
  }
  try {
    const resp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: auth
      }
    });
    if (!resp.ok) {
      return { ok: false, error: "Sessão expirada. Entre novamente na sua conta." };
    }
    const user = await resp.json();
    return { ok: true, user };
  } catch (err) {
    return { ok: false, error: "Falha ao validar sessão Supabase." };
  }
}

const LANG_NAMES = {
  pt: "Português do Brasil",
  en: "Inglês",
  fr: "Francês",
  es: "Espanhol",
  it: "Italiano",
  de: "Alemão"
};

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Método não permitido." });
  }

  const authCheck = await verifySupabaseUser(req);
  if (!authCheck.ok) {
    return res.status(401).json({ ok: false, error: authCheck.error });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return res.status(503).json({
      ok: false,
      error: "Variável GEMINI_API_KEY não configurada na Vercel."
    });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const audioBase64 = (body.audioBase64 || "").trim();
  const rawMime = (body.mimeType || "audio/webm").trim();
  const mimeType = rawMime.split(";")[0] || "audio/webm";
  const langCode = (body.language || "pt").trim();

  if (!audioBase64) {
    return res.status(400).json({ ok: false, error: "Nenhum áudio enviado." });
  }

  const model = (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();
  const langHint = LANG_NAMES[langCode]
    ? `O idioma falado é ${LANG_NAMES[langCode]}.`
    : "Detecte automaticamente o idioma falado.";

  const prompt =
    `Transcreva fielmente o áudio a seguir. ${langHint} ` +
    `Aplique pontuação natural e clara sem alterar o sentido do que foi dito. ` +
    `Retorne SOMENTE o texto transcrito, sem introduções nem comentários extras. ` +
    `Se houver apenas silêncio, responda vazio.`;

  const t0 = Date.now();
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: audioBase64
                }
              }
            ]
          }
        ]
      })
    });

    if (!resp.ok) {
      const errText = await resp.text();
      return res.status(502).json({
        ok: false,
        error: `Erro na API Gemini (${resp.status}): ${errText.slice(0, 220)}`
      });
    }

    const data = await resp.json();
    const transcript = (
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join(" ") || ""
    ).trim();

    const elapsed = Number(((Date.now() - t0) / 1000).toFixed(2));
    return res.status(200).json({
      ok: true,
      transcript,
      language: langCode,
      processingSeconds: elapsed,
      model: `Gemini (${model})`
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: `Erro ao transcrever com Gemini: ${err.message}`
    });
  }
};
