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
    return { ok: false, error: "Entre na sua conta para iniciar o quiz." };
  }
  try {
    const resp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: auth
      }
    });
    if (!resp.ok) {
      return { ok: false, error: "Sua sessão expirou. Entre novamente para continuar." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Não foi possível validar sua conta agora. Tente novamente." };
  }
}

const GENERAL_FALLBACK_BANK = [
  {
    question: "Qual técnica de estudo é mais eficaz para fortalecer a memória de longo prazo segundo a ciência cognitiva?",
    options: [
      "Recordação ativa (tentar lembrar sem olhar as anotações)",
      "Reler o mesmo texto várias vezes seguidas marcando tudo",
      "Estudar um único assunto por 5 horas sem pausas",
      "Copiar o texto palavra por palavra sem resumir"
    ],
    correctIndex: 0,
    explanation: "A recordação ativa força o cérebro a recuperar a informação, consolidando conexões neurais muito mais do que a releitura passiva."
  },
  {
    question: "O que significa 'repetição espaçada' na construção de conhecimento?",
    options: [
      "Revisar o conteúdo em intervalos crescentes ao longo dos dias",
      "Repetir uma frase 50 vezes no mesmo minuto",
      "Estudar somente na véspera de uma prova",
      "Alternar de assunto a cada 30 segundos sem concluir"
    ],
    correctIndex: 0,
    explanation: "Revisar justamente quando o cérebro está começando a esquecer (1 dia, 3 dias, 7 dias...) combate a curva do esquecimento."
  },
  {
    question: "Na Técnica Feynman de aprendizagem, como você descobre lacunas no que estudou?",
    options: [
      "Tentando explicar o conceito com palavras simples como se ensinasse alguém",
      "Decorando termos técnicos difíceis sem entender o contexto",
      "Lendo apenas o índice do livro",
      "Assistindo a vídeos em velocidade 2x sem anotar nada"
    ],
    correctIndex: 0,
    explanation: "Ao explicar de forma simples, fica evidente exatamente onde o entendimento ainda está superficial."
  },
  {
    question: "Qual hábito tem maior impacto direto na consolidação da memória após um dia de estudos?",
    options: [
      "Sono de qualidade, pois o cérebro organiza e fixa memórias durante o descanso",
      "Consumir cafeína logo antes de dormir",
      "Trocar de tela constantemente enquanto revisa",
      "Evitar qualquer pausa durante a tarde"
    ],
    correctIndex: 0,
    explanation: "Durante o sono profundo e o sono REM, o hipocampo transfere aprendizados recentes para o armazenamento de longo prazo."
  },
  {
    question: "Por que intercalar blocos de foco com pequenas pausas melhora o desempenho mental?",
    options: [
      "Reduz a fadiga atencional e permite que o modo difuso do cérebro faça conexões",
      "Faz o cérebro apagar tudo o que acabou de estudar",
      "Serve apenas para gastar tempo do cronômetro",
      "Impede o cérebro de entrar em foco novamente"
    ],
    correctIndex: 0,
    explanation: "Pausas curtas restauram a atenção executiva e ajudam o cérebro a integrar ideias no modo difuso."
  },
  {
    question: "Na formação de hábitos, qual estratégia torna mais fácil manter a constância em dias difíceis?",
    options: [
      "Reduzir o atrito inicial e ter uma versão mínima (ex.: 5 minutos) do hábito",
      "Esperar sentir motivação extrema para começar",
      "Abandonar a rotina inteira após falhar um único dia",
      "Criar 15 hábitos novos todos na mesma segunda-feira"
    ],
    correctIndex: 0,
    explanation: "Pequenas ações consistentes vencem metas rígidas: começar fácil mantém o elo do hábito vivo."
  }
];

