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
    return { ok: false, error: "Faça login para usar a avaliação oral com IA." };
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
    return { ok: true };
  } catch {
    return { ok: false, error: "Falha ao validar sessão Supabase." };
  }
}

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
  const languageName = (body.languageName || "Inglês").trim();
  const level = (body.level || "B1").trim();
  const promptTopic = (body.prompt || "").trim();

  if (!audioBase64) {
    return res.status(400).json({ ok: false, error: "Nenhum áudio enviado para avaliação." });
  }

  const envModel = (process.env.GEMINI_MODEL || "").trim();
  const modelCandidates = [
    ...(envModel && envModel !== "gemini-2.5-flash" ? [envModel] : []),
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash"
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  const instruction =
    `Você é um(a) avaliador(a) e professor(a) acolhedor(a) e preciso(a) de ${languageName} (nível atual declarado: ${level}).\n` +
    (promptTopic ? `Tema proposto para a fala: "${promptTopic}".\n` : "") +
    `OUÇA atentamente o áudio enviado pelo estudante e responda ESTRITAMENTE em JSON válido (sem markdown \`\`\`json) com esta estrutura exata:\n` +
    `{\n` +
    `  "transcript": "transcrição fiel do que foi falado em ${languageName}",\n` +
    `  "scores": {\n` +
    `    "pronuncia": 0,\n` +
    `    "entonacao": 0,\n` +
    `    "vocabulario": 0,\n` +
    `    "acuracia": 0,\n` +
    `    "fluencia": 0\n` +
    `  },\n` +
    `  "estimatedCefr": "A1|A2|B1|B2|C1|C2",\n` +
    `  "feedback": {\n` +
    `    "pronuncia": "comentário específico em português sobre sons/palavras pronunciadas no áudio",\n` +
    `    "entonacao": "comentário em português sobre ritmo, pausas, ênfase e melodia da fala",\n` +
    `    "vocabulario": "comentário em português sobre variedade lexical e sugestões de palavras melhores",\n` +
    `    "acuracia": "comentário em português sobre gramática, concordância e tempos verbais",\n` +
    `    "fluencia": "comentário em português sobre naturalidade, hesitações e clareza geral"\n` +
    `  },\n` +
    `  "naturalVersion": "versão reescrita de forma natural e fluente em ${languageName} mantendo a mesma ideia do estudante",\n` +
    `  "strengths": ["ponto forte 1 em português", "ponto forte 2 em português"],\n` +
    `  "nextTips": ["dica prática 1 em português", "dica prática 2 em português", "dica prática 3 em português"]\n` +
    `}\n` +
    `As notas em "scores" devem ser números inteiros de 0 a 10. Seja honesto(a), construtivo(a) e específico(a).`;

  try {
    let lastStatus = 502;
    let lastErr = "";
    let usedModel = modelCandidates[0];
    let data = null;

    for (const model of modelCandidates) {
      usedModel = model;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: instruction },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: audioBase64
                  }
                }
              ]
            }
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.3
          }
        })
      });

      if (resp.ok) {
        data = await resp.json();
        break;
      }
      lastStatus = resp.status;
      lastErr = await resp.text();
      if (resp.status !== 404 && resp.status !== 400) break;
    }

    if (!data) {
      return res.status(502).json({
        ok: false,
        error: `Erro na API Gemini (${lastStatus}): ${lastErr.slice(0, 220)}`
      });
    }

    const rawText = (
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || ""
    ).trim();

    const cleanedJson = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const evaluation = JSON.parse(cleanedJson);

    return res.status(200).json({
      ok: true,
      provider: `Gemini Áudio (${usedModel})`,
      audioAnalyzed: true,
      evaluation
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: `Erro ao avaliar fala: ${err.message}`
    });
  }
};
