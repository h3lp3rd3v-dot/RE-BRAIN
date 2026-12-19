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
  const prevHabitPct = Number(summary.habitRatePrev7d) || 0;
  const habitDelta = habitPct - prevHabitPct;
  const onTimePct = summary.punctuality && summary.punctuality.onTimePct != null ? summary.punctuality.onTimePct : 100;
  const retroCount = summary.punctuality ? Number(summary.punctuality.retroactiveChecks) || 0 : 0;
  const overdueTasks = summary.punctuality ? Number(summary.punctuality.overdueTasks) || 0 : 0;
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

  const habitTrendText =
    prevHabitPct > 0
      ? `Construção de hábitos em ${habitPct}% nos últimos 7 dias (${habitDelta >= 0 ? `+${habitDelta}%` : `${habitDelta}%`} vs. semana anterior).`
      : `Constância atual de hábitos em ${habitPct}% nos últimos 7 dias — ótimo momento para consolidar 2 a 3 hábitos âncora antes de ampliar.`;

  const punctualityText =
    retroCount > 0 || overdueTasks > 0
      ? `Pontualidade: ${onTimePct}% das marcações foram feitas no próprio dia (${retroCount} ajuste(s) retroativo(s) e ${overdueTasks} tarefa(s) pendente(s) de dias anteriores). Vale ativar um check rápido noturno de 1 minuto.`
      : `Excelente pontualidade: você tem registrado suas atividades no próprio dia sem acumular pendências retroativas.`;

  const strengths = [
    `Suas telas mais vivas no momento são ${topName}${secondName && secondName !== topName ? ` e ${secondName}` : ""}, mostrando onde sua rotina já criou hábito natural.`,
    habitTrendText,
    punctualityText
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
    saude: "Acompanhe seu ciclo menstrual e medicamentos em um só lugar — cruzando dados direto com suas emoções.",
    hobbies: "Guardar fotos e áudios de hobbies (canto, tarot, projetos) equilibra a mente além da produtividade.",
    agenda: "Planejar a prioridade nº 1 à noite coloca automaticamente sua tarefa principal no topo de amanhã."
  };

  const underusedSuggestions = unusedScreens.slice(0, 4).map((u) => ({
    viewId: u.id,
    label: u.label,
    why: tipByView[u.id] || `Experimentar ${u.label} por 5 minutos esta semana pode complementar sua rotina atual.`
  }));

  const menuRecommendations = unusedScreens.slice(0, 5).map((u) => ({
    viewId: u.id,
    label: u.label,
    action: "hide",
    reason: `Sem uso recente (${u.visits || 0}x) — você pode ocultar do menu lateral para reduzir ruído visual e reativar quando quiser.`
  }));

  const nextStep =
    overdueTasks > 0
      ? `Você tem ${overdueTasks} tarefa(s) em atraso na Agenda — reserve 3 minutos hoje para replanejar ou concluir a mais importante.`
      : unusedScreens.length > 0
      ? `Escolha 1 tela pouco usada (como "${unusedScreens[0].label}") para testar por 3 minutos hoje — e oculte no gerenciador abaixo o que não faz sentido para a sua fase atual.`
      : `Continue seu ótimo ritmo em ${topName} e revise seu Relatório Mensal para acompanhar a evolução dos hábitos!`;

  return {
    headline,
    habitEvolutionSummary: `${habitTrendText} ${punctualityText}`,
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
    `Você é o Coach Comportamental gentil, analítico e prático do aplicativo Re-Brain.\n` +
    `Analise os dados reais de uso abaixo prestando atenção especial a:\n` +
    `1) Evolução da construção dos hábitos (semana atual vs. anterior, hábitos fortes vs. esquecidos/pulados).\n` +
    `2) Pontualidade (se está registrando no próprio dia/prazo ou esquecendo e completando retroativamente no outro dia / tarefas atrasadas).\n` +
    `3) Telas que NÃO estão sendo usadas (explique o valor real de cada uma ou sugira ocultar do menu lateral).\n` +
    `Dados do usuário (JSON):\n${JSON.stringify(summary).slice(0, 7000)}\n\n` +
    `Responda EXCLUSIVAMENTE com JSON válido em português (pt-BR) neste formato exato:\n` +
    `{\n` +
    `  "headline": "Frase curta (máx 12 palavras) definindo o momento/perfil de uso",\n` +
    `  "habitEvolutionSummary": "2-3 frases objetivas analisando a evolução dos hábitos e pontualidade (no prazo vs. retroativo/atrasos)",\n` +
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