function shuffleArray(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomizeQuestionOptions(q) {
  if (!q || !Array.isArray(q.options) || q.options.length < 2) return null;
  const opts = q.options.slice(0, 4).map((o) => String(o || "").trim()).filter(Boolean);
  if (opts.length < 2) return null;
  const ci = Math.max(0, Math.min(opts.length - 1, Number(q.correctIndex) || 0));
  const correctText = opts[ci];
  const indexed = opts.map((text, idx) => ({ text, isCorrect: idx === ci }));
  const shuffled = shuffleArray(indexed);
  const newCorrectIndex = shuffled.findIndex((x) => x.isCorrect);
  return {
    question: String(q.question || "").trim(),
    options: shuffled.map((x) => x.text),
    correctIndex: newCorrectIndex >= 0 ? newCorrectIndex : 0,
    explanation: String(q.explanation || `Resposta correta: ${correctText}`).trim()
  };
}

function buildLocalNotebookQuiz(notebookTitle, content, count = 5) {
  const clean = String(content || "")
    .replace(/[#*_`>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const stopWords = new Set([
    "para", "como", "mais", "sobre", "entre", "quando", "onde", "porque", "pelos", "pelas",
    "muito", "muita", "tambem", "também", "pode", "podem", "essa", "esse", "isso", "isto",
    "aqui", "ainda", "sempre", "nunca", "cada", "todo", "toda", "todos", "todas", "forma",
    "parte", "assim", "entao", "então", "depois", "antes", "mesmo", "mesma", "sendo", "foram",
    "estao", "estão", "fazer", "feito", "possui", "atraves", "através", "durante", "enquanto",
    "outro", "outra", "outros", "outras", "nossa", "nosso", "seus", "suas", "pelo", "pela"
  ]);

  const sentences = clean
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 35 && s.length <= 260);

  // Extract notable keywords from the entire text for plausible distractors
  const allWords = (clean.match(/[A-Za-zÀ-ÖØ-öø-ÿ]{5,}/g) || [])
    .map((w) => w.trim())
    .filter((w) => !stopWords.has(w.toLowerCase()));
  const uniqueWords = Array.from(new Map(allWords.map((w) => [w.toLowerCase(), w])).values());

  const generated = [];
  const usedWords = new Set();

  for (const sent of shuffleArray(sentences)) {
    if (generated.length >= count) break;
    const words = (sent.match(/[A-Za-zÀ-ÖØ-öø-ÿ]{5,}/g) || []).filter(
      (w) => !stopWords.has(w.toLowerCase()) && !usedWords.has(w.toLowerCase())
    );
    if (!words.length) continue;
    // Prefer a longer, informative word
    const targetWord = words.sort((a, b) => b.length - a.length)[0];
    const distractors = shuffleArray(
      uniqueWords.filter((w) => w.toLowerCase() !== targetWord.toLowerCase())
    ).slice(0, 3);
    if (distractors.length < 3) continue;

    usedWords.add(targetWord.toLowerCase());
    const escapedTarget = targetWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const masked = sent.replace(new RegExp(`\\b${escapedTarget}\\b`), "_______");
    if (masked === sent) continue;

    generated.push(
      randomizeQuestionOptions({
        question: `No seu caderno "${notebookTitle}", qual termo completa corretamente esta anotação?\n"${masked}"`,
        options: [targetWord, ...distractors],
        correctIndex: 0,
        explanation: `Trecho original do caderno: "${sent}"`
      })
    );
  }

  // Fill remaining slots from general cognitive bank if notebook had too little text
  const generalPool = shuffleArray(GENERAL_FALLBACK_BANK);
  for (const gq of generalPool) {
    if (generated.length >= count) break;
    generated.push(randomizeQuestionOptions(gq));
  }

  return generated.filter(Boolean).slice(0, count);
}

