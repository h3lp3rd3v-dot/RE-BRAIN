async function verifySupabaseUser(req) {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const supabaseAnonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  if (!supabaseUrl || !supabaseAnonKey) return { ok: true };
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return { ok: false, error: "Entre na sua conta para usar o Coach IA." };
  try {
    const resp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: supabaseAnonKey, Authorization: auth }
    });
    if (!resp.ok) return { ok: false, error: "Sessão expirada." };
    return { ok: true };
  } catch {
    return { ok: false, error: "Falha ao validar sessão." };
  }
}

function parseJsonSafe(rawText) {
  if (!rawText) return null;
  let cleaned = String(rawText).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const s = cleaned.indexOf("{");
    const e = cleaned.lastIndexOf("}");
    if (s >= 0 && e > s) {
      try {
        return JSON.parse(cleaned.slice(s, e + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function buildLocalCoachAnalysis(summary) {
  const topScreens = Array.isArray(summary.topScreens) ? summary.topScreens : [];
  const unusedScreens = Array.isArray(summary.unusedScreens) ? summary.unusedScreens : [];
  const topName = topScreens[0] ? topScreens[0].label : "Visão Geral";
  const secondName = topScreens[1] ? topScreens[1].label : "Hábitos";
  const habitPct = Number(summary.habitRate7d) || 0;
  const journals = Number(summary.journalCount) || 0;
  const notebooks = Number(summary.notebooksCount) || 0;
  const games = Number(summary.gamesCount) || 0;

  let headline = `Perfil Explorador · Foco principal em ${topName}`;
  if (habitPct >= 65 && journals >= 3) {
    headline = `Perfil Consistente & Reflexivo · Alta sintonia com ${topName}`;
  } else if (games >= 5) {
    headline = `Perfil Analítico & Lúdico · Forte engajamento em ${topName} e Jogos`;
  } else if (notebooks >= 3) {
    headline = `Perfil Curioso & Polímata · Construindo base rica em ${topName}`;
  }

  const strengths = [
    `Suas telas mais vivas no momento são ${topName}${secondName && secondName !== topName ? ` e ${secondName}` : ""}, mostrando onde sua rotina já ganhou tração natural.`,
    habitPct >= 50
      ? `Sua constância recente de hábitos está em ${habitPct}% — um ótimo alicerce para empilhar novos micro-hábitos sem sobrecarga.`
      : `Você já iniciou o acompanhamento de hábitos (${habitPct}% na semana) e tem espaço confortável para escolher 2 hábitos âncora por dia.`,
    notebooks > 0 || journals > 0
      ? `Você já acumulou ${notebooks} caderno(s) e ${journals} registro(s) no Diário — material excelente para gerar quizzes e relatórios evolutivos.`
      : `Registrar pequenas notas no Diário ou Cadernos por 2 minutos ao dia vai enriquecer rapidamente seu mapa de conhecimento.`
  ];

  const tipByView = {
    cadernos: "Centralize resumos curtos e gravações de voz para depois destravar Quizzes Relâmpago de 3 min nas missões.",
    diario: "Anotar emoções por 1 minuto no fim do dia alimenta o Mapa Emocional e o Relatório para Psicóloga.",
    jogos: "5 minutos em Palavra, Conexões ou Sudoku aquecem a atenção antes de blocos de estudo ou trabalho.",
    leitura: "Registrar páginas/posição diárias marca automaticamente seu hábito de leitura e soma XP rápido.",
    idiomas: "Mesmo sessões curtas de 10 min ou 5 flashcards mantêm o idioma vivo no cérebro.",
    digitacao: "Treinar 2 minutos com textos novos ou quotes melhora agilidade e foco sem esforço.",
    biblia: "Usar a busca automática de versículos + nota por voz torna o devocional muito fluido.",
    exercicios: "Registrar treinos curtos ajuda o relatório emocional a mostrar como o corpo impacta seu humor.",
    skincare: "O check rápido Manhã/Noite gera constância fácil e ainda controla produtos a repor.",
    hobbies: "Guardar fotos e áudios de hobbies (canto, tarot, projetos) equilibra a mente além da produtividade.",
    agenda: "Planejar a prioridade nº 1 à noite coloca automaticamente sua tarefa principal no topo de amanhã."
  };

  const underusedSuggestions = unusedScreens.slice(0, 3).map((u) => ({
    viewId: u.id,
    label: u.label,
    why: tipByView[u.id] || `Experimentar ${u.label} por 5 minutos esta semana pode complementar sua rotina atual.`
  }));

  const menuRecommendations = unusedScreens.slice(0, 4).map((u) => ({
    viewId: u.id,
    label: u.label,
    action: "hide",
    reason: `Quase sem visitas recentes (${u.visits || 0}x) — você pode ocultar do menu lateral para deixar o app mais limpo e reativar quando quiser.`
  }));

  const nextStep =
    unusedScreens.length > 0
      ? `Hoje, teste "${unusedScreens[0].label}" por apenas 3 minutos — ou oculte no gerenciador de menu abaixo as telas que não fazem sentido para a sua fase atual.`
      : `Aproveite seu ritmo em ${topName} e gere um Relatório Emocional mensal para visualizar seus padrões de evolução!`;

  return {
    headline,
    strengths,
    underusedSuggestions,
    menuRecommendations,
    nextStep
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

  let body = {};
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  } catch {
    body = {};
  }
  const summary = body.summary && typeof body.summary === "object" ? body.summary : {};

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return res.status(200).json({ ok: true, source: "local", analysis: buildLocalCoachAnalysis(summary) });
  }

  const envModel = (process.env.GEMINI_MODEL || "").trim();
  const modelCandidates = [
    ...(envModel && envModel !== "gemini-2.5-flash" ? [envModel] : []),
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash"
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  const prompt =
    `Você é o Coach Comportamental gentil e perspicaz do aplicativo Re-Brain.\n` +
    `Analise os dados reais de uso abaixo e ajude a pessoa a entender seus padrões, aproveitar melhor o app e simplificar seu menu lateral.\n` +
    `Dados do usuário (JSON):\n${JSON.stringify(summary).slice(0, 6000)}\n\n` +
    `Responda EXCLUSIVAMENTE com JSON válido em português (pt-BR) neste formato exato:\n` +
    `{\n` +
    `  "headline": "Frase curta (máx 12 palavras) definindo o momento/perfil de uso",\n` +
    `  "strengths": ["3 observações específicas e encorajadoras baseadas nos dados reais"],\n` +
    `  "underusedSuggestions": [{"viewId": "id_da_tela", "label": "Nome da Tela", "why": "Como essa tela ajudaria especificamente esta pessoa"}],\n` +
    `  "menuRecommendations": [{"viewId": "id_da_tela", "label": "Nome da Tela", "action": "hide", "reason": "Por que ocultar ou manter no menu lateral"}],\n` +
    `  "nextStep": "1 micro-ação prática e leve para fazer hoje"\n` +
    `}`;

  try {
    let data = null;
    for (const model of modelCandidates) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.6, responseMimeType: "application/json" }
        })
      });
      if (resp.ok) {
        data = await resp.json();
        break;
      }
      if (resp.status !== 404 && resp.status !== 400) break;
    }

    const rawText = (data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("\n") || "").trim();
    const parsed = parseJsonSafe(rawText);
    if (parsed && typeof parsed.headline === "string" && Array.isArray(parsed.strengths)) {
      return res.status(200).json({ ok: true, source: "ai", analysis: parsed });
    }
  } catch (err) {
    console.warn("Behavior coach AI fallback:", err && err.message);
  }

  return res.status(200).json({ ok: true, source: "local", analysis: buildLocalCoachAnalysis(summary) });
};
