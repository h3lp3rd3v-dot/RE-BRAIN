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
    return { ok: false, error: "Faça login para usar a IA nos cadernos." };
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

function smartLocalEnhance(transcript, topic, category, mode) {
  let cleaned = transcript.replace(/\s+/g, " ").trim();
  cleaned = cleaned.replace(/\b(éé+|hã+|tipo assim|né\?|então assim)\b/gi, "");
  cleaned = cleaned.replace(/\s+([,.;!?])/g, "$1").replace(/\s{2,}/g, " ").trim();
  if (cleaned && cleaned[0] === cleaned[0].toLowerCase()) {
    cleaned = cleaned[0].toUpperCase() + cleaned.slice(1);
  }
  if (cleaned && !/[.!?]$/.test(cleaned)) cleaned += ".";

  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 12);
  const bullets = sentences.length ? sentences.slice(0, 5) : [cleaned];

  const summaryMd =
    mode === "idioma"
      ? `### Prática de Idioma — ${topic}\n\n**Transcrição revisada:**\n${cleaned}\n\n**Pontos praticados:**\n${bullets
          .map((b) => `- ${b}`)
          .join("\n")}\n\n**Sugestão de revisão:**\n- Releia em voz alta prestando atenção à pronúncia e ritmo.\n- Destaque 3 palavras novas desta prática para revisar nos seus flashcards.`
      : `### Síntese — ${topic} (${category})\n\n**Explicação revisada (sua voz):**\n${cleaned}\n\n**Pontos-chave capturados:**\n${bullets
          .map((b) => `- ${b}`)
          .join("\n")}\n\n**Para aprofundar na próxima sessão:**\n- Qual a conexão histórica ou conceitual mais forte dentro de *${topic}*?\n- Que exemplo concreto ou fonte primária reforça o que você explicou?`;

  return {
    ok: true,
    provider: "Organizador Local",
    cleanedTranscript: cleaned,
    structuredNotebook: summaryMd
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Método não permitido." });
  }

  const authCheck = await verifySupabaseUser(req);
  if (!authCheck.ok) {
    return res.status(401).json({ ok: false, error: authCheck.error });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const transcript = (body.transcript || "").trim();
  const topic = (body.topic || "Estudo livre").trim();
  const category = (body.category || "Geral").trim();
  const mode = (body.mode || "tema").trim();

  if (!transcript) {
    return res.status(400).json({ ok: false, error: "Envie uma transcrição ou anotação para aprimorar." });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return res.status(200).json(smartLocalEnhance(transcript, topic, category, mode));
  }

  const envModel = (process.env.GEMINI_MODEL || "").trim();
  const modelCandidates = [
    ...(envModel && envModel !== "gemini-2.5-flash" ? [envModel] : []),
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash"
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  const prompt =
    mode === "idioma"
      ? `Você é um tutor gentil e objetivo de idiomas dentro de um caderno pessoal chamado rebrain.\n` +
        `Tema da prática: ${topic} (${category}).\n` +
        `Transcrição bruta da fala do estudante:\n"""\n${transcript}\n"""\n\n` +
        `Responda em Markdown limpo e conciso (sem exageros), com exatamente estas seções:\n` +
        `### Transcrição Polida\n(corrija pontuação e fluidez preservando o idioma falado)\n\n` +
        `### Sugestões de Naturalidade & Gramática\n(3 a 5 ajustes gentis e práticos)\n\n` +
        `### Vocabulário & Expressões Úteis\n(lista de termos interessantes ligados ao que foi falado)`
      : `Você é um assistente editorial de estudos cognitivos no caderno pessoal rebrain.\n` +
        `Assunto estudado: ${topic} | Área: ${category}.\n` +
        `Transcrição bruta de voz do que o estudante explicou após estudar:\n"""\n${transcript}\n"""\n\n` +
        `Melhore a clareza preservando fielmente o raciocínio do estudante (não invente que ele disse algo que não disse). ` +
        `Responda em português (pt-BR) em Markdown limpo, calmo e bem organizado com estas seções:\n` +
        `### Transcrição Revisada\n(texto corrido com pontuação, parágrafos e fluidez natural)\n\n` +
        `### Pontos-Chave Aprendidos\n(3 a 6 tópicos objetivos)\n\n` +
        `### Conceitos & Conexões\n(termos centrais mencionados e conexões relevantes com a área)\n\n` +
        `### Perguntas para Aprofundar\n(2 a 3 perguntas instigantes para uma próxima sessão)`;

  try {
    let lastStatus = 502;
    let usedModel = modelCandidates[0];
    let data = null;

    for (const model of modelCandidates) {
      usedModel = model;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      });
      if (resp.ok) {
        data = await resp.json();
        break;
      }
      lastStatus = resp.status;
      if (resp.status !== 404 && resp.status !== 400) break;
    }

    if (!data) {
      const fb = smartLocalEnhance(transcript, topic, category, mode);
      fb.warning = `Gemini indisponível (${lastStatus}). Aplicado organizador local.`;
      return res.status(200).json(fb);
    }

    const text = (
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("\n") || ""
    ).trim();

    return res.status(200).json({
      ok: true,
      provider: `Gemini (${usedModel})`,
      cleanedTranscript: transcript,
      structuredNotebook: text || smartLocalEnhance(transcript, topic, category, mode).structuredNotebook
    });
  } catch (err) {
    const fb = smartLocalEnhance(transcript, topic, category, mode);
    fb.warning = `Falha ao chamar Gemini (${err.message}). Aplicado organizador local.`;
    return res.status(200).json(fb);
  }
};
