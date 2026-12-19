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
  if (!auth.startsWith("Bearer ")) return { ok: false, error: "Entre na sua conta para gerar o relatório." };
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

function buildLocalTherapyReport(periodLabel, userName, stats) {
  const moods = Array.isArray(stats.topMoods) ? stats.topMoods : [];
  const skips = Array.isArray(stats.skipJustifications) ? stats.skipJustifications : [];
  const strongHabits = Array.isArray(stats.strongestHabits) ? stats.strongestHabits : [];
  const weakHabits = Array.isArray(stats.mostSkippedHabits) ? stats.mostSkippedHabits : [];
  const topScreens = Array.isArray(stats.topScreens) ? stats.topScreens : [];
  const gamesBreakdown = Array.isArray(stats.gamesBreakdown) ? stats.gamesBreakdown : [];
  const healthCtx = stats.healthSummary || {};

  const mainMood = moods[0] ? `${moods[0].label} (${moods[0].count}x)` : "poucos registros emocionais no período";
  const secondMood = moods[1] ? `${moods[1].label} (${moods[1].count}x)` : "";
  const habitPct = Number(stats.habitCompletionPct) || 0;
  const gamesSummary = gamesBreakdown.length
    ? `Nos jogos cognitivos, concluiu ${stats.gamesWon || 0} vitórias em ${stats.gamesTotal || 0} partidas (destaque: ${gamesBreakdown
        .slice(0, 3)
        .map((g) => `${g.name}: ${g.plays}x`)
        .join(", ")}).`
    : "";
  const healthNote =
    healthCtx.cyclePhase || healthCtx.medAdherencePct != null
      ? ` Em Saúde: ${[
          healthCtx.cyclePhase ? `fase atual estimada ${healthCtx.cyclePhase}` : "",
          healthCtx.topSymptoms && healthCtx.topSymptoms.length ? `sintomas frequentes: ${healthCtx.topSymptoms.slice(0, 3).join(", ")}` : "",
          healthCtx.medAdherencePct != null ? `adesão de medicamentos em ${healthCtx.medAdherencePct}%` : ""
        ]
          .filter(Boolean)
          .join("; ")}.`
      : "";

  return {
    executiveSummary:
      `No período analisado (${periodLabel}), ${userName || "a paciente"} registrou ${stats.journalDays || 0} dia(s) de diário, ` +
      `manteve ${habitPct}% de conclusão nos hábitos monitorados e acumulou cerca de ${stats.totalFocusMinutes || 0} minutos de foco intencional. ` +
      (gamesSummary ? `${gamesSummary} ` : "") +
      (topScreens.length
        ? `As áreas mais presentes na rotina digital foram ${topScreens.slice(0, 3).map((s) => s.label).join(", ")}.`
        : "Este relatório consolida registros subjetivos e comportamentais para apoiar o diálogo terapêutico.") +
      healthNote,
    emotionalPatterns:
      moods.length > 0
        ? `Os estados emocionais predominantes foram ${mainMood}${secondMood ? ` e ${secondMood}` : ""}. ` +
          (healthCtx.topSymptoms && healthCtx.topSymptoms.length
            ? `Também foram anotados sintomas físicos/emocionais ligados à saúde (${healthCtx.topSymptoms.slice(0, 4).join(", ")}), o que ajuda a contextualizar oscilações de energia e humor.`
            : `Vale observar em sessão quais eventos do dia ou níveis de descanso antecederam os dias de maior leveza versus os dias de maior desgaste emocional.`)
        : `Ainda há poucos registros de emoções no Diário neste período. Registrar ao menos 1 emoção por dia ampliará a leitura de oscilações de humor nos próximos meses.`,
    triggersAndBarriers:
      skips.length > 0
        ? `Entre as justificativas registradas ao não cumprir atividades, apareceram motivos como: "${skips.slice(0, 3).map((s) => s.reason).join('"; "')}". ` +
          (weakHabits.length ? `Os hábitos com maior dificuldade de manutenção foram: ${weakHabits.slice(0, 2).map((h) => h.name).join(", ")}.` : "")
        : weakHabits.length > 0
        ? `Os hábitos menos realizados no período foram ${weakHabits.slice(0, 3).map((h) => h.name).join(", ")}. Explorar se isso reflete falta de energia, excesso de metas ou horários desalinhados pode aliviar cobranças.`
        : `Não houve justificativas de falha registradas neste recorte. Anotar brevemente o motivo em dias difíceis ajuda a mapear gatilhos de cansaço ou procrastinação.`,
    strengthsAndGrowth:
      strongHabits.length > 0
        ? `Destaques de constância e autocuidado: ${strongHabits.slice(0, 3).map((h) => `${h.name} (${h.count}x)`).join(", ")}. ` +
          `${stats.workoutsCount || 0} treino(s) físico(s) e ${stats.gamesWon || 0} vitórias em ${stats.gamesTotal || 0} partidas cognitivas demonstram busca ativa por equilíbrio e estímulo mental.`
        : `O próprio ato de acompanhar rotina, pensamentos e metas com regularidade já demonstra forte autoconhecimento e intenção de cuidado.`,
    therapyTopics: [
      `Como foi a relação entre o meu nível de energia/descanso e a emoção mais frequente neste período (${moods[0] ? moods[0].label : "humor geral"})?`,
      skips.length > 0
        ? `O que está por trás dos momentos em que precisei justificar pausas ("${skips[0].reason.slice(0, 70)}") — autocuidado legítimo ou sobrecarga?`
        : `Estou me cobrando demais na quantidade de hábitos diários ou o ritmo atual está sustentável?`,
      strongHabits.length > 0
        ? `Por que consigo manter "${strongHabits[0].name}" com mais facilidade, e como levar essa mesma leveza para outras áreas?`
        : `Qual pequeno hábito âncora traria mais estabilidade emocional para a minha próxima semana?`,
      `Quais sinais de evolução pessoal eu talvez esteja minimizando, apesar de já aparecerem na minha rotina?`
    ]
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

  const periodLabel = String(body.periodLabel || "Últimos 30 dias").trim();
  const userName = String(body.userName || "Paciente").trim();
  const stats = body.stats && typeof body.stats === "object" ? body.stats : {};

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return res.status(200).json({ ok: true, source: "local", report: buildLocalTherapyReport(periodLabel, userName, stats) });
  }

  const envModel = (process.env.GEMINI_MODEL || "").trim();
  const modelCandidates = [
    ...(envModel && envModel !== "gemini-2.5-flash" ? [envModel] : []),
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash"
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  const prompt =
    `Você é um assistente de organização reflexiva que prepara um Relatório Detalhado de Desenvolvimento & Saúde Emocional para ser levado à psicóloga da usuária.\n` +
    `IMPORTANTE: Nunca dê diagnósticos médicos ou psicológicos, nem prescreva tratamentos. Use tom respeitoso, acolhedor, objetivo e clinicamente útil (baseado apenas nos dados autorrelatados).\n` +
    `Inclua observações concretas sobre emoções, evolução de hábitos, pontualidade, detalhamento de jogos cognitivos, e (se presente) saúde/ciclo menstrual/medicamentos.\n` +
    `Período: ${periodLabel} | Nome: ${userName}.\n` +
    `Dados comportamentais e emocionais consolidados (JSON):\n${JSON.stringify(stats).slice(0, 10000)}\n\n` +
    `Responda EXCLUSIVAMENTE com JSON válido em português (pt-BR) neste formato exato:\n` +
    `{\n` +
    `  "executiveSummary": "Parágrafo claro resumindo ritmo emocional, rotina, jogos e comportamento no período (4-5 frases)",\n` +
    `  "emotionalPatterns": "Análise empática das emoções predominantes, oscilações e correlação com rotina/saúde",\n` +
    `  "triggersAndBarriers": "Padrões observados nas justificativas de hábitos não feitos, atrasos e possíveis pontos de sobrecarga",\n` +
    `  "strengthsAndGrowth": "Recursos internos, constância alcançada, autocuidado, desempenho cognitivo e sinais positivos de evolução",\n` +
    `  "therapyTopics": ["4 a 6 perguntas/tópicos práticos e profundos para a usuária levar e discutir com a psicóloga"]\n` +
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
          generationConfig: { temperature: 0.55, responseMimeType: "application/json" }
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
    if (parsed && typeof parsed.executiveSummary === "string" && Array.isArray(parsed.therapyTopics)) {
      return res.status(200).json({ ok: true, source: "ai", report: parsed });
    }
  } catch (err) {
    console.warn("Therapy report AI fallback:", err && err.message);
  }

  return res.status(200).json({ ok: true, source: "local", report: buildLocalTherapyReport(periodLabel, userName, stats) });
};