function parseQuestionsJson(rawText) {
  if (!rawText) return null;
  let cleaned = String(rawText).trim();
  // Strip markdown code fences if present
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

  const tryParse = (str) => {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && Array.isArray(parsed.questions)) return parsed.questions;
      return null;
    } catch {
      return null;
    }
  };

  let arr = tryParse(cleaned);
  if (!arr) {
    const startIdx = cleaned.indexOf("[");
    const endIdx = cleaned.lastIndexOf("]");
    if (startIdx >= 0 && endIdx > startIdx) {
      arr = tryParse(cleaned.slice(startIdx, endIdx + 1));
    }
  }
  if (!arr) {
    const objStart = cleaned.indexOf("{");
    const objEnd = cleaned.lastIndexOf("}");
    if (objStart >= 0 && objEnd > objStart) {
      arr = tryParse(cleaned.slice(objStart, objEnd + 1));
    }
  }
  if (!Array.isArray(arr)) return null;

  const normalized = arr
    .map((item) => {
      if (!item || typeof item.question !== "string" || !Array.isArray(item.options)) return null;
      if (item.options.length < 4) return null;
      const ci = Number(item.correctIndex);
      if (!Number.isInteger(ci) || ci < 0 || ci > 3) return null;
      return randomizeQuestionOptions({
        question: item.question,
        options: item.options.slice(0, 4),
        correctIndex: ci,
        explanation: item.explanation || ""
      });
    })
    .filter((q) => q && q.question.length >= 10 && q.options.length === 4);

  return normalized.length >= 3 ? normalized : null;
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

  const notebookTitle = String(body.notebookTitle || "Caderno de Estudos").trim().slice(0, 140);
  const category = String(body.category || "Geral").trim().slice(0, 80);
  const content = String(body.content || "").trim().slice(0, 12000);
  const count = Math.max(3, Math.min(6, Number(body.count) || 5));

  // If no content at all, return general cognitive quiz
  if (content.length < 40) {
    const generalQs = shuffleArray(GENERAL_FALLBACK_BANK)
      .slice(0, count)
      .map(randomizeQuestionOptions)
      .filter(Boolean);
    return res.status(200).json({
      ok: true,
      source: "general",
      notebookTitle: notebookTitle || "Aprendizagem & Memória",
      questions: generalQs
    });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return res.status(200).json({
      ok: true,
      source: "local",
      notebookTitle,
      questions: buildLocalNotebookQuiz(notebookTitle, content, count)
    });
  }

  const envModel = (process.env.GEMINI_MODEL || "").trim();
  const modelCandidates = [
    ...(envModel && envModel !== "gemini-2.5-flash" ? [envModel] : []),
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
    "gemini-1.5-flash"
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  const seed = Math.floor(Math.random() * 100000);
  const prompt =
    `Você é um avaliador de aprendizagem do app Re-Brain elaborando um Quiz Relâmpago de 3 minutos.\n` +
    `Caderno: "${notebookTitle}" (Área: ${category}). Semente de variação: #${seed}.\n` +
    `Conteúdo real escrito/gravado pela usuária no caderno:\n"""\n${content}\n"""\n\n` +
    `Crie exatamente ${count} perguntas desafiadoras de múltipla escolha em português (pt-BR) para testar se ela realmente lembra e compreendeu o conteúdo do caderno.\n` +
    `REGRAS IMPORTANTES:\n` +
    `1. Baseie-se estritamente nas ideias, fatos, conceitos e exemplos presentes no caderno acima (não invente conteúdo fora do texto).\n` +
    `2. Cada pergunta deve ter exatamente 4 alternativas plausíveis (sem alternativas óbvias ou ridículas) e apenas 1 correta.\n` +
    `3. Varie o tipo de pergunta (compreensão, relação entre conceitos, aplicação prática, detalhe importante).\n` +
    `4. Perguntas curtas e diretas (para caber no desafio cronometrado de 3 minutos).\n` +
    `5. Inclua uma explicação curta (1 frase) para cada resposta correta.\n` +
    `6. Responda EXCLUSIVAMENTE com um JSON válido neste formato (sem texto fora do JSON):\n` +
    `{"questions":[{"question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"..."}]}`;

  try {
    let data = null;
    for (const model of modelCandidates) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: "application/json"
          }
        })
      });
      if (resp.ok) {
        data = await resp.json();
        break;
      }
      if (resp.status !== 404 && resp.status !== 400) break;
    }

    const rawText = (
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("\n") || ""
    ).trim();
    const parsed = parseQuestionsJson(rawText);

    if (parsed && parsed.length >= 3) {
      return res.status(200).json({
        ok: true,
        source: "ai",
        notebookTitle,
        questions: parsed.slice(0, count)
      });
    }
  } catch (err) {
    console.warn("Notebook quiz AI fallback:", err && err.message);
  }

  return res.status(200).json({
    ok: true,
    source: "local",
    notebookTitle,
    questions: buildLocalNotebookQuiz(notebookTitle, content, count)
  });
};
