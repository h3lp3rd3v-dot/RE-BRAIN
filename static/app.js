/**
 * REBRAIN — Lógica principal da aplicação
 * Integra: Visão Geral, Temas & Oratória (Em Pauta + Unprompted + Seus Temas),
 * Cadernos (notas, links, gravação de voz com faster-whisper + melhoria com LLM),
 * Idiomas (Duolingo, Fluency, Open English) & Digitação (nativo + VocaType),
 * Jogos Cognitivos (Hub 10 jogos, Murdoku embutido, Sudoku, Stroop, Memória Visual),
 * Persistência local (JSON + Markdown) e sincronização com pasta do Google Drive.
 */

(function () {
  "use strict";

  const LOCAL_STORAGE_KEY = "rebrain_state_v2";
  const VOCATYPE_URL = "https://vocatype.app/en/learn/?id=item-en-1-4&kbd=en-qwerty";

  const THEME_PALETTES = [
    { id: "rosa", name: "Rosa", swatch: "#EC4899" },
    { id: "verde", name: "Verde", swatch: "#16A34A" },
    { id: "azul", name: "Azul", swatch: "#2563EB" },
    { id: "amarelo", name: "Amarelo", swatch: "#D97706" },
    { id: "laranja", name: "Laranja", swatch: "#EA580C" },
    { id: "vermelho", name: "Vermelho", swatch: "#DC2626" },
    { id: "rainbow", name: "Rainbow", swatch: "conic-gradient(#EC4899, #F97316, #EAB308, #22C55E, #3B82F6, #A855F7, #EC4899)" },
    { id: "vampiresco", name: "🧛 Vampiresco", swatch: "linear-gradient(135deg, #16080b 35%, #991b1b 70%, #dc2626 100%)", preferDark: true },
    { id: "floresta", name: "🌿 Floresta Encantada", swatch: "linear-gradient(135deg, #065f46 20%, #10b981 65%, #f59e0b 100%)" },
    { id: "princesas", name: "👑 Princesas", swatch: "linear-gradient(135deg, #db2777 15%, #c084fc 60%, #fde68a 100%)" },
    { id: "fofinho", name: "☁️ Fofinho", swatch: "linear-gradient(135deg, #f9a8d4 15%, #fef08a 52%, #93c5fd 90%)" },
    { id: "bruxa", name: "🔮 Bruxa", swatch: "linear-gradient(135deg, #1b0e2d 20%, #7c3aed 58%, #10b981 95%)", preferDark: true },
    { id: "glass", name: "🧊 Liquid Glass", swatch: "linear-gradient(135deg, #090b0f 15%, #64748b 55%, #f1f5f9 95%)", preferDark: true }
  ];

  const ALL_CATEGORIES = [];
  window.REBRAIN_TOPIC_GROUPS.forEach((g) => {
    g.categories.forEach((c) => ALL_CATEGORIES.push({ ...c, groupId: g.id, groupLabel: g.label }));
  });

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function tomorrowKey() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function formatMinutesExact(minsFloat, alwaysShowSeconds = false) {
    const totalSec = Math.max(0, Math.round((Number(minsFloat) || 0) * 60));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
      return alwaysShowSeconds || s > 0
        ? `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`
        : `${h}h ${String(m).padStart(2, "0")}m`;
    }
    if (alwaysShowSeconds) {
      return `${m}m ${String(s).padStart(2, "0")}s`;
    }
    if (m > 0 && s > 0) return `${m}m ${String(s).padStart(2, "0")}s`;
    if (m > 0) return `${m} min`;
    if (s > 0) return `${s}s`;
    return "0m 00s";
  }

  function getLast7DaysMinutes(byDateMap) {
    const days = lastNDaysKeys(7);
    const map = byDateMap && typeof byDateMap === "object" ? byDateMap : {};
    return days.map((d) => ({
      ...d,
      letter: d.shortDay.charAt(0).toUpperCase(),
      minutes: +(Number(map[d.key]) || 0).toFixed(4)
    }));
  }

  function addMinutesToDateMap(byDateMap, mins, dateKey = todayKey()) {
    const val = +(Number(mins) || 0).toFixed(4);
    if (!byDateMap || typeof byDateMap !== "object" || !dateKey || val === 0) return;
    byDateMap[dateKey] = Math.max(0, +(Number(byDateMap[dateKey] || 0) + val).toFixed(4));
  }

  function syncWeeklyArrayFromDateMap(targetArr, byDateMap) {
    const series = getLast7DaysMinutes(byDateMap);
    if (Array.isArray(targetArr)) {
      for (let i = 0; i < 7; i++) targetArr[i] = series[i].minutes;
    }
    return series;
  }

  function renderSevenDayBarsHtml(series, { minMax = 30, showValues = false } = {}) {
    const maxM = Math.max(minMax, ...series.map((d) => d.minutes));
    return series
      .map((d) => {
        const m = d.minutes;
        const h = m > 0 ? Math.max(12, Math.round((m / maxM) * 100)) : 6;
        const valLbl = showValues
          ? `<span class="font-mono text-[10px] leading-tight text-center text-light-on-surface-variant dark:text-dark-on-surface-variant min-h-[14px]">${m > 0 ? escapeHtml(formatMinutesExact(m)) : ""}</span>`
          : "";
        return `<div class="flex flex-col items-center justify-end gap-1 h-full" title="${escapeHtml(d.shortDay)} ${escapeHtml(d.dayNum)}: ${escapeHtml(formatMinutesExact(m, true))}">
          ${valLbl}
          <div class="flex-1 w-full flex items-end justify-center min-h-0">
            <div class="w-full max-w-[28px] rounded-t-sm transition-all ${
              m === 0
                ? "bg-light-outline-variant dark:bg-dark-outline-variant"
                : d.isToday
                ? "bg-vibrant-rose dark:bg-soft-neon-pink"
                : "bg-rose-soft dark:bg-dark-primary-container"
            }" style="height:${h}%"></div>
          </div>
          <span class="font-label text-[11px] leading-none ${d.isToday ? "font-semibold text-light-primary dark:text-soft-neon-pink" : "text-light-on-surface-variant dark:text-dark-on-surface-variant"}">${escapeHtml(d.shortDay)}</span>
        </div>`;
      })
      .join("");
  }

  function formatDateBR(iso) {
    try {
      return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
    } catch {
      return "";
    }
  }

  function uid() {
    return "id_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderSimpleMarkdown(md) {
    if (!md) return "<p class='opacity-70'>Sem conteúdo ainda.</p>";
    const lines = md.replace(/\r\n/g, "\n").split("\n");
    let html = "";
    let inList = false;

    const inlineFmt = (s) =>
      escapeHtml(s)
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/`(.+?)`/g, "<code class='px-1 py-0.5 rounded bg-light-surface dark:bg-dark-surface text-xs'>$1</code>");

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        if (inList) {
          html += "</ul>";
          inList = false;
        }
        continue;
      }
      if (line.startsWith("### ")) {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<h3>${inlineFmt(line.slice(4))}</h3>`;
      } else if (line.startsWith("## ")) {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<h2 class="text-base font-semibold mt-3 mb-1">${inlineFmt(line.slice(3))}</h2>`;
      } else if (line.startsWith("# ")) {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<h1 class="text-lg font-bold mt-3 mb-1">${inlineFmt(line.slice(2))}</h1>`;
      } else if (line.startsWith("- ") || line.startsWith("* ")) {
        if (!inList) {
          html += "<ul>";
          inList = true;
        }
        html += `<li>${inlineFmt(line.slice(2))}</li>`;
      } else {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<p>${inlineFmt(line)}</p>`;
      }
    }
    if (inList) html += "</ul>";
    return html;
  }

  // Soft Web Audio chime (respects mute setting)
  function playSoftChime(kind) {
    if (state.studio.muteSounds) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      const now = ctx.currentTime;
      if (kind === "spin") {
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.12);
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.18);
      } else {
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.25);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.48);
      }
    } catch {
      // AudioContext blocked before interaction
    }
  }

  function createDefaultState() {
    return {
      darkMode: false,
      themeColor: "rosa",
      userName: "",
      xp: 0,
      streakDays: 0,
      sessionsCompleted: 0,
      dailyGoalMinutes: 20,
      weeklyStudyGoalMinutes: 210,
      todayMinutes: 0,
      studyMinutesByDate: {},
      weeklyMinutes: [0, 0, 0, 0, 0, 0, 0],
      weeklyCognitivePct: [0, 0, 0, 0, 0, 0, 0],
      routine: [
        { id: "r1", text: "Girar 1 tema e pesquisar com foco (10 min)", badge: "Oratória", done: false },
        { id: "r2", text: "Explicar em voz alta e salvar no caderno", badge: "Voz", done: false },
        { id: "r3", text: "Prática diária de idiomas (Inglês / Francês)", badge: "Idiomas", done: false },
        { id: "r4", text: "Revisar flashcards no MemHack ou AnkiWeb", badge: "Flashcards", done: false },
        { id: "r5", text: "Leitura de livro com foco (15+ min)", badge: "Leitura", done: false },
        { id: "r6", text: "10 min de digitação consciente (VocaType)", badge: "Digitação", done: false },
        { id: "r7", text: "1 desafio cognitivo no Hub de Jogos", badge: "Jogos", done: false }
      ],
      studio: {
        mode: "pesquisa", // pesquisa | improviso | custom
        selectedGroup: "all",
        selectedCategories: [], // empty = Tudo
        customTopics: [],
        customCompact: false,
        researchMinutes: 10,
        speakMinutes: 1,
        muteSounds: false,
        currentTopic: null,
        savedPautas: []
      },
      notebooks: [],
      languages: {
        activeLanguageId: "en",
        profiles: [
          {
            id: "en",
            name: "Inglês",
            whisperCode: "en",
            level: "B1",
            skills: {
              "Vocabulário": 0,
              "Compreensão Auditiva": 0,
              "Conversação": 0,
              "Leitura": 0
            },
            platforms: [
              { id: "en_duolingo", name: "Duolingo", url: "https://www.duolingo.com/", sessionsThisWeek: 0, minutes: 0, note: "Vocabulário e revisão diária" },
              { id: "en_fluency", name: "Fluency Academy", url: "https://academy.fluency.io/", sessionsThisWeek: 0, minutes: 0, note: "Estruturas e escuta ativa" },
              { id: "en_openenglish", name: "Open English", url: "https://student.openenglish.com/", sessionsThisWeek: 0, minutes: 0, note: "Aulas ao vivo e conversação" }
            ]
          },
          {
            id: "fr",
            name: "Francês",
            whisperCode: "fr",
            level: "A1",
            skills: {
              "Vocabulário": 0,
              "Compreensão Auditiva": 0,
              "Conversação": 0,
              "Leitura": 0
            },
            platforms: [
              { id: "fr_duolingo", name: "Duolingo", url: "https://www.duolingo.com/", sessionsThisWeek: 0, minutes: 0, note: "Base diária e vocabulário em francês" },
              { id: "fr_fluency", name: "Fluency Academy", url: "https://academy.fluency.io/", sessionsThisWeek: 0, minutes: 0, note: "Aulas e pronúncia em francês" }
            ]
          }
        ],
        flashcards: [
          { id: "fc_memhack", name: "MemHack (Fluency)", url: "https://memhack.fluency.io/home", reviewsThisWeek: 0, minutes: 0, note: "Flashcards de memorização da Fluency Academy" },
          { id: "fc_anki", name: "AnkiWeb", url: "https://ankiweb.net/decks", reviewsThisWeek: 0, minutes: 0, note: "Baralhos de repetição espaçada (SRS)" }
        ]
      },
      typing: {
        bestWpm: 0,
        lastAccuracy: 100,
        sessions: [],
        customLessons: []
      },
      reading: {
        weeklyGoalMinutes: 140,
        weeklyMinutes: [0, 0, 0, 0, 0, 0, 0],
        books: []
      },
      profile: {
        birthDate: "",
        heightCm: "",
        weightKg: "",
        email: "",
        avatarUrl: "",
        avatarStoragePath: "",
        avatarBucket: "rebrain-media"
      },
      dailyGoals: {
        estudos: 30,
        idiomas: 20,
        leitura: 20,
        jogos: 15,
        exercicios: 30
      },
      yearlyGoals: {
        currentYear: new Date().getFullYear(),
        current: [
          { id: "yg_1", title: "Ler 12 livros no ano", metric: "livros_lidos", target: 12, currentValue: 0, done: false },
          { id: "yg_2", title: "Praticar 100 sessões de exercício", metric: "exercicios_dias", target: 100, currentValue: 0, done: false },
          { id: "yg_3", title: "Acumular 50 horas estudando idiomas", metric: "idiomas_horas", target: 50, currentValue: 0, done: false }
        ],
        nextYear: []
      },
      habits: {
        items: [
          { id: "h_temas", name: "Estudar tema & falar", icon: "record_voice_over", autoKey: "temas", nav: "temas", custom: false },
          { id: "h_caderno", name: "Registrar no caderno (voz ou nota)", icon: "menu_book", autoKey: "caderno", nav: "cadernos", custom: false },
          { id: "h_diario", name: "Diário & reflexão do dia", icon: "edit_calendar", autoKey: "diario", nav: "diario", custom: false },
          { id: "h_idiomas", name: "Praticar idiomas (Inglês / Francês)", icon: "translate", autoKey: "idiomas", nav: "idiomas", custom: false },
          { id: "h_flashcards", name: "Flashcards & memorização (MemHack / Anki)", icon: "style", autoKey: "flashcards", nav: "idiomas", custom: false },
          { id: "h_leitura", name: "Leitura de livro", icon: "auto_stories", autoKey: "leitura", nav: "leitura", custom: false },
          { id: "h_digitacao", name: "Treino de digitação", icon: "keyboard", autoKey: "digitacao", nav: "digitacao", custom: false },
          { id: "h_jogos", name: "Jogo cognitivo do dia", icon: "extension", autoKey: "jogos", nav: "jogos", custom: false },
          { id: "h_biblia", name: "Leitura da Bíblia / Devocional", icon: "volunteer_activism", autoKey: "biblia", nav: "biblia", custom: false },
          { id: "h_exercicio", name: "Exercício físico do dia", icon: "fitness_center", autoKey: "exercicio", nav: "exercicios", custom: false },
          { id: "h_skincare", name: "Skincare · Manhã", icon: "wb_sunny", autoKey: "skincare_am", nav: "skincare", custom: false },
          { id: "h_skincare_pm", name: "Skincare · Noite", icon: "bedtime", autoKey: "skincare_pm", nav: "skincare", custom: false },
          { id: "h_hobby", name: "Prática de Hobbies (Canto, Tarot...)", icon: "palette", autoKey: "hobby", nav: "hobbies", custom: false }
        ],
        completions: {},
        skips: {},
        activityLog: []
      },
      journal: {
        entries: {}
      },
      bible: {
        entries: []
      },
      workouts: {
        entries: []
      },
      skincare: {
        products: [],
        logsByDate: {}
      },
      hobbies: {
        activeHobbyId: "hobby_canto",
        items: [
          {
            id: "hobby_canto",
            name: "Canto",
            icon: "mic",
            note: "Técnica vocal, aquecimento, repertório e gravações de treino",
            sessionsThisWeek: 0,
            minutes: 0
          },
          {
            id: "hobby_tarot",
            name: "Tarot",
            icon: "auto_awesome",
            note: "Tiragens, significados das cartas, fotos de jogos e reflexões",
            sessionsThisWeek: 0,
            minutes: 0
          }
        ]
      },
      focusPrefs: {
        bgMode: "brain", // "brain" | "minimal" | "video:<id>"
        videos: [
          {
            id: "yt_default",
            name: "Lofi / Estudo",
            url: "https://www.youtube.com/watch?v=2igRYwRW69k"
          }
        ],
        soundMode: "none",
        volume: 45
      },
      gamesCompletedByDate: {},
      gameStats: {
        daily: {},
        history: []
      },
      agendaDone: {},
      agendaSkipped: {}
    };
  }

  function getActiveLanguage() {
    if (!state.languages || !Array.isArray(state.languages.profiles) || !state.languages.profiles.length) {
      state.languages = createDefaultState().languages;
    }
    return (
      state.languages.profiles.find((p) => p.id === state.languages.activeLanguageId) ||
      state.languages.profiles[0]
    );
  }

  function getActiveHobby() {
    if (!state.hobbies || !Array.isArray(state.hobbies.items) || !state.hobbies.items.length) {
      state.hobbies = createDefaultState().hobbies;
    }
    if (!state.focusPrefs || typeof state.focusPrefs !== "object") {
      state.focusPrefs = createDefaultState().focusPrefs;
    }
    return (
      state.hobbies.items.find((h) => h.id === state.hobbies.activeHobbyId) ||
      state.hobbies.items[0]
    );
  }

  let state = createDefaultState();
  let activeView = "visao-geral";
  let activeNotebookId = null;
  let notebookFilter = "all";
  let activeGameSubtab = "hub";
  let activeLangSubtab = "idiomas";
  let saveDebounce = null;
  let serverOnline = false;
  let lastServerStatus = null;
  let runtimeMode = "local"; // "local" | "vercel"
  let whisperAvailable = false;
  let geminiCloudReady = false;
  let supabaseClient = null;
  let currentUser = null;
  let currentAccessToken = "";

  // Voice recording shared state
  let mediaRecorder = null;
  let recordedChunks = [];
  let recordingTarget = null; // "notebook" | "modal"
  let recordingStartMs = 0;

  // Session modal state
  let modalState = {
    open: false,
    phase: "research", // research | ready | speak
    topic: "",
    category: "",
    mode: "pesquisa", // pesquisa | improviso | idioma
    totalSeconds: 600,
    remainingSeconds: 600,
    paused: false,
    intervalId: null,
    notebookId: null
  };

  // ==================== PERSISTENCE ====================
  function showToast(msg) {
    const toast = document.getElementById("toast");
    const text = document.getElementById("toast-message");
    if (!toast || !text) return;
    text.textContent = msg;
    toast.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => {
      toast.hidden = true;
    }, 3200);
  }

  function updateSaveStatus(label) {
    const el = document.getElementById("save-status-text");
    if (el) el.textContent = label;
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || "");
        const comma = res.indexOf(",");
        resolve(comma >= 0 ? res.slice(comma + 1) : res);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function ensureStateIntegrity() {
    if (!state.reading) state.reading = createDefaultState().reading;
    if (!state.typing) state.typing = createDefaultState().typing;
    if (!Array.isArray(state.typing.sessions)) state.typing.sessions = [];
    if (!Array.isArray(state.typing.customLessons)) state.typing.customLessons = [];
    if (!state.profile || typeof state.profile !== "object") {
      state.profile = createDefaultState().profile;
    }
    if (!state.dailyGoals || typeof state.dailyGoals !== "object") {
      const estDay = Math.max(0, Math.round((Number(state.weeklyStudyGoalMinutes) || 210) / 7));
      const readDay = Math.max(0, Math.round(((state.reading && Number(state.reading.weeklyGoalMinutes)) || 140) / 7));
      const langProf = state.languages && Array.isArray(state.languages.profiles) && state.languages.profiles[0];
      const langDay = Math.max(0, Math.round(((langProf && Number(langProf.weeklyGoalMinutes)) || 140) / 7));
      state.dailyGoals = {
        estudos: estDay || 30,
        idiomas: langDay || 20,
        leitura: readDay || 20,
        jogos: 15,
        exercicios: 30
      };
    }
    // Always keep dailyGoalMinutes synced with the sum of dailyGoals per area!
    const computedDailySum = ["estudos", "idiomas", "leitura", "jogos", "exercicios"].reduce(
      (s, k) => s + Math.max(0, Number(state.dailyGoals[k]) || 0),
      0
    );
    if (computedDailySum > 0) {
      state.dailyGoalMinutes = computedDailySum;
    }
    if (!state.studio) state.studio = createDefaultState().studio;
    if (!Array.isArray(state.studio.hiddenCategories)) state.studio.hiddenCategories = [];
    if (!Array.isArray(state.studio.customCategories)) state.studio.customCategories = [];
    if (!Array.isArray(state.studio.materials)) state.studio.materials = [];
    if (!state.yearlyGoals || typeof state.yearlyGoals !== "object") {
      state.yearlyGoals = createDefaultState().yearlyGoals;
    }
    if (!Array.isArray(state.yearlyGoals.current)) {
      state.yearlyGoals.current = createDefaultState().yearlyGoals.current;
    }
    if (!Array.isArray(state.yearlyGoals.nextYear)) state.yearlyGoals.nextYear = [];

    if (!state.habits || !Array.isArray(state.habits.items)) state.habits = createDefaultState().habits;

    // Migrate legacy single "skincare" habit into "Skincare · Manhã" + "Skincare · Noite"
    const legacySkin = state.habits.items.find((x) => x.autoKey === "skincare");
    if (legacySkin) {
      legacySkin.autoKey = "skincare_am";
      legacySkin.name = "Skincare · Manhã";
      legacySkin.icon = "wb_sunny";
    }
    if (!state.habits.items.some((x) => x.autoKey === "skincare_pm")) {
      const pmHabit = { id: "h_skincare_pm", name: "Skincare · Noite", icon: "bedtime", autoKey: "skincare_pm", nav: "skincare", custom: false };
      const amIdx = state.habits.items.findIndex((x) => x.autoKey === "skincare_am");
      if (amIdx >= 0) state.habits.items.splice(amIdx + 1, 0, pmHabit);
      else state.habits.items.push(pmHabit);
    }

    const requiredAutoHabits = [
      { id: "h_diario", name: "Diário & reflexão do dia", icon: "edit_calendar", autoKey: "diario", nav: "diario", custom: false },
      { id: "h_biblia", name: "Leitura da Bíblia / Devocional", icon: "volunteer_activism", autoKey: "biblia", nav: "biblia", custom: false },
      { id: "h_exercicio", name: "Exercício físico do dia", icon: "fitness_center", autoKey: "exercicio", nav: "exercicios", custom: false },
      { id: "h_skincare", name: "Skincare · Manhã", icon: "wb_sunny", autoKey: "skincare_am", nav: "skincare", custom: false },
      { id: "h_skincare_pm", name: "Skincare · Noite", icon: "bedtime", autoKey: "skincare_pm", nav: "skincare", custom: false },
      { id: "h_hobby", name: "Prática de Hobbies (Canto, Tarot...)", icon: "palette", autoKey: "hobby", nav: "hobbies", custom: false },
      { id: "h_planejar_noite", name: "Planejar foco de amanhã (à noite)", icon: "nights_stay", autoKey: "planejar_noite", nav: "visao-geral", custom: false }
    ];
    if (!state.dailyFocusByDate || typeof state.dailyFocusByDate !== "object") state.dailyFocusByDate = {};
    if (typeof state.showWelcomeSplash !== "boolean") state.showWelcomeSplash = true;
    requiredAutoHabits.forEach((h) => {
      if (!state.habits.items.some((x) => x.autoKey === h.autoKey)) {
        state.habits.items.push(h);
      }
    });

    // Backfill Skincare Manhã/Noite logs into habit completions if already logged
    if (state.skincare && state.skincare.logsByDate) {
      const amH = state.habits.items.find((x) => x.autoKey === "skincare_am");
      const pmH = state.habits.items.find((x) => x.autoKey === "skincare_pm");
      state.habits.completions = state.habits.completions || {};
      Object.entries(state.skincare.logsByDate).forEach(([dk, log]) => {
        if (!log) return;
        state.habits.completions[dk] = state.habits.completions[dk] || [];
        if (log.manha && amH && !state.habits.completions[dk].includes(amH.id)) {
          state.habits.completions[dk].push(amH.id);
        }
        if (log.noite && pmH && !state.habits.completions[dk].includes(pmH.id)) {
          state.habits.completions[dk].push(pmH.id);
        }
      });
    }
    if (!state.journal || !state.journal.entries) state.journal = { entries: {}, customMoods: [] };
    if (!Array.isArray(state.journal.customMoods)) state.journal.customMoods = [];
    if (!state.bible || !Array.isArray(state.bible.entries)) state.bible = { entries: [], weeklyMinutes: [0, 0, 0, 0, 0, 0, 0], sessions: [] };
    if (!Array.isArray(state.bible.weeklyMinutes) || state.bible.weeklyMinutes.length !== 7) {
      state.bible.weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
    }
    if (!Array.isArray(state.bible.sessions)) state.bible.sessions = [];
    // Deduplicate daily activityLog (keep at most 1 entry per date + habitName)
    if (state.habits && Array.isArray(state.habits.activityLog) && state.habits.activityLog.length > 1) {
      const seenLog = new Set();
      state.habits.activityLog = state.habits.activityLog.filter((item) => {
        if (!item || !item.date || !item.habitName) return false;
        const k = `${item.date}::${item.habitName}`;
        if (seenLog.has(k)) return false;
        seenLog.add(k);
        return true;
      });
    }
    if (!state.workouts || !Array.isArray(state.workouts.entries)) state.workouts = { entries: [] };
    if (!state.skincare || !Array.isArray(state.skincare.products)) state.skincare = { products: [], logsByDate: {}, customSteps: [] };
    if (!state.skincare.logsByDate) state.skincare.logsByDate = {};
    if (!Array.isArray(state.skincare.customSteps)) state.skincare.customSteps = [];
    if (!state.hobbies || !Array.isArray(state.hobbies.items) || !state.hobbies.items.length) {
      state.hobbies = createDefaultState().hobbies;
    }
    if (!state.focusPrefs || typeof state.focusPrefs !== "object") {
      state.focusPrefs = createDefaultState().focusPrefs;
    }
    if (!Array.isArray(state.focusPrefs.videos) || !state.focusPrefs.videos.length) {
      state.focusPrefs.videos = createDefaultState().focusPrefs.videos;
      if (state.focusPrefs.youtubeUrl && !state.focusPrefs.youtubeUrl.includes("2igRYwRW69k")) {
        state.focusPrefs.videos.push({ id: "yt_custom", name: "Meu Vídeo YouTube", url: state.focusPrefs.youtubeUrl });
      }
    }
    if (state.focusPrefs.bgMode === "yt-default") state.focusPrefs.bgMode = "video:yt_default";
    if (state.focusPrefs.bgMode === "yt-custom") {
      const cust = state.focusPrefs.videos.find((v) => v.id === "yt_custom") || state.focusPrefs.videos[0];
      state.focusPrefs.bgMode = `video:${cust.id}`;
    }
    if (!state.languages || !Array.isArray(state.languages.profiles)) state.languages = createDefaultState().languages;
    if (!Array.isArray(state.languages.flashcards)) state.languages.flashcards = createDefaultState().languages.flashcards;
    if (!state.agendaDone || typeof state.agendaDone !== "object") state.agendaDone = {};
    if (!state.agendaSkipped || typeof state.agendaSkipped !== "object") state.agendaSkipped = {};
    if (!Array.isArray(state.agendaTasks)) state.agendaTasks = [];
    if (!state.agendaTaskMeta || typeof state.agendaTaskMeta !== "object") state.agendaTaskMeta = {};
    if (!Array.isArray(state.customTaskCategories)) state.customTaskCategories = [];
    if (typeof state.customThemeCursor !== "boolean") state.customThemeCursor = true;
    if (typeof state.themeAmbientAnimations !== "boolean") state.themeAmbientAnimations = true;
    if (!Array.isArray(state.bugReports)) state.bugReports = [];
    const DEFAULT_XP_REWARDS_V2 = [
      { id: "rew_doce", emoji: "🍫", title: "Comprar um doce especial", cost: 800, minLevel: 2, note: "Sobremesa ou chocolate" },
      { id: "rew_filme", emoji: "🎬", title: "Noite de filme ou série sem culpa", cost: 1400, minLevel: 3, note: "Descanso merecido" },
      { id: "rew_cafe", emoji: "☕", title: "Café especial ou bubble tea", cost: 2200, minLevel: 4, note: "Mimo da tarde" },
      { id: "rew_50", emoji: "🛍️", title: "Liberar compra de até R$ 50", cost: 3500, minLevel: 5, note: "Até R$ 50" },
      { id: "rew_livro", emoji: "📚", title: "Comprar um livro novo", cost: 5000, minLevel: 6, note: "Para a estante" },
      { id: "rew_100", emoji: "✨", title: "Mimo ou produto de até R$ 100", cost: 7500, minLevel: 7, note: "Até R$ 100" }
    ];
    if (!Array.isArray(state.xpRewards)) {
      state.xpRewards = DEFAULT_XP_REWARDS_V2.map((r) => ({ ...r }));
      state.xpRewardsBalanceVersion = 2;
    } else if ((Number(state.xpRewardsBalanceVersion) || 0) < 2) {
      // One-time rebalance for untouched legacy default rewards so each new level unlocks 1 reward
      const v2ById = new Map(DEFAULT_XP_REWARDS_V2.map((r) => [r.id, r]));
      state.xpRewards.forEach((r) => {
        if (!r) return;
        const spec = v2ById.get(r.id);
        if (spec) {
          r.cost = spec.cost;
          r.minLevel = spec.minLevel;
        } else if (!r.minLevel) {
          r.minLevel = 1;
        }
      });
      state.xpRewardsBalanceVersion = 2;
    }
    if (!Array.isArray(state.xpRedemptions)) state.xpRedemptions = [];
    if (!Array.isArray(state.xpLog)) state.xpLog = [];
    if (!Array.isArray(state.xpCompletedMissions)) state.xpCompletedMissions = [];
    if (!state.xpMissionProofs || typeof state.xpMissionProofs !== "object") {
      state.xpMissionProofs = { learnings: [], quizzes: [], weeklyGoalsAchieved: [] };
    }
    if (!Array.isArray(state.xpMissionProofs.learnings)) state.xpMissionProofs.learnings = [];
    if (!Array.isArray(state.xpMissionProofs.quizzes)) state.xpMissionProofs.quizzes = [];
    if (!Array.isArray(state.xpMissionProofs.weeklyGoalsAchieved)) state.xpMissionProofs.weeklyGoalsAchieved = [];
    if (!state.usageStats || typeof state.usageStats !== "object") {
      state.usageStats = { viewsByScreen: {}, secondsByScreen: {}, transitions: [], totalSessions: 0, lastActiveDate: "" };
    }
    if (!state.usageStats.viewsByScreen || typeof state.usageStats.viewsByScreen !== "object") state.usageStats.viewsByScreen = {};
    if (!state.usageStats.secondsByScreen || typeof state.usageStats.secondsByScreen !== "object") state.usageStats.secondsByScreen = {};
    if (!Array.isArray(state.usageStats.transitions)) state.usageStats.transitions = [];
    if (!Array.isArray(state.hiddenMenuViews)) state.hiddenMenuViews = [];
    if (state.reading && !Array.isArray(state.reading.sessions)) state.reading.sessions = [];
    // Migrate & sync rolling date-keyed minutes for Languages, Reading, Bible, and General Study
    const tKeyNow = todayKey();
    (state.languages.profiles || []).forEach((lang) => {
      if (!lang) return;
      if (!Array.isArray(lang.weeklyMinutes) || lang.weeklyMinutes.length !== 7) {
        lang.weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
      }
      if (!Array.isArray(lang.sessionHistory)) lang.sessionHistory = [];
      if (!lang.minutesByDate || typeof lang.minutesByDate !== "object") {
        lang.minutesByDate = {};
        lang.sessionHistory.forEach((s) => {
          if (s && s.date && Number(s.minutes) > 0) {
            addMinutesToDateMap(lang.minutesByDate, Number(s.minutes), s.date);
          }
        });
        const legacySum = lang.weeklyMinutes.reduce((a, b) => a + (Number(b) || 0), 0);
        const histLast7 = getLast7DaysMinutes(lang.minutesByDate).reduce((a, d) => a + d.minutes, 0);
        if (legacySum > histLast7 + 0.01) {
          addMinutesToDateMap(lang.minutesByDate, +(legacySum - histLast7).toFixed(4), tKeyNow);
        }
      }
      syncWeeklyArrayFromDateMap(lang.weeklyMinutes, lang.minutesByDate);
    });
    if (state.reading) {
      if (!Array.isArray(state.reading.weeklyMinutes) || state.reading.weeklyMinutes.length !== 7) {
        state.reading.weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
      }
      if (!state.reading.minutesByDate || typeof state.reading.minutesByDate !== "object") {
        state.reading.minutesByDate = {};
        (state.reading.sessions || []).forEach((s) => {
          if (s && s.date && Number(s.minutes) > 0) {
            addMinutesToDateMap(state.reading.minutesByDate, Number(s.minutes), s.date);
          }
        });
        const legacyRead = state.reading.weeklyMinutes.reduce((a, b) => a + (Number(b) || 0), 0);
        const histRead7 = getLast7DaysMinutes(state.reading.minutesByDate).reduce((a, d) => a + d.minutes, 0);
        if (legacyRead > histRead7 + 0.01) {
          addMinutesToDateMap(state.reading.minutesByDate, +(legacyRead - histRead7).toFixed(4), tKeyNow);
        }
      }
      syncWeeklyArrayFromDateMap(state.reading.weeklyMinutes, state.reading.minutesByDate);
    }
    if (state.bible) {
      if (!state.bible.minutesByDate || typeof state.bible.minutesByDate !== "object") {
        state.bible.minutesByDate = {};
        (state.bible.sessions || []).forEach((s) => {
          if (s && s.date && Number(s.minutes) > 0) {
            addMinutesToDateMap(state.bible.minutesByDate, Number(s.minutes), s.date);
          }
        });
        (state.bible.entries || []).forEach((e) => {
          if (e && e.date && Number(e.durationMinutes) > 0) {
            addMinutesToDateMap(state.bible.minutesByDate, Number(e.durationMinutes), e.date);
          }
        });
        const legacyBib = (state.bible.weeklyMinutes || []).reduce((a, b) => a + (Number(b) || 0), 0);
        const histBib7 = getLast7DaysMinutes(state.bible.minutesByDate).reduce((a, d) => a + d.minutes, 0);
        if (legacyBib > histBib7 + 0.01) {
          addMinutesToDateMap(state.bible.minutesByDate, +(legacyBib - histBib7).toFixed(4), tKeyNow);
        }
      }
      syncWeeklyArrayFromDateMap(state.bible.weeklyMinutes, state.bible.minutesByDate);
    }
    if (!Array.isArray(state.weeklyMinutes) || state.weeklyMinutes.length !== 7) {
      state.weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
    }
    if (!state.studyMinutesByDate || typeof state.studyMinutesByDate !== "object") {
      state.studyMinutesByDate = {};
      (state.languages.profiles || []).forEach((lang) => {
        Object.entries(lang.minutesByDate || {}).forEach(([dk, m]) => {
          if (Number(m) > 0) addMinutesToDateMap(state.studyMinutesByDate, Number(m), dk);
        });
      });
      if (state.reading && state.reading.minutesByDate) {
        Object.entries(state.reading.minutesByDate).forEach(([dk, m]) => {
          if (Number(m) > 0) addMinutesToDateMap(state.studyMinutesByDate, Number(m), dk);
        });
      }
      if (state.bible && state.bible.minutesByDate) {
        Object.entries(state.bible.minutesByDate).forEach(([dk, m]) => {
          if (Number(m) > 0) addMinutesToDateMap(state.studyMinutesByDate, Number(m), dk);
        });
      }
      ((state.workouts && state.workouts.entries) || []).forEach((w) => {
        if (w && w.date && Number(w.duration) > 0) {
          addMinutesToDateMap(state.studyMinutesByDate, Number(w.duration), w.date);
        }
      });
      const legacyStudy = state.weeklyMinutes.reduce((a, b) => a + (Number(b) || 0), 0);
      const reconLast7 = getLast7DaysMinutes(state.studyMinutesByDate).reduce((a, d) => a + d.minutes, 0);
      if (legacyStudy > reconLast7 + 0.01) {
        addMinutesToDateMap(state.studyMinutesByDate, +(legacyStudy - reconLast7).toFixed(4), tKeyNow);
      }
    }
    syncWeeklyArrayFromDateMap(state.weeklyMinutes, state.studyMinutesByDate);
    state.todayMinutes = +(Number(state.studyMinutesByDate[tKeyNow]) || 0).toFixed(4);
    if (!state.gameStats || typeof state.gameStats !== "object") state.gameStats = { daily: {}, history: [] };
    if (!state.gameStats.daily || typeof state.gameStats.daily !== "object") state.gameStats.daily = {};
    if (!Array.isArray(state.gameStats.history)) state.gameStats.history = [];
    if (state.habits && (!state.habits.skips || typeof state.habits.skips !== "object")) state.habits.skips = {};
    if (state.darkMode) {
      document.documentElement.classList.add("dark");
      document.getElementById("theme-icon").textContent = "light_mode";
      document.getElementById("theme-toggle").setAttribute("aria-pressed", "true");
    } else {
      document.documentElement.classList.remove("dark");
      document.getElementById("theme-icon").textContent = "dark_mode";
      document.getElementById("theme-toggle").setAttribute("aria-pressed", "false");
    }
    applyThemeColor(state.themeColor || "rosa", false);
    if (!activeNotebookId && state.notebooks.length > 0) {
      activeNotebookId = state.notebooks[0].id;
    }
  }

  function compressImageToBlob(file, maxWidth = 1200, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const reader = new FileReader();
      reader.onload = () => {
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(
            (blob) => {
              if (blob) resolve({ blob, dataUrl: canvas.toDataURL("image/jpeg", quality) });
              else reject(new Error("Falha ao comprimir imagem."));
            },
            "image/jpeg",
            quality
          );
        };
        img.onerror = reject;
        img.src = String(reader.result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /**
   * Central media upload adapter.
   * Today: Supabase Storage ('rebrain-media') in Cloud mode, or local Flask '/api/upload-image'.
   * Future expansion: swap this single adapter to Cloudflare R2 ('/api/upload-r2') without changing callers.
   */
  async function uploadMediaImage(file, folder = "notebooks") {
    const { blob, dataUrl } = await compressImageToBlob(file, 1200, 0.82);

    if (runtimeMode === "vercel" && supabaseClient && currentUser) {
      const path = `${currentUser.id}/${folder}/img_${Date.now()}_${uid().slice(-5)}.jpg`;
      const { error } = await supabaseClient.storage
        .from("rebrain-media")
        .upload(path, blob, { contentType: "image/jpeg" });
      if (!error) {
        const { data } = await supabaseClient.storage
          .from("rebrain-media")
          .createSignedUrl(path, 60 * 60 * 12);
        return { url: (data && data.signedUrl) || dataUrl, storagePath: path, bucket: "rebrain-media" };
      }
    }

    if (runtimeMode === "local" && serverOnline) {
      const form = new FormData();
      form.append("image", blob, "anexo.jpg");
      const res = await fetch("/api/upload-image", { method: "POST", body: form });
      const data = await res.json();
      if (data && data.ok) {
        return { url: data.url, storagePath: null, bucket: null };
      }
    }

    return { url: dataUrl, storagePath: null, bucket: null };
  }

  /**
   * Physically remove a file from Supabase Storage (rebrain-media / rebrain-audio) when deleted in the UI.
   */
  async function deleteStorageFile(storagePath, bucket = "rebrain-media") {
    if (!storagePath || !supabaseClient || !currentUser) return;
    try {
      await supabaseClient.storage.from(bucket || "rebrain-media").remove([storagePath]);
    } catch (err) {
      console.warn("[Re-Brain] Não foi possível remover arquivo do Storage:", storagePath, err);
    }
  }

  async function deleteStorageFilesByBucket(items = []) {
    if (!supabaseClient || !currentUser || !Array.isArray(items) || !items.length) return;
    const grouped = {};
    items.forEach((it) => {
      if (!it || !it.storagePath) return;
      const b = it.bucket || "rebrain-media";
      if (!grouped[b]) grouped[b] = [];
      grouped[b].push(it.storagePath);
    });
    for (const [bucket, paths] of Object.entries(grouped)) {
      if (!paths.length) continue;
      try {
        await supabaseClient.storage.from(bucket).remove(paths);
      } catch (err) {
        console.warn("[Re-Brain] Falha ao remover lote do Storage:", bucket, err);
      }
    }
  }

  async function hydrateCloudAudioUrls() {
    if (!supabaseClient || !currentUser) return;
    let changed = false;
    for (const nb of state.notebooks || []) {
      for (const rec of nb.recordings || []) {
        if (rec.storagePath) {
          try {
            const { data } = await supabaseClient.storage
              .from("rebrain-audio")
              .createSignedUrl(rec.storagePath, 60 * 60 * 12);
            if (data && data.signedUrl) {
              rec.audioUrl = data.signedUrl;
              changed = true;
            }
          } catch {
            // ignore expired/missing file
          }
        }
      }
      for (const img of nb.images || []) {
        if (img.storagePath) {
          try {
            const { data } = await supabaseClient.storage
              .from(img.bucket || "rebrain-media")
              .createSignedUrl(img.storagePath, 60 * 60 * 12);
            if (data && data.signedUrl) {
              img.url = data.signedUrl;
              changed = true;
            }
          } catch {
            // ignore
          }
        }
      }
    }
    for (const prod of (state.skincare && state.skincare.products) || []) {
      if (prod.storagePath) {
        try {
          const { data } = await supabaseClient.storage
            .from(prod.bucket || "rebrain-media")
            .createSignedUrl(prod.storagePath, 60 * 60 * 12);
          if (data && data.signedUrl) {
            prod.imageUrl = data.signedUrl;
            changed = true;
          }
        } catch {
          // ignore
        }
      }
    }
    if (state.profile && state.profile.avatarStoragePath) {
      try {
        const { data } = await supabaseClient.storage
          .from(state.profile.avatarBucket || "rebrain-media")
          .createSignedUrl(state.profile.avatarStoragePath, 60 * 60 * 12);
        if (data && data.signedUrl) {
          state.profile.avatarUrl = data.signedUrl;
          changed = true;
        }
      } catch {
        // ignore
      }
    }
    for (const mat of (state.studio && state.studio.materials) || []) {
      if (mat.storagePath) {
        try {
          const { data } = await supabaseClient.storage
            .from(mat.bucket || "rebrain-media")
            .createSignedUrl(mat.storagePath, 60 * 60 * 12);
          if (data && data.signedUrl) {
            mat.url = data.signedUrl;
            changed = true;
          }
        } catch {
          // ignore
        }
      }
    }
    for (const bk of (state.reading && state.reading.books) || []) {
      if (bk && bk.coverStoragePath) {
        try {
          const { data } = await supabaseClient.storage
            .from(bk.coverBucket || "rebrain-media")
            .createSignedUrl(bk.coverStoragePath, 60 * 60 * 12);
          if (data && data.signedUrl) {
            bk.coverUrl = data.signedUrl;
            changed = true;
          }
        } catch {
          // ignore
        }
      }
    }
    if (changed && activeView === "leitura") {
      renderReading();
    }
    if (changed && activeView === "temas") {
      renderStudio();
    }
    if (changed && activeView === "cadernos") {
      renderNotebookEditor();
    }
    if (changed && activeView === "skincare") {
      renderSkincare();
    }
    if (changed && activeView === "hobbies") {
      renderHobbyEditor();
    }
    if (changed) {
      renderProfileAvatarUI();
    }
  }

  let hasWarnedMissingSchema = false;

  async function pushStateToSupabase() {
    if (!supabaseClient || !currentUser) return false;
    try {
      const { error } = await supabaseClient
        .from("rebrain_states")
        .upsert(
          {
            user_id: currentUser.id,
            state,
            updated_at: state._lastModified || new Date().toISOString()
          },
          { onConflict: "user_id" }
        );
      if (!error) {
        updateSaveStatus("Nuvem (Supabase)");
        return true;
      }
      console.error("[Re-Brain] Erro ao salvar no Supabase:", error);
      if (error.code === "PGRST205" || error.code === "42P01") {
        updateSaveStatus("Tabela Supabase pendente (salvo local)");
        if (!hasWarnedMissingSchema) {
          hasWarnedMissingSchema = true;
          showToast("Execute supabase/schema.sql no SQL Editor do Supabase para ativar o salvamento na nuvem.");
        }
      } else {
        updateSaveStatus("Erro nuvem (salvo local)");
      }
      return false;
    } catch (err) {
      console.error("[Re-Brain] Falha de rede ao salvar no Supabase:", err);
      updateSaveStatus("Offline (salvo local)");
      return false;
    }
  }

  const GCAL_TOKEN_KEY = "rebrain_gcal_token_v2";
  const GCAL_REFRESH_KEY = "rebrain_gcal_refresh_v1";
  let gcalRefreshPromise = null;

  function saveGoogleCalendarToken(token, expiresInSec = 3400) {
    if (!token) return;
    try {
      const ttlMs = Math.max(300, Number(expiresInSec) - 120) * 1000;
      localStorage.setItem(GCAL_TOKEN_KEY, JSON.stringify({ token, expiresAt: Date.now() + ttlMs }));
    } catch {
      // ignore
    }
  }

  function saveGoogleRefreshToken(refreshToken) {
    if (!refreshToken) return;
    try {
      localStorage.setItem(GCAL_REFRESH_KEY, refreshToken);
    } catch {
      // ignore
    }
    if (state) {
      state.googleRefreshToken = refreshToken;
      scheduleSave();
    }
  }

  function getGoogleRefreshToken() {
    try {
      const local = localStorage.getItem(GCAL_REFRESH_KEY);
      if (local) return local;
    } catch {
      // ignore
    }
    return (state && state.googleRefreshToken) || "";
  }

  function getGoogleCalendarToken() {
    try {
      const raw = localStorage.getItem(GCAL_TOKEN_KEY);
      if (!raw) return "";
      const parsed = JSON.parse(raw);
      if (parsed && parsed.token && (!parsed.expiresAt || Date.now() < parsed.expiresAt)) {
        return parsed.token;
      }
      localStorage.removeItem(GCAL_TOKEN_KEY);
    } catch {
      // ignore
    }
    return "";
  }

  function clearGoogleCalendarToken(clearRefresh = false) {
    try {
      localStorage.removeItem(GCAL_TOKEN_KEY);
      sessionStorage.removeItem("rebrain_gcal_token_v1");
      if (clearRefresh) localStorage.removeItem(GCAL_REFRESH_KEY);
    } catch {
      // ignore
    }
    if (clearRefresh && state && state.googleRefreshToken) {
      state.googleRefreshToken = "";
    }
  }

  async function refreshGoogleTokenIfPossible() {
    const rt = getGoogleRefreshToken();
    if (!rt) return "";
    if (gcalRefreshPromise) return gcalRefreshPromise;
    gcalRefreshPromise = (async () => {
      try {
        const res = await fetch("/api/google-refresh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: rt })
        });
        const data = await res.json().catch(() => ({}));
        if (data && data.ok && data.access_token) {
          saveGoogleCalendarToken(data.access_token, data.expires_in || 3500);
          return data.access_token;
        }
        return "";
      } catch {
        return "";
      } finally {
        gcalRefreshPromise = null;
      }
    })();
    return gcalRefreshPromise;
  }

  async function ensureValidGoogleToken(forceRefresh = false) {
    if (!forceRefresh) {
      const cur = getGoogleCalendarToken();
      if (cur) return cur;
    } else {
      clearGoogleCalendarToken(false);
    }
    return await refreshGoogleTokenIfPossible();
  }

  async function handleSignedInSession(session) {
    currentUser = session.user;
    currentAccessToken = session.access_token || "";
    const pendingRefresh = session.provider_refresh_token || "";
    if (session.provider_token) {
      saveGoogleCalendarToken(session.provider_token);
    }
    if (pendingRefresh) {
      try { localStorage.setItem(GCAL_REFRESH_KEY, pendingRefresh); } catch {}
    }
    const overlay = document.getElementById("auth-overlay");
    if (overlay) overlay.hidden = true;
    const userBox = document.getElementById("sidebar-user-box");
    const emailEl = document.getElementById("sidebar-user-email");
    if (userBox) userBox.hidden = false;
    if (emailEl) emailEl.textContent = currentUser.email || "Conta conectada";

    updateSaveStatus("Sincronizando nuvem...");
    try {
      const { data, error } = await supabaseClient
        .from("rebrain_states")
        .select("state, updated_at")
        .eq("user_id", currentUser.id)
        .maybeSingle();

      if (error) {
        // NEVER wipe localStorage state when Supabase returns an error!
        console.error("[Re-Brain] Erro ao ler estado do Supabase:", error);
        if (error.code === "PGRST205" || error.code === "42P01") {
          updateSaveStatus("Salvo no navegador");
          if (!hasWarnedMissingSchema) {
            hasWarnedMissingSchema = true;
            showToast("Não foi possível sincronizar na nuvem agora. Seus dados continuam salvos no navegador.");
          }
        } else {
          updateSaveStatus("Salvo no navegador");
        }
      } else if (data && data.state && Object.keys(data.state).length > 0) {
        const localTs = Date.parse(state._lastModified || 0) || 0;
        const remoteTs = Date.parse(data.state._lastModified || data.updated_at || 0) || 0;
        let bootTheme = null;
        try {
          bootTheme = JSON.parse(localStorage.getItem("rebrain_theme_boot") || "null");
        } catch {}
        if (localTs > remoteTs) {
          // Local browser has newer unsynced changes — keep them and push to cloud!
          await pushStateToSupabase();
        } else {
          state = { ...createDefaultState(), ...data.state };
          let themeOverridden = false;
          if (bootTheme && bootTheme.updatedAt && bootTheme.updatedAt > remoteTs) {
            if (bootTheme.themeColor) state.themeColor = bootTheme.themeColor;
            if (typeof bootTheme.darkMode === "boolean") state.darkMode = bootTheme.darkMode;
            state._lastModified = new Date(bootTheme.updatedAt).toISOString();
            themeOverridden = true;
          }
          try {
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
          } catch {
            // ignore
          }
          if (themeOverridden) {
            await pushStateToSupabase();
          } else {
            updateSaveStatus("Nuvem (Supabase)");
          }
        }
      } else {
        // First time creating row in Supabase — preserve any existing local state instead of wiping!
        state._lastModified = state._lastModified || new Date().toISOString();
        await pushStateToSupabase();
      }
    } catch (err) {
      console.error("[Re-Brain] Falha ao sincronizar com Supabase:", err);
      updateSaveStatus("Salvo no navegador");
    }

    ensureStateIntegrity();
    if (pendingRefresh) {
      saveGoogleRefreshToken(pendingRefresh);
    } else if (state.googleRefreshToken && !getGoogleCalendarToken()) {
      ensureValidGoogleToken(false).then((tok) => {
        if (tok) {
          updateGcalStatusUI();
          renderHomeAgendaPreview();
          if (activeView === "agenda") renderAgendaView();
        }
      });
    }
    updateWhisperBadge();
    renderAll();
    refreshFreshDailyGames();
    hydrateCloudAudioUrls();
    openWelcomeSplash(false);
  }

  function showAuthScreen(message = "") {
    currentUser = null;
    currentAccessToken = "";
    const overlay = document.getElementById("auth-overlay");
    const userBox = document.getElementById("sidebar-user-box");
    const msgEl = document.getElementById("auth-message");
    if (overlay) overlay.hidden = false;
    if (userBox) userBox.hidden = true;
    if (msgEl) {
      msgEl.textContent = message;
      msgEl.hidden = !message;
    }
  }

  let hasPendingCloudSave = false;

  async function flushSaveNow() {
    clearTimeout(saveDebounce);
    hasPendingCloudSave = false;
    // Cloud mode (Vercel + Supabase)
    if (supabaseClient && currentUser) {
      await pushStateToSupabase();
      return;
    }

    if (!serverOnline || runtimeMode === "vercel") {
      updateSaveStatus("Salvo no navegador");
      return;
    }
    try {
      const res = await fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state)
      });
      const data = await res.json();
      if (data.ok) {
        if (data.driveSync && data.driveSync.synced) {
          updateSaveStatus("Local + Google Drive");
        } else {
          updateSaveStatus("Salvo localmente (.json + .md)");
        }
      }
    } catch {
      updateSaveStatus("Salvo no navegador");
    }
  }

  function scheduleSave() {
    state._lastModified = new Date().toISOString();
    hasPendingCloudSave = true;
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
    updateSaveStatus("Salvando...");
    clearTimeout(saveDebounce);
    saveDebounce = setTimeout(flushSaveNow, 250);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && hasPendingCloudSave) {
      flushSaveNow();
    }
  });
  window.addEventListener("pagehide", () => {
    if (hasPendingCloudSave) flushSaveNow();
  });

  async function loadInitialData() {
    // 1. Load localStorage immediately for instant paint
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = { ...createDefaultState(), ...parsed };
      }
    } catch {
      // ignore
    }

    // 2. Detect Local Python server vs. Vercel Cloud + Supabase
    try {
      const stRes = await fetch("/api/status");
      if (stRes.ok) {
        const stData = await stRes.json();
        lastServerStatus = stData;
        serverOnline = true;
        runtimeMode = stData.mode === "vercel" ? "vercel" : "local";
        whisperAvailable = !!stData.fasterWhisperAvailable;
        geminiCloudReady = !!stData.geminiConfigured;
        populateSettingsForm(stData.settings || {});
        updateWhisperBadge();
        if (stData.posthogKey && typeof initPostHogClient === "function") {
          initPostHogClient(stData.posthogKey, stData.posthogHost || "https://us.i.posthog.com");
        }

        // Vercel + Supabase mode
        if (runtimeMode === "vercel" && stData.supabaseConfigured && window.supabase) {
          supabaseClient = window.supabase.createClient(stData.supabaseUrl, stData.supabaseAnonKey);

          // Auto-detect whether Google OAuth is enabled in Supabase so the button never throws 400
          try {
            const authCfgRes = await fetch(`${stData.supabaseUrl}/auth/v1/settings`, {
              headers: { apikey: stData.supabaseAnonKey }
            });
            if (authCfgRes.ok) {
              const authCfg = await authCfgRes.json();
              const googleSec = document.getElementById("auth-google-section");
              if (googleSec) googleSec.hidden = !(authCfg && authCfg.external && authCfg.external.google);
            }
          } catch {
            // Keep Google button hidden if settings check fails
          }

          const { data: sessData } = await supabaseClient.auth.getSession();

          supabaseClient.auth.onAuthStateChange((_event, session) => {
            if (session && session.user) {
              if (session.provider_token) {
                saveGoogleCalendarToken(session.provider_token);
              }
              if (session.provider_refresh_token) {
                saveGoogleRefreshToken(session.provider_refresh_token);
              }
              if (!currentUser || currentUser.id !== session.user.id) {
                handleSignedInSession(session);
              } else {
                currentAccessToken = session.access_token || "";
                if (activeView === "agenda") renderAgendaView();
              }
            } else {
              clearGoogleCalendarToken(true);
              showAuthScreen();
            }
          });

          if (sessData && sessData.session) {
            await handleSignedInSession(sessData.session);
          } else {
            ensureStateIntegrity();
            renderAll();
            showAuthScreen();
          }
          return;
        }

        // Local Python server mode
        if (runtimeMode === "local") {
          const res = await fetch("/api/state");
          if (res.ok) {
            const data = await res.json();
            if (data.exists && data.state) {
              state = { ...createDefaultState(), ...data.state };
            } else {
              scheduleSave();
            }
          }
        }
      }
    } catch {
      serverOnline = false;
      updateSaveStatus("Modo navegador (offline)");
      updateWhisperBadge();
    }

    ensureStateIntegrity();
    renderAll();
    const authOv = document.getElementById("auth-overlay");
    if (!authOv || authOv.hidden) {
      openWelcomeSplash(false);
    }
  }

  const THEME_META_HEX = {
    rosa: "#DB2777",
    verde: "#15803D",
    azul: "#1D4ED8",
    amarelo: "#B45309",
    laranja: "#C2410C",
    vermelho: "#B91C1C",
    rainbow: "#7E22CE",
    vampiresco: "#16070B",
    floresta: "#065F46",
    princesas: "#BE185D",
    fofinho: "#EC4899",
    bruxa: "#160B28",
    glass: "#0B0F17"
  };

  function persistThemeBootPrefs(markUpdated = false) {
    try {
      const prev = JSON.parse(localStorage.getItem("rebrain_theme_boot") || "null") || {};
      localStorage.setItem(
        "rebrain_theme_boot",
        JSON.stringify({
          themeColor: state.themeColor || "rosa",
          darkMode: !!state.darkMode,
          customThemeCursor: state.customThemeCursor !== false,
          updatedAt: markUpdated ? Date.now() : prev.updatedAt || Date.now()
        })
      );
    } catch {
      // ignore
    }
  }

  function applyThemeColor(colorId, persist = true) {
    const valid = THEME_PALETTES.some((p) => p.id === colorId) ? colorId : "rosa";
    const palette = THEME_PALETTES.find((p) => p.id === valid);
    state.themeColor = valid;
    if (persist && palette && palette.preferDark && !state.darkMode) {
      state.darkMode = true;
      document.documentElement.classList.add("dark");
      const tIcon = document.getElementById("theme-icon");
      const tBtn = document.getElementById("theme-toggle");
      if (tIcon) tIcon.textContent = "light_mode";
      if (tBtn) tBtn.setAttribute("aria-pressed", "true");
    }
    document.documentElement.setAttribute("data-theme-color", valid);
    const metaTheme = document.getElementById("meta-theme-color");
    if (metaTheme) metaTheme.setAttribute("content", THEME_META_HEX[valid] || "#DB2777");
    if (typeof applyThemeEffects === "function") applyThemeEffects();
    persistThemeBootPrefs(persist);
    renderThemeSwatches();
    if (persist) {
      scheduleSave();
      flushSaveNow();
    }
  }

  function renderThemeSwatches() {
    const current = state.themeColor || "rosa";
    const settingsContainer = document.getElementById("settings-color-swatches");

    if (settingsContainer) {
      settingsContainer.innerHTML = THEME_PALETTES.map((p) => {
        const active = p.id === current;
        return `<button type="button" data-pick-color="${p.id}" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border font-label text-label-sm transition-colors cursor-pointer ${
          active
            ? "border-vibrant-rose bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
            : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container hover:border-vibrant-rose/60"
        }">
          <span class="w-4 h-4 rounded-full" style="background:${p.swatch}"></span>
          <span>${p.name}</span>
        </button>`;
      }).join("");
      settingsContainer.querySelectorAll("[data-pick-color]").forEach((btn) => {
        btn.addEventListener("click", () => {
          applyThemeColor(btn.dataset.pickColor, true);
          showToast(`Tema ${THEME_PALETTES.find((x) => x.id === btn.dataset.pickColor)?.name} aplicado!`);
        });
      });
    }
  }

  // ==================== PROGRESSIVE LEVEL CURVE & ASCENSION MISSIONS ====================
  // Calibrada para ~330–370 XP/dia de uso consistente (hábitos + jogos + foco + diário):
  // Nível 2 (~3 dias), Nível 3 (~7 dias), Nível 4 (~14 dias), Nível 5 (~21 dias), Nível 6 (~30 dias)...
  const LEVEL_XP_TABLE = [
    0,      // Nível 1 (início)
    1000,   // Nível 2 (+1.000 · ~3 dias)
    2500,   // Nível 3 (+1.500 · ~7 dias)   -> Portal I
    5000,   // Nível 4 (+2.500 · ~14 dias)
    7800,   // Nível 5 (+2.800 · ~21 dias)  -> Portal II
    11200,  // Nível 6 (+3.400 · ~30 dias)
    15200,  // Nível 7 (+4.000 · ~42 dias)
    20000,  // Nível 8 (+4.800 · ~55 dias)  -> Portal III
    25600,  // Nível 9 (+5.600 · ~70 dias)
    32000,  // Nível 10 (+6.400 · ~90 dias) -> Portal IV
    39500,  // Nível 11 (+7.500 · ~110 dias)
    48000   // Nível 12 (+8.500 · ~135 dias) -> Portal V (depois: Elo Estrela infinito +10.000/nível!)
  ];

  const LEVEL_EST_DAYS = [
    "Início",
    "~3 dias",
    "~7 dias",
    "~14 dias",
    "~21 dias",
    "~30 dias",
    "~42 dias",
    "~55 dias",
    "~70 dias",
    "~90 dias",
    "~110 dias",
    "~135 dias"
  ];

  function xpRequiredForLevel(lvl) {
    const n = Math.max(1, Math.floor(Number(lvl) || 1));
    if (n <= LEVEL_XP_TABLE.length) return LEVEL_XP_TABLE[n - 1];
    return LEVEL_XP_TABLE[LEVEL_XP_TABLE.length - 1] + (n - LEVEL_XP_TABLE.length) * 10000;
  }

  function getEstimatedDaysLabelForLevel(lvl) {
    const n = Math.max(1, Math.floor(Number(lvl) || 1));
    if (n <= LEVEL_EST_DAYS.length) return LEVEL_EST_DAYS[n - 1];
    const extraStars = n - LEVEL_EST_DAYS.length;
    return `~${135 + extraStars * 28} dias`;
  }

  function getCurrentWeekStamp() {
    const d = new Date();
    const copy = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = copy.getUTCDay() || 7;
    copy.setUTCDate(copy.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(copy.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((copy - yearStart) / 86400000 + 1) / 7);
    return `${copy.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
  }

  function getLast7DateKeysSet() {
    const set = new Set();
    const now = new Date();
    for (let i = 0; i < 7; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const d = String(dt.getDate()).padStart(2, "0");
      set.add(`${y}-${m}-${d}`);
    }
    return set;
  }

  function ensureMissionProofsObj() {
    if (!state.xpMissionProofs || typeof state.xpMissionProofs !== "object") {
      state.xpMissionProofs = { learnings: [], quizzes: [], weeklyGoalsAchieved: [] };
    }
    if (!Array.isArray(state.xpMissionProofs.learnings)) state.xpMissionProofs.learnings = [];
    if (!Array.isArray(state.xpMissionProofs.quizzes)) state.xpMissionProofs.quizzes = [];
    if (!Array.isArray(state.xpMissionProofs.weeklyGoalsAchieved)) state.xpMissionProofs.weeklyGoalsAchieved = [];
    return state.xpMissionProofs;
  }

  function evaluateWeeklyGoalsProgress() {
    const proofs = ensureMissionProofsObj();
    const weekStamp = getCurrentWeekStamp();
    const last7 = getLast7DateKeysSet();
    const dg = state.dailyGoals || {};

    const studyGoal = Math.max(15, Number(state.weeklyStudyGoalMinutes) || (Number(dg.estudos) || 30) * 7);
    const studyCur = Math.round((state.weeklyMinutes || []).reduce((a, b) => a + (Number(b) || 0), 0));

    const readGoal = Math.max(15, Number(state.reading && state.reading.weeklyGoalMinutes) || (Number(dg.leitura) || 20) * 7);
    const readCur = Math.round(((state.reading && state.reading.weeklyMinutes) || []).reduce((a, b) => a + (Number(b) || 0), 0));

    const langProfiles = (state.languages && state.languages.profiles) || [];
    let bestLangCur = 0;
    let bestLangGoal = Math.max(15, (Number(dg.idiomas) || 20) * 7);
    let bestLangName = "Idiomas";
    let anyLangHit = false;
    langProfiles.forEach((p) => {
      if (!p) return;
      const g = Math.max(15, Number(p.weeklyGoalMinutes) || bestLangGoal);
      const c = Math.round((Array.isArray(p.weeklyMinutes) ? p.weeklyMinutes : []).reduce((a, b) => a + (Number(b) || 0), 0));
      if (c / g >= bestLangCur / Math.max(1, bestLangGoal)) {
        bestLangCur = c;
        bestLangGoal = g;
        bestLangName = p.name ? `Idiomas (${p.name})` : "Idiomas";
      }
      if (c >= g) anyLangHit = true;
    });

    const workoutGoal = Math.max(15, (Number(dg.exercicios) || 30) * 7);
    const workoutCur = Math.round(
      ((state.workouts && state.workouts.entries) || [])
        .filter((e) => e && last7.has(e.date))
        .reduce((s, e) => s + (Number(e.durationMin) || 30), 0)
    );

    const gamesGoal = Math.max(15, (Number(dg.jogos) || 15) * 7);
    const gamesSecWeek = ((state.gameStats && state.gameStats.history) || [])
      .filter((g) => g && last7.has(g.date))
      .reduce((s, g) => s + Math.max(30, Number(g.timeSec) || 60), 0);
    const gamesCur = Math.round(gamesSecWeek / 60);

    const areas = [
      { id: "estudos", label: "Estudos", cur: studyCur, goal: studyGoal, hit: studyCur >= studyGoal },
      { id: "leitura", label: "Leitura", cur: readCur, goal: readGoal, hit: readCur >= readGoal },
      { id: "idiomas", label: bestLangName, cur: bestLangCur, goal: bestLangGoal, hit: anyLangHit || bestLangCur >= bestLangGoal },
      { id: "exercicios", label: "Exercícios", cur: workoutCur, goal: workoutGoal, hit: workoutCur >= workoutGoal },
      { id: "jogos", label: "Jogos Cognitivos", cur: gamesCur, goal: gamesGoal, hit: gamesCur >= gamesGoal }
    ].map((a) => ({ ...a, pct: Math.min(100, Math.round((a.cur / Math.max(1, a.goal)) * 100)) }));

    // Persist newly achieved weekly goals so Monday rollover never erases earned progress
    let newlyRecorded = false;
    areas.forEach((a) => {
      if (a.hit) {
        const key = `${weekStamp}:${a.id}`;
        if (!proofs.weeklyGoalsAchieved.some((x) => x && x.key === key)) {
          proofs.weeklyGoalsAchieved.push({ key, area: a.label, weekStamp, date: todayKey() });
          newlyRecorded = true;
        }
      }
    });
    // Also check if any user-created yearly goal was completed
    ((state.yearlyGoals && state.yearlyGoals.current) || []).forEach((yg) => {
      if (yg && yg.done && yg.id) {
        const key = `yearly:${yg.id}`;
        if (!proofs.weeklyGoalsAchieved.some((x) => x && x.key === key)) {
          proofs.weeklyGoalsAchieved.push({ key, area: yg.title || "Meta anual", weekStamp, date: todayKey() });
          newlyRecorded = true;
        }
      }
    });
    if (newlyRecorded && typeof scheduleSave === "function") {
      scheduleSave();
    }

    const sortedByPct = areas.slice().sort((a, b) => b.pct - a.pct);
    const best = sortedByPct[0];
    const hitCount = proofs.weeklyGoalsAchieved.length;
    const hitHint = hitCount > 0
      ? `Conquistada(s): ${proofs.weeklyGoalsAchieved.slice(-2).map((x) => x.area).join(", ")}`
      : best
      ? `Mais próxima agora: ${best.label} (${best.cur}/${best.goal} min · ${best.pct}%)`
      : "Configure suas metas semanais em Perfil & Metas";

    return { areas, hitCount, hitHint };
  }

  function countActivityMetricsForMissions() {
    const habitDays = Object.entries((state.habits && state.habits.completions) || {}).filter(
      ([, arr]) => Array.isArray(arr) && arr.length > 0
    ).length;
    const totalHabitChecks = Object.values((state.habits && state.habits.completions) || {}).reduce(
      (s, arr) => s + (Array.isArray(arr) ? arr.length : 0),
      0
    );
    const gameWinsList = ((state.gameStats && state.gameStats.history) || []).filter((g) => g && g.won !== false);
    const gamesWon = gameWinsList.length;
    const distinctGamesWon = new Set(gameWinsList.map((g) => g.gameId).filter(Boolean)).size;
    const hardOrMedGamesWon = gameWinsList.filter((g) => {
      const d = String(g.difficulty || "").toLowerCase();
      return d.includes("méd") || d.includes("med") || d.includes("dif");
    }).length;
    const fastOrHardGamesWon = gameWinsList.filter((g) => {
      const d = String(g.difficulty || "").toLowerCase();
      const t = Number(g.timeSec) || 0;
      return d.includes("dif") || (t > 0 && t <= 90);
    }).length;

    const journalDays = Object.values((state.journal && state.journal.entries) || {}).filter(
      (e) => e && ((e.title || "").trim() || (e.body || "").trim() || (e.highlight || "").trim())
    ).length;
    const notebooksCount = (state.notebooks || []).length;
    const typingCount = ((state.typing && state.typing.sessions) || []).length;
    const readSessions = ((state.reading && state.reading.sessions) || []).length;
    const readMins = ((state.reading && state.reading.weeklyMinutes) || []).reduce((a, b) => a + (Number(b) || 0), 0);
    const studyMins = (state.weeklyMinutes || []).reduce((a, b) => a + (Number(b) || 0), 0);
    const booksFinished = ((state.reading && state.reading.books) || []).filter((b) => b.status === "concluido").length;
    const langSessions = ((state.languages && state.languages.profiles) || []).reduce(
      (s, p) => s + ((p && Array.isArray(p.sessionHistory) ? p.sessionHistory.length : 0)),
      0
    );
    const langMins = ((state.languages && state.languages.profiles) || []).reduce(
      (s, p) => s + ((p && Array.isArray(p.weeklyMinutes) ? p.weeklyMinutes.reduce((a, b) => a + (Number(b) || 0), 0) : 0)),
      0
    );
    const weeklyGoals = evaluateWeeklyGoalsProgress();
    const proofs = ensureMissionProofsObj();

    return {
      habitDays,
      totalHabitChecks,
      gamesWon,
      distinctGamesWon,
      hardOrMedGamesWon,
      fastOrHardGamesWon,
      journalDays,
      notebooksCount,
      typingCount,
      readSessions,
      readMins,
      studyMins,
      totalFocusMins: Math.round(readMins + studyMins + langMins),
      booksFinished,
      langSessions,
      weeklyGoalsHit: weeklyGoals.hitCount,
      weeklyGoalsHint: weeklyGoals.hitHint,
      learningsProofs: proofs.learnings,
      quizzesProofs: proofs.quizzes
    };
  }

  function getPortalLearningProof(m, portalLevel) {
    const list = m.learningsProofs || [];
    return list.find((x) => x && Number(x.portalLevel) === Number(portalLevel)) || null;
  }

  function getPortalQuizProof(m, portalLevel, minScore) {
    const list = m.quizzesProofs || [];
    return (
      list.find((x) => x && Number(x.portalLevel) === Number(portalLevel) && x.passed && Number(x.score) >= minScore) ||
      null
    );
  }

  function buildAscensionMission(portalLevel) {
    const capXp = xpRequiredForLevel(portalLevel + 1);
    const m = countActivityMetricsForMissions();

    const makeLearningsReq = (lv, labelText) => {
      const proof = getPortalLearningProof(m, lv);
      return {
        label: labelText || "Falar ou escrever 3 coisas que você aprendeu",
        cur: proof ? 1 : 0,
        target: 1,
        unit: "desafio",
        sub: proof
          ? `✓ Registrado em ${proof.date}: "${(proof.items && proof.items[0] ? proof.items[0] : "").slice(0, 55)}..."`
          : "Use o microfone ou escreva 3 aprendizados reais — vale +40 XP!",
        action: { type: "learnings", portalLevel: lv, label: proof ? "Rever / Editar" : "🎙️ Responder agora" }
      };
    };

    const makeQuizReq = (lv, minScore = 3) => {
      const proof = getPortalQuizProof(m, lv, minScore);
      return {
        label: `Quiz Relâmpago (3 min): acertar ${minScore}/5 perguntas de um Caderno seu`,
        cur: proof ? 1 : 0,
        target: 1,
        unit: "quiz",
        sub: proof
          ? `✓ Aprovada (${proof.score}/${proof.total}) em "${proof.notebookTitle}" · ${fmtGameSec(proof.timeSec || 0)}`
          : "5 perguntas geradas na hora do seu caderno, com cronômetro de 3 min sem pausa!",
        action: { type: "quiz", portalLevel: lv, minScore, label: proof ? "Jogar outro Quiz" : "⏱️ Iniciar Quiz (3 min)" }
      };
    };

    if (portalLevel === 3) {
      return {
        id: "portal_3",
        portalLevel: 3,
        capXp,
        badgeEmoji: "🔥",
        badgeTitle: "Chama da Constância",
        title: "Portal do Nível 3 · Chama da Constância",
        desc: "Desafie sua mente nos jogos, bata sua primeira meta semanal e conte 3 aprendizados para conquistar sua primeira insígnia!",
        reqs: [
          {
            label: "Vencer 3 partidas em Jogos Cognitivos",
            cur: m.gamesWon,
            target: 3,
            unit: "vitórias",
            sub: `${m.distinctGamesWon} jogo(s) diferente(s) vencido(s) até agora`,
            action: { type: "nav", target: "jogos", label: "🎮 Ir aos Jogos" }
          },
          makeLearningsReq(3, "Falar ou escrever 3 coisas que você aprendeu"),
          {
            label: "Atingir 1 meta semanal criada por você",
            cur: m.weeklyGoalsHit,
            target: 1,
            unit: "meta",
            sub: m.weeklyGoalsHint,
            action: { type: "nav", target: "configuracoes", label: "🎯 Ver Metas" }
          },
          {
            label: "Manter constância em 3 dias de hábitos",
            cur: m.habitDays,
            target: 3,
            unit: "dias",
            action: { type: "nav", target: "habitos", label: "Hábitos →" }
          }
        ]
      };
    }
    if (portalLevel === 5) {
      return {
        id: "portal_5",
        portalLevel: 5,
        capXp,
        badgeEmoji: "📚",
        badgeTitle: "Mente Polímata",
        title: "Portal do Nível 5 · Mente Polímata",
        desc: "Mostre domínio real: vença jogos variados, atinja uma meta semanal, compartilhe 3 aprendizados e passe no Quiz Relâmpago de 3 minutos!",
        reqs: [
          {
            label: "Vencer 3 jogos cognitivos diferentes (Palavra, Conexões, Sudoku, Cruzadinha...)",
            cur: m.distinctGamesWon,
            target: 3,
            unit: "jogos",
            sub: `${m.gamesWon} vitória(s) totais · ${m.distinctGamesWon} tipo(s) diferente(s)`,
            action: { type: "nav", target: "jogos", label: "🎮 Ir aos Jogos" }
          },
          {
            label: "Atingir 1 meta semanal que você criou",
            cur: m.weeklyGoalsHit,
            target: 1,
            unit: "meta",
            sub: m.weeklyGoalsHint,
            action: { type: "nav", target: "configuracoes", label: "🎯 Ver Metas" }
          },
          makeLearningsReq(5, "Falar ou escrever 3 coisas que você aprendeu recentemente"),
          makeQuizReq(5, 3)
        ]
      };
    }
    if (portalLevel === 8) {
      return {
        id: "portal_8",
        portalLevel: 8,
        capXp,
        badgeEmoji: "⏳",
        badgeTitle: "Guardiã do Foco",
        title: "Portal do Nível 8 · Guardiã do Foco",
        desc: "Eleve o nível nos jogos (Médio/Difícil), bata 2 metas semanais, registre novos aprendizados e vença mais um Quiz de 3 minutos!",
        reqs: [
          {
            label: "Vencer 3 partidas de jogos no nível Médio ou Difícil",
            cur: m.hardOrMedGamesWon,
            target: 3,
            unit: "vitórias",
            action: { type: "nav", target: "jogos", label: "🎮 Ir aos Jogos" }
          },
          {
            label: "Atingir 2 metas semanais criadas por você",
            cur: m.weeklyGoalsHit,
            target: 2,
            unit: "metas",
            sub: m.weeklyGoalsHint,
            action: { type: "nav", target: "configuracoes", label: "🎯 Ver Metas" }
          },
          makeLearningsReq(8, "Falar ou escrever 3 novos aprendizados (Nível 8)"),
          makeQuizReq(8, 3),
          {
            label: "Acumular 90 min de foco (estudos, leitura ou idiomas)",
            cur: m.totalFocusMins,
            target: 90,
            unit: "min"
          }
        ]
      };
    }
    if (portalLevel === 10) {
      return {
        id: "portal_10",
        portalLevel: 10,
        capXp,
        badgeEmoji: "🔮",
        badgeTitle: "Alquimista Mental",
        title: "Portal do Nível 10 · Alquimista Mental",
        desc: "Prove agilidade mental nos jogos, domine 3 metas semanais e tire nota alta (4/5) no Quiz Relâmpago dos seus cadernos!",
        reqs: [
          {
            label: "Vencer 5 jogos cognitivos diferentes",
            cur: m.distinctGamesWon,
            target: 5,
            unit: "jogos",
            action: { type: "nav", target: "jogos", label: "🎮 Ir aos Jogos" }
          },
          {
            label: "Vencer 2 partidas rápidas (≤ 90s) ou na dificuldade Difícil",
            cur: m.fastOrHardGamesWon,
            target: 2,
            unit: "desafios",
            action: { type: "nav", target: "jogos", label: "🎮 Ir aos Jogos" }
          },
          {
            label: "Atingir 3 metas semanais criadas por você",
            cur: m.weeklyGoalsHit,
            target: 3,
            unit: "metas",
            sub: m.weeklyGoalsHint,
            action: { type: "nav", target: "configuracoes", label: "🎯 Ver Metas" }
          },
          makeLearningsReq(10, "Falar ou escrever 3 aprendizados profundos (Nível 10)"),
          makeQuizReq(10, 4)
        ]
      };
    }
    if (portalLevel === 12) {
      return {
        id: "portal_12",
        portalLevel: 12,
        capXp,
        badgeEmoji: "👑",
        badgeTitle: "Coroa Lendária",
        title: "Portal do Nível 12 · Coroa Lendária",
        desc: "Conquiste a Coroa Lendária vencendo desafios cognitivos avançados, batendo suas metas e brilhando no Quiz de 3 minutos!",
        reqs: [
          {
            label: "Vencer 15 partidas de Jogos Cognitivos",
            cur: m.gamesWon,
            target: 15,
            unit: "vitórias",
            action: { type: "nav", target: "jogos", label: "🎮 Ir aos Jogos" }
          },
          {
            label: "Vencer 5 jogos no nível Médio ou Difícil",
            cur: m.hardOrMedGamesWon,
            target: 5,
            unit: "vitórias",
            action: { type: "nav", target: "jogos", label: "🎮 Ir aos Jogos" }
          },
          {
            label: "Atingir 4 metas semanais criadas por você",
            cur: m.weeklyGoalsHit,
            target: 4,
            unit: "metas",
            sub: m.weeklyGoalsHint,
            action: { type: "nav", target: "configuracoes", label: "🎯 Ver Metas" }
          },
          makeLearningsReq(12, "Falar ou escrever 3 aprendizados marcantes (Nível 12)"),
          makeQuizReq(12, 4)
        ]
      };
    }
    // Infinite Prestige Portals: 15, 20, 25, 30...
    const starTier = Math.max(1, Math.floor((portalLevel - 10) / 5));
    return {
      id: `portal_${portalLevel}`,
      portalLevel,
      capXp,
      badgeEmoji: "✨",
      badgeTitle: `Estrela Ascendente ${starTier}`,
      title: `Portal do Nível ${portalLevel} · Estrela Ascendente ${starTier}`,
      desc: `Desafio de prestígio para desbloquear o Nível ${portalLevel + 1}+ na trilha infinita!`,
      reqs: [
        {
          label: `Vencer ${15 + starTier * 5} partidas de Jogos Cognitivos`,
          cur: m.gamesWon,
          target: 15 + starTier * 5,
          unit: "vitórias",
          action: { type: "nav", target: "jogos", label: "🎮 Ir aos Jogos" }
        },
        {
          label: `Atingir ${4 + starTier} metas semanais criadas por você`,
          cur: m.weeklyGoalsHit,
          target: 4 + starTier,
          unit: "metas",
          sub: m.weeklyGoalsHint,
          action: { type: "nav", target: "configuracoes", label: "🎯 Ver Metas" }
        },
        makeLearningsReq(portalLevel, `Falar ou escrever 3 novos aprendizados (Nível ${portalLevel})`),
        makeQuizReq(portalLevel, 4)
      ]
    };
  }

  const FIXED_PORTAL_LEVELS = [3, 5, 8, 10, 12];

  function getNextUncompletedPortal() {
    const doneIds = new Set((state.xpCompletedMissions || []).map((x) => (typeof x === "string" ? x : x.id)));
    for (const lv of FIXED_PORTAL_LEVELS) {
      if (!doneIds.has(`portal_${lv}`)) return buildAscensionMission(lv);
    }
    for (let lv = 15; lv <= 200; lv += 5) {
      if (!doneIds.has(`portal_${lv}`)) return buildAscensionMission(lv);
    }
    return buildAscensionMission(200);
  }

  function computeLevelProgress(xpTotalRaw = null) {
    const xpTotal = Math.max(0, Number(xpTotalRaw ?? state.xp) || 0);
    const activePortal = getNextUncompletedPortal();
    // Calculate raw level from XP curve
    let level = 1;
    while (xpTotal >= xpRequiredForLevel(level + 1) && level < 200) {
      level++;
    }
    // If XP reached or passed the active uncompleted portal's cap, lock level at portalLevel!
    const isGateLocked = xpTotal >= activePortal.capXp;
    if (isGateLocked && level > activePortal.portalLevel) {
      level = activePortal.portalLevel;
    }
    const curBase = xpRequiredForLevel(level);
    const nextTarget = xpRequiredForLevel(level + 1);
    const levelSpan = Math.max(1, nextTarget - curBase);
    const xpInLevel = Math.min(levelSpan, Math.max(0, xpTotal - curBase));
    const pctNext = Math.min(100, Math.round((xpInLevel / levelSpan) * 100));
    const missingNext = Math.max(0, nextTarget - xpTotal);
    return { level, curBase, nextTarget, levelSpan, xpInLevel, pctNext, missingNext, activePortal, isGateLocked };
  }

  function getXpSpent() {
    return (state.xpRedemptions || []).reduce((acc, r) => acc + (Number(r.cost) || 0), 0);
  }

  function getXpAvailable() {
    return Math.max(0, (state.xp || 0) - getXpSpent());
  }

  let lastXpGateToastAt = 0;

  function addXP(points, minutes, reason = "") {
    const pts = Math.max(0, Math.round(Number(points) || 0));
    const mins = Number(minutes) || 0;
    if (pts > 0) {
      const portal = getNextUncompletedPortal();
      const curXp = Number(state.xp || 0);
      if (curXp >= portal.capXp) {
        const nowTs = Date.now();
        if (nowTs - lastXpGateToastAt > 5000) {
          lastXpGateToastAt = nowTs;
          showToast(`🔒 XP pausado no Portal do Nível ${portal.portalLevel}! Complete a missão em XP & Recompensas para continuar subindo.`);
        }
      } else {
        const nextXp = Math.min(portal.capXp, curXp + pts);
        const actuallyAdded = nextXp - curXp;
        state.xp = nextXp;
        if (actuallyAdded > 0) {
          if (!Array.isArray(state.xpLog)) state.xpLog = [];
          state.xpLog.unshift({
            id: "xpl_" + uid(),
            points: actuallyAdded,
            reason: reason || (mins > 0 ? `Foco (${formatMinutesExact(mins)})` : "Atividade concluída"),
            date: todayKey(),
            time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
          });
          state.xpLog = state.xpLog.slice(0, 60);
        }
        if (nextXp >= portal.capXp) {
          showToast(`✨ Você chegou ao Portal do Nível ${portal.portalLevel}! Conclua a missão em XP & Recompensas para ganhar a insígnia ${portal.badgeEmoji}`);
        }
      }
    }
    if (mins > 0) {
      if (!state.studyMinutesByDate || typeof state.studyMinutesByDate !== "object") state.studyMinutesByDate = {};
      addMinutesToDateMap(state.studyMinutesByDate, mins, todayKey());
      syncWeeklyArrayFromDateMap(state.weeklyMinutes, state.studyMinutesByDate);
      state.todayMinutes = +(Number(state.studyMinutesByDate[todayKey()]) || 0).toFixed(4);
    }
    scheduleSave();
    renderHeaderAndDashboard();
    if (activeView === "xp" && typeof renderXPView === "function") renderXPView();
  }

  let activeShelfTab = "lendo"; // lendo | biblioteca | fila
  let activeBooksSort = "recent"; // recent | rating | favorites
  let activeJournalDate = todayKey();
  let selectedHeatmapDate = todayKey();
  let journalPromptOffset = 0;
  let journalQuoteOffset = 0;
  let activeSkinTab = "all"; // all | manha | noite
  let pendingSkinUpload = null;
  let activeHobbyNotebookId = null;
  let gcalRangeDays = 7;
  let gcalEventsCache = [];
  let gcalLoading = false;
  let pendingUploadedCoverDataUrl = "";
  let oralRecorder = null;
  let oralChunks = [];
  let lastOralEval = null;

  function getGreetingTitle() {
    const name = (state.userName || "").trim();
    if (!name) return "Seu momento cognitivo";
    const h = new Date().getHours();
    const part = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
    return `${part}, ${name}`;
  }

  // ==================== NAVIGATION ====================
  const VIEW_META = {
    "visao-geral": { title: () => getGreetingTitle(), subtitle: () => new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) },
    "habitos": { title: () => "Hábitos Cognitivos", subtitle: () => "Integrado automaticamente às suas atividades diárias no Re-Brain." },
    "temas": { title: () => "Temas & Oratória", subtitle: () => "Em Pauta + Unprompted + seus temas de aprofundamento, com voz integrada." },
    "cadernos": { title: () => "Cadernos de Estudo", subtitle: () => "Anote o que aprendeu, salve links, grave em voz e organize com IA." },
    "diario": { title: () => "Diário & Reflexões", subtitle: () => "Um espaço calmo para registrar seu dia, ideias e responder à sugestão diária." },
    "agenda": { title: () => "Agenda (Google Calendar)", subtitle: () => "Visualize seus compromissos reais e agende blocos de estudo direto na sua Google Agenda." },
    "idiomas": { title: () => "Idiomas", subtitle: () => "Múltiplos idiomas, testes CEFR, flashcards e prática oral avaliada por IA." },
    "leitura": { title: () => "Leitura & Biblioteca", subtitle: () => "Tempo de leitura, capas, estrelas, ranking e biblioteca de livros lidos." },
    "digitacao": { title: () => "Digitação & VocaType", subtitle: () => "Prática consciente de velocidade, precisão e vocabulário." },
    "jogos": { title: () => "Hub de Jogos", subtitle: () => "Pausa consciente para estimular semântica, lógica e atenção." },
    "biblia": { title: () => "Bíblia & Devocional", subtitle: () => "Registre capítulos, versículos lidos e suas reflexões devocionais." },
    "exercicios": { title: () => "Exercícios", subtitle: () => "Acompanhe seus treinos, duração e constância integrada aos hábitos." },
    "skincare": { title: () => "Skincare", subtitle: () => "Rotina da manhã e da noite com produtos, fotos e composição." },
    "hobbies": { title: () => "Hobbies & Criatividade", subtitle: () => "Canto, Tarot e seus projetos pessoais — com cadernos, áudios, fotos e links." },
    "xp": { title: () => "XP, Níveis & Recompensas", subtitle: () => "Acompanhe sua evolução, entenda cada nível e troque seu XP por mimos pessoais." },
    "insights": { title: () => "Mapa Obsidian, Coach IA & Terapia", subtitle: () => "Visualize suas conexões mentais, personalize o menu lateral e gere seu relatório emocional." },
    "admin": { title: () => "Painel Administrativo", subtitle: () => "Saúde das APIs, uso de armazenamento, relatos de bugs e links operacionais do Re-Brain." },
    "financeiro": { title: () => "Registro Financeiro", subtitle: () => "Espaço reservado para seu futuro controle financeiro." },
    "configuracoes": { title: () => "Configurações", subtitle: () => "Perfil, metas diárias e semanais, tema, voz, IA e armazenamento." }
  };

  let lastViewEnterMs = Date.now();
  let lastTrackedView = "visao-geral";

  function trackScreenTransition(nextView) {
    try {
      const now = Date.now();
      const elapsedSec = Math.min(1800, Math.max(0, Math.round((now - lastViewEnterMs) / 1000)));
      if (!state.usageStats || typeof state.usageStats !== "object") {
        state.usageStats = { viewsByScreen: {}, secondsByScreen: {}, transitions: [], totalSessions: 0, lastActiveDate: "" };
      }
      if (!state.usageStats.viewsByScreen) state.usageStats.viewsByScreen = {};
      if (!state.usageStats.secondsByScreen) state.usageStats.secondsByScreen = {};
      if (!Array.isArray(state.usageStats.transitions)) state.usageStats.transitions = [];

      if (lastTrackedView && elapsedSec >= 2) {
        state.usageStats.secondsByScreen[lastTrackedView] =
          (Number(state.usageStats.secondsByScreen[lastTrackedView]) || 0) + elapsedSec;
      }
      state.usageStats.viewsByScreen[nextView] = (Number(state.usageStats.viewsByScreen[nextView]) || 0) + 1;

      const tk = todayKey();
      if (state.usageStats.lastActiveDate !== tk) {
        state.usageStats.lastActiveDate = tk;
        state.usageStats.totalSessions = (Number(state.usageStats.totalSessions) || 0) + 1;
      }
      if (lastTrackedView && lastTrackedView !== nextView) {
        state.usageStats.transitions.unshift({ from: lastTrackedView, to: nextView, date: tk });
        state.usageStats.transitions = state.usageStats.transitions.slice(0, 120);
      }

      lastTrackedView = nextView;
      lastViewEnterMs = now;
      if (window.posthog && typeof window.posthog.capture === "function") {
        window.posthog.capture("screen_view", { screen: nextView, prev_screen: lastTrackedView });
      }
    } catch {
      // Telemetry must never break navigation
    }
  }

  function navigateTo(view, opts = {}) {
    trackScreenTransition(view);
    activeView = view;
    document.querySelectorAll(".app-view").forEach((el) => el.classList.add("hidden"));
    const target = document.getElementById(`view-${view}`);
    if (target) target.classList.remove("hidden");

    // Sidebar active highlight
    document.querySelectorAll(".nav-item").forEach((btn) => {
      const isCurrent = btn.dataset.nav === view;
      btn.classList.toggle("bg-light-primary-container", isCurrent);
      btn.classList.toggle("dark:bg-dark-primary-container", isCurrent);
      btn.classList.toggle("text-light-on-primary-container", isCurrent);
      btn.classList.toggle("dark:text-dark-on-primary-container", isCurrent);
      btn.classList.toggle("text-light-on-surface-variant", !isCurrent);
      btn.classList.toggle("dark:text-dark-on-surface-variant", !isCurrent);
      btn.classList.toggle("hover:bg-light-surface-container", !isCurrent);
      btn.classList.toggle("dark:hover:bg-dark-surface-container", !isCurrent);
    });

    // Mobile bottom bar active highlight
    const mobileQuickViews = new Set(["visao-geral", "habitos", "diario", "cadernos"]);
    document.querySelectorAll("#mobile-bottom-nav .mobile-nav-btn[data-nav]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.nav === view);
    });
    const moreBtn = document.getElementById("mobile-bottom-menu-btn");
    if (moreBtn) {
      moreBtn.classList.toggle("is-active", !mobileQuickViews.has(view));
    }

    const meta = VIEW_META[view] || VIEW_META["visao-geral"];
    document.getElementById("page-title").textContent = typeof meta.title === "function" ? meta.title() : meta.title;
    const sub = meta.subtitle();
    document.getElementById("page-subtitle").textContent = sub.charAt(0).toUpperCase() + sub.slice(1);

    if (view === "jogos" && opts.gameTab) {
      setGameSubtab(opts.gameTab);
    }
    if (view === "habitos") {
      renderHabits();
    }
    if (view === "cadernos") {
      renderNotebooksView();
    }
    if (view === "diario") {
      renderJournal();
    }
    if (view === "leitura") {
      renderReading();
    }
    if (view === "biblia") {
      renderBible();
    }
    if (view === "exercicios") {
      renderWorkouts();
    }
    if (view === "skincare") {
      renderSkincare();
    }
    if (view === "hobbies") {
      renderHobbies();
    }
    if (view === "agenda") {
      renderAgendaView();
    }
    if (view === "xp" && typeof renderXPView === "function") {
      renderXPView();
    }
    if (view === "insights" && typeof renderInsightsView === "function") {
      renderInsightsView(opts.subtab);
    }
    if (view === "admin" && typeof renderAdminView === "function") {
      renderAdminView();
    }
    if (view === "configuracoes") {
      renderProfileGoalsForm();
    }
    if (view === "digitacao") {
      refreshTypingLessonSelect();
      renderTypingHistory();
    }

    // Close mobile sidebar
    setMobileSidebar(false);
  }

  function setMobileSidebar(open) {
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    if (!sidebar || !backdrop) return;
    sidebar.classList.toggle("-translate-x-full", !open);
    backdrop.classList.toggle("hidden", !open);
  }

  function computeHabitStreak() {
    const completions = (state.habits && state.habits.completions) || {};
    let streak = 0;
    const now = new Date();
    for (let i = 0; i < 365; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if ((completions[k] || []).length > 0) {
        streak++;
      } else if (i > 0) {
        break;
      }
    }
    return streak;
  }

  // ==================== DASHBOARD (VISÃO GERAL) ====================
  function renderHeaderAndDashboard() {
    const xpTotal = state.xp || 0;
    const xpAvail = getXpAvailable();
    const xpFmt = xpTotal.toLocaleString("pt-BR") + " XP";
    const xpAvailFmt = `Saldo: ${xpAvail.toLocaleString("pt-BR")} XP`;
    const lvlInfo = computeLevelProgress(xpTotal);
    const level = lvlInfo.level;
    const levelLabel = lvlInfo.isGateLocked ? `Nível ${level} 🔒` : `Nível ${level}`;
    const studySeries = syncWeeklyArrayFromDateMap(state.weeklyMinutes, state.studyMinutesByDate || {});
    state.todayMinutes = +(Number((state.studyMinutesByDate || {})[todayKey()]) || 0).toFixed(4);
    const totalWeekMins = studySeries.reduce((a, d) => a + d.minutes, 0);
    const todayGames = (state.gamesCompletedByDate[todayKey()] || []).length;
    const realStreak = computeHabitStreak();

    document.getElementById("header-xp").textContent = xpFmt;
    document.getElementById("kpi-xp").textContent = xpFmt;
    document.getElementById("kpi-level").textContent = levelLabel;
    document.getElementById("kpi-streak").textContent = `${realStreak} ${realStreak === 1 ? "dia" : "dias"}`;
    document.getElementById("kpi-sessions").textContent = String(state.sessionsCompleted || 0);
    document.getElementById("kpi-notebooks-sub").textContent = `${state.notebooks.length} cadernos`;
    document.getElementById("kpi-study-time").textContent = formatMinutesExact(totalWeekMins, true);
    const studyGoalEl = document.getElementById("kpi-study-goal-label");
    const wkStudyGoal = state.weeklyStudyGoalMinutes || 210;
    if (studyGoalEl) studyGoalEl.textContent = `Meta: ${wkStudyGoal} min`;
    document.getElementById("weekly-minutes-label").textContent = `${formatMinutesExact(totalWeekMins, true)} / ${wkStudyGoal} min registrados esta semana`;
    const homeStudyBar = document.getElementById("home-study-goal-bar");
    if (homeStudyBar) homeStudyBar.style.width = `${Math.min(100, Math.round((totalWeekMins / wkStudyGoal) * 100))}%`;
    if (activeView === "visao-geral") {
      document.getElementById("page-title").textContent = getGreetingTitle();
    }

    document.getElementById("sidebar-nb-count").textContent = String(state.notebooks.length);
    document.getElementById("pillar-nb-count").textContent = `${state.notebooks.length} notas`;
    document.getElementById("pillar-games-today").textContent = `${todayGames}/10 hoje`;
    document.getElementById("pillar-wpm").textContent = state.typing.bestWpm ? `${state.typing.bestWpm} PPM` : "— PPM";

    const goalPct = Math.min(100, Math.round(((state.todayMinutes || 0) / (state.dailyGoalMinutes || 20)) * 100));
    document.getElementById("sidebar-goal-pct").textContent = `${goalPct}%`;
    document.getElementById("sidebar-goal-text").textContent = `${formatMinutesExact(state.todayMinutes || 0, true)} / ${state.dailyGoalMinutes || 20} min hoje`;
    const sideXp = document.getElementById("sidebar-xp-text");
    const sideLvl = document.getElementById("sidebar-level-badge");
    const sideAvailPill = document.getElementById("sidebar-xp-avail-pill");
    if (sideXp) sideXp.textContent = xpFmt;
    if (sideLvl) sideLvl.textContent = levelLabel;
    if (sideAvailPill) sideAvailPill.textContent = xpAvailFmt;

    // Weekly SVG chart (driven by real 7-day habit completion %)
    const last7 = lastNDaysKeys(7);
    const habitItems = (state.habits && state.habits.items) || [];
    const completions = (state.habits && state.habits.completions) || {};
    const vals = last7.map((d) => {
      if (!habitItems.length) return 0;
      const done = (completions[d.key] || []).filter((id) => habitItems.some((h) => h.id === id)).length;
      return Math.round((done / habitItems.length) * 100);
    });
    const xs = [40, 145, 250, 355, 460, 565, 670];
    const ys = vals.map((v) => Math.round(110 - Math.min(100, Math.max(0, v)) * 0.88));
    const pts = xs.map((x, i) => `${x},${ys[i]}`).join(" ");
    document.getElementById("weekly-line").setAttribute("points", pts);
    document.getElementById("weekly-area").setAttribute("points", `${pts} 670,110 40,110`);

    const dots = document.getElementById("weekly-dots");
    dots.innerHTML = xs
      .map((x, i) => {
        const isLast = i === xs.length - 1;
        return `<circle cx="${x}" cy="${ys[i]}" r="${isLast ? 5.5 : 4.5}" class="${
          isLast
            ? "fill-vibrant-rose dark:fill-soft-neon-pink stroke-light-surface dark:stroke-dark-surface"
            : "fill-light-surface dark:fill-dark-surface stroke-vibrant-rose dark:stroke-soft-neon-pink"
        }" stroke-width="${isLast ? 2 : 2.5}"></circle>`;
      })
      .join("");

    document.getElementById("weekly-axis").innerHTML = last7
      .map((d, i) => {
        const highlight = d.isToday ? "text-light-primary dark:text-soft-neon-pink" : "text-light-on-surface-variant dark:text-dark-on-surface-variant";
        return `<div class="flex flex-col items-center">
          <span class="font-label text-label-sm ${highlight}">${d.shortDay}</span>
          <span class="font-mono text-mono-sm ${d.isToday ? "text-light-primary dark:text-soft-neon-pink" : ""} tabular-nums">${vals[i]}%</span>
        </div>`;
      })
      .join("");

    // Routine checklist
    renderRoutine();

    // Home language summary (active language + quick switcher pills)
    const profiles = (state.languages && state.languages.profiles) || [];
    const activeLang = getActiveLanguage();
    const skillEntries = Object.entries(activeLang.skills || {});
    const avgLang = skillEntries.length
      ? Math.round(skillEntries.reduce((acc, [, v]) => acc + Number(v), 0) / skillEntries.length)
      : 0;
    const allNames = profiles.map((p) => p.name).join(" · ");
    const langSub = document.getElementById("home-lang-subtitle");
    if (langSub) langSub.textContent = `${allNames} · Flashcards`;
    document.getElementById("home-lang-badge").textContent = `${activeLang.name} ${activeLang.level} · ${avgLang}%`;
    document.getElementById("home-lang-bar").style.width = `${avgLang}%`;
    document.getElementById("pillar-lang-pct").textContent = `${avgLang}%`;

    const homeLangPills = document.getElementById("home-lang-pills");
    if (homeLangPills) {
      homeLangPills.innerHTML = profiles
        .map((p) => {
          const pSkills = Object.values(p.skills || {});
          const pAvg = pSkills.length ? Math.round(pSkills.reduce((a, v) => a + Number(v), 0) / pSkills.length) : 0;
          const isCur = p.id === activeLang.id;
          return `<button type="button" data-home-lang="${p.id}" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-label-sm border transition-colors cursor-pointer ${
            isCur
              ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent"
              : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-vibrant-rose/60"
          }">
            <span>${escapeHtml(p.name)}</span>
            <span class="font-mono text-[11px] opacity-85">${escapeHtml(p.level)} · ${pAvg}%</span>
          </button>`;
        })
        .join("");

      homeLangPills.querySelectorAll("[data-home-lang]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.languages.activeLanguageId = btn.dataset.homeLang;
          scheduleSave();
          renderHeaderAndDashboard();
          renderLanguagesView();
        });
      });
    }

    document.getElementById("home-lang-skills").innerHTML = skillEntries
      .map(
        ([name, val]) => `
        <div class="flex flex-col gap-1">
          <div class="flex items-center justify-between">
            <span class="font-label text-label-sm">${escapeHtml(name)}</span>
            <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${val}%</span>
          </div>
          <div class="w-full h-2 rounded-full bg-light-primary-container dark:bg-dark-surface-container overflow-hidden">
            <div class="h-full rounded-full bg-vibrant-rose dark:bg-soft-neon-pink" style="width:${val}%"></div>
          </div>
        </div>`
      )
      .join("");

    // 7-day study bar chart (rolling real last 7 days)
    const sevenBarsEl = document.getElementById("seven-day-bars");
    if (sevenBarsEl) {
      sevenBarsEl.innerHTML = renderSevenDayBarsHtml(studySeries, { minMax: 45, showValues: false });
    }

    // Keep reading summary, daily focus, agenda preview & weekly habits overview synced on Visão Geral
    renderReading();
    renderHomeDailyFocus();
    renderHomeAgendaPreview();
    renderHomeWeeklyHabitsOverview();
  }

  // ==================== HÁBITOS (AUTO-INTEGRADO ÀS PRÁTICAS) ====================
  function lastNDaysKeys(n) {
    const res = [];
    const now = new Date();
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const shortDay = d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
      const dayNum = String(d.getDate()).padStart(2, "0");
      res.push({ key, shortDay: shortDay.charAt(0).toUpperCase() + shortDay.slice(1, 3), dayNum, isToday: i === 0 });
    }
    return res;
  }

  function completeHabitAuto(autoKey, detail) {
    if (!state.habits || !Array.isArray(state.habits.items)) {
      state.habits = createDefaultState().habits;
    }
    const habit = state.habits.items.find((h) => h.autoKey === autoKey);
    if (!habit) return;

    const today = todayKey();
    state.habits.completions = state.habits.completions || {};
    state.habits.completions[today] = state.habits.completions[today] || [];
    const alreadyDone = state.habits.completions[today].includes(habit.id);

    if (!alreadyDone) {
      state.habits.completions[today].push(habit.id);
    }
    if (state.habits.skips && state.habits.skips[today] && state.habits.skips[today][habit.id]) {
      delete state.habits.skips[today][habit.id];
    }

    state.habits.activityLog = state.habits.activityLog || [];
    const alreadyLoggedToday = state.habits.activityLog.some(
      (item) => item && item.date === today && item.habitName === habit.name
    );
    if (!alreadyLoggedToday) {
      const nowTime = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      state.habits.activityLog.unshift({
        date: today,
        time: nowTime,
        habitName: habit.name,
        detail: detail || "Atividade concluída no rebrain"
      });
      state.habits.activityLog = state.habits.activityLog.slice(0, 80);
    }

    scheduleSave();
    renderHabits();
    renderRoutine();
    renderHomeWeeklyHabitsOverview();
    renderJournalWeeklyReview();
    if (gcalEventsCache.length) renderGcalEventsList();

    if (!alreadyDone) {
      showToast(`Hábito "${habit.name}" marcado automaticamente ✓`);
    }
  }

  function toggleHabitDay(habitId, dateKey) {
    if (!state.habits) state.habits = createDefaultState().habits;
    state.habits.completions = state.habits.completions || {};
    state.habits.completions[dateKey] = state.habits.completions[dateKey] || [];
    const arr = state.habits.completions[dateKey];
    const idx = arr.indexOf(habitId);
    const nowDone = idx < 0;
    if (idx >= 0) {
      arr.splice(idx, 1);
    } else {
      arr.push(habitId);
      if (state.habits.skips && state.habits.skips[dateKey] && state.habits.skips[dateKey][habitId]) {
        delete state.habits.skips[dateKey][habitId];
      }
      if (dateKey === todayKey()) addXP(15, 0);
    }
    // Sync Skincare Manhã / Noite bidirectionally with the Skincare tab
    const habitObj = (state.habits.items || []).find((h) => h.id === habitId);
    if (habitObj && (habitObj.autoKey === "skincare_am" || habitObj.autoKey === "skincare_pm")) {
      if (!state.skincare) state.skincare = { products: [], logsByDate: {} };
      if (!state.skincare.logsByDate) state.skincare.logsByDate = {};
      const cur = state.skincare.logsByDate[dateKey] || { manha: false, noite: false };
      cur[habitObj.autoKey === "skincare_am" ? "manha" : "noite"] = nowDone;
      state.skincare.logsByDate[dateKey] = cur;
      renderSkincare();
    }
    scheduleSave();
    renderHabits();
    renderRoutine();
    renderHomeWeeklyHabitsOverview();
    renderJournalWeeklyReview();
    if (gcalEventsCache.length) renderGcalEventsList();
  }

  function renderHabits() {
    if (!state.habits || !Array.isArray(state.habits.items)) {
      state.habits = createDefaultState().habits;
    }
    const items = state.habits.items;
    const completions = state.habits.completions || {};
    const today = todayKey();
    const todayDoneIds = completions[today] || [];
    const todayDoneCount = items.filter((h) => todayDoneIds.includes(h.id)).length;
    const todayPct = items.length ? Math.round((todayDoneCount / items.length) * 100) : 0;

    // Sidebar badge
    const sideBadge = document.getElementById("sidebar-habits-badge");
    if (sideBadge) sideBadge.textContent = `${todayDoneCount}/${items.length}`;

    // Summary cards
    const countEl = document.getElementById("habits-today-count");
    const pctEl = document.getElementById("habits-today-pct");
    const barEl = document.getElementById("habits-today-bar");
    if (countEl) countEl.textContent = `${todayDoneCount} / ${items.length}`;
    if (pctEl) pctEl.textContent = `${todayPct}%`;
    if (barEl) barEl.style.width = `${todayPct}%`;

    // 7-day table
    const last7 = lastNDaysKeys(7);
    let weekChecks = 0;
    const weekTotal = items.length * 7;
    last7.forEach((d) => {
      const done = completions[d.key] || [];
      weekChecks += items.filter((h) => done.includes(h.id)).length;
    });
    const weekPct = weekTotal ? Math.round((weekChecks / weekTotal) * 100) : 0;
    const wkPctEl = document.getElementById("habits-week-pct");
    const wkChkEl = document.getElementById("habits-week-checks");
    if (wkPctEl) wkPctEl.textContent = `${weekPct}%`;
    if (wkChkEl) wkChkEl.textContent = `${weekChecks} de ${weekTotal} marcações`;

    const thead = document.getElementById("habits-table-head");
    const tbody = document.getElementById("habits-table-body");
    if (thead && tbody) {
      thead.innerHTML =
        `<th class="py-2.5 pr-4 font-label">Hábito</th>` +
        last7
          .map(
            (d) => `<th class="py-2.5 px-1.5 text-center font-label ${d.isToday ? "text-light-primary dark:text-soft-neon-pink" : ""}">
              <span class="block text-[11px]">${d.shortDay}</span>
              <span class="font-mono text-[11px]">${d.dayNum}</span>
            </th>`
          )
          .join("") +
        `<th class="py-2.5 pl-2 text-right font-label">Ação</th>`;

      const skipsByDate = state.habits.skips || {};

      tbody.innerHTML = items
        .map((h) => {
          const cells = last7
            .map((d) => {
              const checked = (completions[d.key] || []).includes(h.id);
              const skipObj = !checked && skipsByDate[d.key] && skipsByDate[d.key][h.id];
              const isPastAutoMissed = !checked && !skipObj && d.key < today;
              const openModalOnClick = !checked && (!!skipObj || isPastAutoMissed);
              const btnTitle = checked
                ? `${h.name} feito em ${d.dayNum} — clique para desmarcar`
                : skipObj
                ? `Não feito (${d.dayNum})${skipObj.reason ? `: ${skipObj.reason}` : ""} — clique para editar justificativa ou marcar como feito`
                : isPastAutoMissed
                ? `Não preenchido (${d.dayNum}) — clique para justificar ou marcar como feito`
                : `${h.name} hoje — clique para marcar feito`;
              return `<td class="py-3 px-1.5 text-center">
                <button type="button" data-habit-toggle="${h.id}" data-habit-date="${d.key}" data-habit-open-skip="${openModalOnClick ? "1" : "0"}" title="${escapeHtml(btnTitle)}" aria-label="${escapeHtml(h.name)} em ${d.dayNum}" class="w-8 h-8 mx-auto rounded-full inline-flex items-center justify-center border transition-all cursor-pointer ${
                checked
                  ? "bg-light-primary dark:bg-dark-primary border-transparent text-light-on-primary dark:text-dark-on-primary"
                  : skipObj
                  ? "border-dashed border-warning/80 bg-warning/15 text-warning"
                  : isPastAutoMissed
                  ? "border-dashed border-light-outline/50 dark:border-dark-outline/50 bg-light-surface-container/60 dark:bg-dark-surface-container/60 text-light-on-surface-variant/65 dark:text-dark-on-surface-variant/65 hover:border-warning/70 hover:text-warning"
                  : "border-vibrant-rose/60 bg-light-surface-container dark:bg-dark-surface-container hover:bg-light-primary-container dark:hover:bg-dark-primary-container"
              }">
                  ${checked ? '<span class="material-symbols-outlined text-[16px]">check</span>' : (skipObj || isPastAutoMissed) ? '<span class="material-symbols-outlined text-[15px]">close</span>' : ""}
                </button>
              </td>`;
            })
            .join("");

          const todaySkip = skipsByDate[today] && skipsByDate[today][h.id];
          const skipBtnHtml = `<button type="button" data-habit-skip="${h.id}" title="${
            todaySkip ? `Não feito hoje: ${escapeHtml(todaySkip.reason || "sem justificativa")} (clique para editar)` : "Marcar hoje como não feito e registrar justificativa"
          }" class="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-label transition-colors cursor-pointer whitespace-nowrap ${
            todaySkip
              ? "border-warning/60 text-warning bg-warning/10"
              : "border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant hover:text-warning hover:border-warning/60"
          }"><span class="material-symbols-outlined text-[14px]">event_busy</span><span>${todaySkip ? "Justificado" : "Não fiz"}</span></button>`;

          const navOrDelHtml =
            h.autoKey === "planejar_noite"
              ? `<button type="button" data-habit-plan-tomorrow="1" class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink hover:underline whitespace-nowrap cursor-pointer">Definir foco 🌙</button>`
              : h.nav
              ? `<button type="button" data-habit-go="${h.nav}" class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink hover:underline whitespace-nowrap cursor-pointer">Ir fazer →</button>`
              : `<button type="button" data-habit-del="${h.id}" title="Remover hábito" class="text-light-on-surface-variant hover:text-error cursor-pointer">×</button>`;

          const actionHtml = `<div class="inline-flex items-center justify-end gap-2">${skipBtnHtml}${navOrDelHtml}</div>`;
          const tomList = h.autoKey === "planejar_noite" ? getDailyFocusList(tomorrowKey()) : [];
          const tomorrowPlannedTxt =
            tomList.length === 1
              ? `Amanhã: "${tomList[0].title}"`
              : tomList.length > 1
              ? `Amanhã (${tomList.length} prioridades): ${tomList.map((x) => x.title).slice(0, 2).join(" · ")}${tomList.length > 2 ? "…" : ""}`
              : "";

          return `<tr>
            <td class="py-3 pr-4">
              <div class="flex items-center gap-2.5">
                <span class="material-symbols-outlined text-[18px] text-vibrant-rose dark:text-soft-neon-pink">${h.icon || "check_circle"}</span>
                <div class="flex flex-col gap-0.5">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="font-body text-body-md font-semibold">${escapeHtml(h.name)}</span>
                    ${
                      h.autoKey
                        ? `<span class="px-1.5 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-mono text-[10px]">Auto</span>`
                        : ""
                    }
                  </div>
                  ${tomorrowPlannedTxt ? `<span class="font-body text-[11px] text-light-primary dark:text-soft-neon-pink">${escapeHtml(tomorrowPlannedTxt)}</span>` : ""}
                </div>
              </div>
            </td>
            ${cells}
            <td class="py-3 pl-2 text-right">${actionHtml}</td>
          </tr>`;
        })
        .join("");

      tbody.querySelectorAll("[data-habit-toggle]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const habitId = btn.dataset.habitToggle;
          const dateKey = btn.dataset.habitDate;
          if (btn.dataset.habitOpenSkip === "1") {
            const habit = items.find((x) => x.id === habitId);
            if (!habit) return;
            const existing = state.habits.skips && state.habits.skips[dateKey] && state.habits.skips[dateKey][habit.id];
            openSkipReasonModal({
              mode: "habit",
              dayKey: dateKey,
              habit,
              eventTitle: habit.name,
              existingReason: existing ? existing.reason : "",
              isCurrentlySkipped: !!existing,
              allowMarkDone: true
            });
            return;
          }
          const habitObj = items.find((x) => x.id === habitId);
          const alreadyDone = (completions[dateKey] || []).includes(habitId);
          if (habitObj && habitObj.autoKey === "planejar_noite" && dateKey === today && !alreadyDone) {
            openPlanTomorrowModal();
            return;
          }
          toggleHabitDay(habitId, dateKey);
        });
      });
      tbody.querySelectorAll("[data-habit-plan-tomorrow]").forEach((btn) => {
        btn.addEventListener("click", () => openPlanTomorrowModal());
      });
      tbody.querySelectorAll("[data-habit-skip]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const habit = items.find((x) => x.id === btn.dataset.habitSkip);
          if (!habit) return;
          const existing = state.habits.skips && state.habits.skips[today] && state.habits.skips[today][habit.id];
          openSkipReasonModal({
            mode: "habit",
            dayKey: today,
            habit,
            eventTitle: habit.name,
            existingReason: existing ? existing.reason : "",
            isCurrentlySkipped: !!existing
          });
        });
      });
      tbody.querySelectorAll("[data-habit-go]").forEach((btn) => {
        btn.addEventListener("click", () => navigateTo(btn.dataset.habitGo));
      });
      tbody.querySelectorAll("[data-habit-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.habits.items = state.habits.items.filter((x) => x.id !== btn.dataset.habitDel);
          scheduleSave();
          renderHabits();
        });
      });
    }

    // 28-day clickable calm heatmap
    const heatmap = document.getElementById("habits-heatmap");
    if (heatmap) {
      const last28 = lastNDaysKeys(28);
      if (!last28.some((d) => d.key === selectedHeatmapDate)) {
        selectedHeatmapDate = today;
      }
      heatmap.innerHTML = last28
        .map((d) => {
          const cnt = (completions[d.key] || []).filter((id) => items.some((h) => h.id === id)).length;
          const ratio = items.length ? cnt / items.length : 0;
          const isSelected = d.key === selectedHeatmapDate;
          const cls =
            ratio === 0
              ? "bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant"
              : ratio < 0.45
              ? "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
              : ratio < 0.85
              ? "bg-rose-soft/80 dark:bg-soft-neon-pink/50 text-light-on-surface dark:text-dark-on-surface"
              : "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-semibold";
          return `<button type="button" data-heatmap-date="${d.key}" title="${d.key.split("-").reverse().join("/")} (${d.shortDay}): ${cnt}/${items.length} hábitos — clique para ver" class="h-9 rounded-md flex items-center justify-center font-mono text-[11px] transition-all cursor-pointer hover:border-vibrant-rose ${cls} ${
            isSelected
              ? "ring-2 ring-vibrant-rose dark:ring-soft-neon-pink scale-[1.04]"
              : d.isToday
              ? "ring-1 ring-vibrant-rose/50"
              : ""
          }">${d.dayNum}</button>`;
        })
        .join("");

      heatmap.querySelectorAll("[data-heatmap-date]").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectedHeatmapDate = btn.dataset.heatmapDate;
          renderHabits();
        });
      });
    }

    // Selected day's full activity & habit log (clickable from 28-day heatmap!)
    const logHeading = document.getElementById("habits-log-heading");
    const logTodayBtn = document.getElementById("habits-log-today-btn");
    const logBadge = document.getElementById("habits-log-badge");
    const isSelToday = selectedHeatmapDate === today;
    const selPretty = selectedHeatmapDate.split("-").reverse().slice(0, 2).join("/");

    if (logHeading) {
      logHeading.textContent = isSelToday
        ? "Atividades Registradas Hoje"
        : `Atividades em ${selPretty}`;
    }
    if (logTodayBtn) logTodayBtn.hidden = isSelToday;

    const logEl = document.getElementById("habits-auto-log");
    if (logEl) {
      const autoLogs = (state.habits.activityLog || []).filter((l) => l.date === selectedHeatmapDate);
      const rows = autoLogs.map((l) => ({
        title: l.habitName,
        detail: l.detail,
        time: l.time || "",
        icon: "check_circle"
      }));

      // Include any habits completed manually on this day that aren't already listed in autoLogs
      const doneIds = completions[selectedHeatmapDate] || [];
      doneIds.forEach((hId) => {
        const h = items.find((x) => x.id === hId);
        if (!h) return;
        const alreadyListed = autoLogs.some((l) => l.habitName === h.name);
        if (!alreadyListed) {
          rows.push({
            title: h.name,
            detail: "Hábito marcado no dia",
            time: "manual",
            icon: h.icon || "check_circle"
          });
        }
      });

      // Also include Journal, Bible, Workout, Skincare records saved on this day if not already shown
      const jEntry = state.journal && state.journal.entries && state.journal.entries[selectedHeatmapDate];
      if (jEntry && !rows.some((r) => /di[aá]rio/i.test(r.title))) {
        rows.push({
          title: "Diário",
          detail: jEntry.title || (jEntry.body || "").slice(0, 60) || "Entrada registrada",
          time: "diário",
          icon: "edit_calendar"
        });
      }
      ((state.bible && state.bible.entries) || [])
        .filter((e) => e.date === selectedHeatmapDate)
        .forEach((e) => {
          const ref = `${e.book} ${e.chapter}${e.verse ? `:${e.verse}` : ""}`;
          if (!rows.some((r) => (r.detail || "").includes(ref))) {
            rows.push({ title: "Bíblia & Devocional", detail: ref, time: "leitura", icon: "volunteer_activism" });
          }
        });
      ((state.workouts && state.workouts.entries) || [])
        .filter((w) => w.date === selectedHeatmapDate)
        .forEach((w) => {
          if (!rows.some((r) => (r.detail || "").includes(w.type))) {
            rows.push({ title: "Exercício", detail: `${w.type} (${w.duration} min)`, time: w.intensity || "", icon: "fitness_center" });
          }
        });

      // Also include justified "Não feito" items for this day
      const daySkips = (state.habits.skips && state.habits.skips[selectedHeatmapDate]) || {};
      Object.entries(daySkips).forEach(([hId, sk]) => {
        const h = items.find((x) => x.id === hId);
        const title = (sk && sk.eventTitle) || (h && h.name) || "Hábito";
        rows.push({
          title,
          detail: sk && sk.reason ? `Não feito · "${sk.reason}"` : "Marcado como não feito",
          time: "não feito",
          icon: "event_busy",
          isSkip: true
        });
      });
      Object.values(state.agendaSkipped || {})
        .filter((sk) => sk && sk.date === selectedHeatmapDate && !sk.habitId)
        .forEach((sk) => {
          rows.push({
            title: sk.eventTitle || "Compromisso",
            detail: sk.reason ? `Não feito · "${sk.reason}"` : "Marcado como não feito",
            time: "não feito",
            icon: "event_busy",
            isSkip: true
          });
        });

      if (logBadge) logBadge.textContent = `${rows.length} ${rows.length === 1 ? "item" : "itens"}`;

      logEl.innerHTML = rows.length
        ? rows
            .map(
              (r) => `
          <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-md ${
            r.isSkip
              ? "bg-warning/10 border border-dashed border-warning/40"
              : "bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
          }">
            <div class="flex items-center gap-2 min-w-0">
              <span class="material-symbols-outlined text-[16px] ${
                r.isSkip ? "text-warning" : "text-vibrant-rose dark:text-soft-neon-pink"
              } shrink-0">${escapeHtml(r.icon)}</span>
              <span class="font-body text-body-md truncate"><strong>${escapeHtml(r.title)}</strong> · ${escapeHtml(r.detail)}</span>
            </div>
            ${r.time ? `<span class="font-mono text-[11px] ${r.isSkip ? "text-warning" : "text-light-on-surface-variant dark:text-dark-on-surface-variant"} shrink-0">${escapeHtml(r.time)}</span>` : ""}
          </div>`
            )
            .join("")
        : `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">${
            isSelToday
              ? "Nenhuma atividade registrada hoje ainda. Assim que você estudar um tema, ler, digitar, estudar idiomas, cuidar da pele ou praticar hobbies, ela aparecerá aqui automaticamente."
              : `Nenhuma atividade registrada em ${selPretty}.`
          }</p>`;
    }
  }

  // ==================== SKIP / NÃO FEITO + JUSTIFICATIVA MODAL ====================
  const SKIP_QUICK_REASONS = [
    "Sem tempo hoje",
    "Cansaço / Energia baixa",
    "Imprevisto",
    "Dia de descanso",
    "Foco em outra prioridade",
    "Acordei atrasada"
  ];
  let activeSkipContext = null;

  function openSkipReasonModal(ctx) {
    const modal = document.getElementById("skip-reason-modal");
    const targetLbl = document.getElementById("skip-reason-target-label");
    const chipsEl = document.getElementById("skip-reason-chips");
    const inp = document.getElementById("skip-reason-input");
    const removeBtn = document.getElementById("skip-reason-remove-btn");
    const markDoneBtn = document.getElementById("skip-reason-mark-done-btn");
    if (!modal || !inp) return;

    activeSkipContext = ctx;
    const prettyDate = ctx.dayKey === todayKey() ? "hoje" : (ctx.dayKey || "").split("-").reverse().slice(0, 2).join("/");
    if (targetLbl) {
      targetLbl.textContent = ctx.allowMarkDone
        ? `${ctx.eventTitle || (ctx.habit && ctx.habit.name) || "Atividade"} (${prettyDate}) — adicione uma justificativa ou marque como feito.`
        : `${ctx.eventTitle || (ctx.habit && ctx.habit.name) || "Atividade"} (${prettyDate}) — anote o motivo sem culpa.`;
    }
    inp.value = ctx.existingReason || "";
    if (removeBtn) removeBtn.hidden = !ctx.isCurrentlySkipped;
    if (markDoneBtn) markDoneBtn.hidden = !(ctx.allowMarkDone || ctx.mode === "habit");

    if (chipsEl) {
      chipsEl.innerHTML = SKIP_QUICK_REASONS.map(
        (r) => `<button type="button" data-skip-chip="${escapeHtml(r)}" class="px-2.5 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container hover:border-vibrant-rose font-label text-[11px] cursor-pointer">${escapeHtml(r)}</button>`
      ).join("");
      chipsEl.querySelectorAll("[data-skip-chip]").forEach((btn) => {
        btn.addEventListener("click", () => {
          inp.value = btn.dataset.skipChip;
          inp.focus();
        });
      });
    }

    modal.hidden = false;
    setTimeout(() => inp.focus(), 40);
  }

  function saveSkipReasonFromModal(reasonText) {
    if (!activeSkipContext) return;
    const ctx = activeSkipContext;
    const reason = String(reasonText || "").trim() || "Não realizado";
    const dayKey = ctx.dayKey || todayKey();

    if (!state.agendaSkipped || typeof state.agendaSkipped !== "object") state.agendaSkipped = {};
    if (!state.habits) state.habits = createDefaultState().habits;
    if (!state.habits.skips || typeof state.habits.skips !== "object") state.habits.skips = {};
    if (!state.habits.completions || typeof state.habits.completions !== "object") state.habits.completions = {};

    if (ctx.mode === "agenda" && ctx.doneKey) {
      state.agendaSkipped[ctx.doneKey] = {
        reason,
        date: dayKey,
        eventTitle: ctx.eventTitle || "Compromisso",
        habitId: ctx.habit ? ctx.habit.id : null,
        habitName: ctx.habit ? ctx.habit.name : null,
        skincarePeriod: ctx.skincarePeriod || null,
        createdAt: new Date().toISOString()
      };
      // Unmark manual done if it was marked done
      if (state.agendaDone && state.agendaDone[ctx.doneKey]) {
        state.agendaDone[ctx.doneKey] = false;
      }
      // If Skincare specific period, unmark that period
      if (ctx.habit && (ctx.habit.autoKey === "skincare" || ctx.habit.autoKey === "skincare_am" || ctx.habit.autoKey === "skincare_pm")) {
        const period = ctx.skincarePeriod || (ctx.habit.autoKey === "skincare_pm" ? "noite" : "manha");
        if (state.skincare && state.skincare.logsByDate && state.skincare.logsByDate[dayKey]) {
          state.skincare.logsByDate[dayKey][period] = false;
        }
      }
    }

    if (ctx.habit) {
      state.habits.skips[dayKey] = state.habits.skips[dayKey] || {};
      state.habits.skips[dayKey][ctx.habit.id] = {
        reason,
        eventTitle: ctx.eventTitle || ctx.habit.name,
        time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      };
      if (ctx.habit.autoKey === "skincare_am" || ctx.habit.autoKey === "skincare_pm") {
        if (state.skincare && state.skincare.logsByDate && state.skincare.logsByDate[dayKey]) {
          state.skincare.logsByDate[dayKey][ctx.habit.autoKey === "skincare_pm" ? "noite" : "manha"] = false;
        }
      }
      if (Array.isArray(state.habits.completions[dayKey])) {
        state.habits.completions[dayKey] = state.habits.completions[dayKey].filter((id) => id !== ctx.habit.id);
      }
    }

    const modal = document.getElementById("skip-reason-modal");
    if (modal) modal.hidden = true;
    activeSkipContext = null;

    scheduleSave();
    renderHabits();
    renderSkincare();
    renderHeaderAndDashboard();
    renderJournalWeeklyReview();
    if (gcalEventsCache.length) renderGcalEventsList();
    showToast(`Marcado como não feito com justificativa.`);
  }

  function removeSkipStatusFromModal() {
    if (!activeSkipContext) return;
    const ctx = activeSkipContext;
    const dayKey = ctx.dayKey || todayKey();

    if (ctx.doneKey && state.agendaSkipped && state.agendaSkipped[ctx.doneKey]) {
      delete state.agendaSkipped[ctx.doneKey];
    }
    if (ctx.habit && state.habits && state.habits.skips && state.habits.skips[dayKey]) {
      delete state.habits.skips[dayKey][ctx.habit.id];
    }

    const modal = document.getElementById("skip-reason-modal");
    if (modal) modal.hidden = true;
    activeSkipContext = null;

    scheduleSave();
    renderHabits();
    renderHeaderAndDashboard();
    renderJournalWeeklyReview();
    if (gcalEventsCache.length) renderGcalEventsList();
    showToast(`Status "Não feito" removido.`);
  }

  function markDoneFromSkipModal() {
    if (!activeSkipContext) return;
    const ctx = activeSkipContext;
    const dayKey = ctx.dayKey || todayKey();

    if (ctx.doneKey && state.agendaSkipped && state.agendaSkipped[ctx.doneKey]) {
      delete state.agendaSkipped[ctx.doneKey];
    }
    if (ctx.habit && state.habits && state.habits.skips && state.habits.skips[dayKey]) {
      delete state.habits.skips[dayKey][ctx.habit.id];
    }

    const modal = document.getElementById("skip-reason-modal");
    if (modal) modal.hidden = true;
    activeSkipContext = null;

    if (ctx.habit) {
      const doneArr = (state.habits.completions && state.habits.completions[dayKey]) || [];
      if (!doneArr.includes(ctx.habit.id)) {
        toggleHabitDay(ctx.habit.id, dayKey);
      } else {
        scheduleSave();
        renderHabits();
      }
      showToast(`"${ctx.habit.name}" marcado como feito ✓`);
    } else if (ctx.doneKey) {
      if (!state.agendaDone) state.agendaDone = {};
      state.agendaDone[ctx.doneKey] = true;
      scheduleSave();
      if (gcalEventsCache.length) renderGcalEventsList();
      showToast(`Marcado como feito ✓`);
    }
  }

  // ==================== WEEKLY HABITS OVERVIEW (VISÃO GERAL + DIÁRIO DOMINGO) ====================
  let journalWeeklyExpanded = null; // null = auto (expanded on Sunday, collapsed Mon-Sat)

  function computeWeeklyHabitsOverview() {
    if (!state.habits || !Array.isArray(state.habits.items)) {
      state.habits = createDefaultState().habits;
    }
    const items = state.habits.items;
    const completions = state.habits.completions || {};
    const skipsByDate = state.habits.skips || {};
    const last7 = lastNDaysKeys(7);
    const keySet = new Set(last7.map((d) => d.key));

    let totalCheckins = 0;
    const strong = [];   // >= 5/7 days
    const building = []; // 1-4/7 days
    const missed = [];   // 0/7 days
    const skipsList = [];
    const seenSkipSig = new Set();

    items.forEach((h) => {
      let doneDays = 0;
      const habitSkips = [];
      last7.forEach((d) => {
        if ((completions[d.key] || []).includes(h.id)) {
          doneDays++;
        } else if (skipsByDate[d.key] && skipsByDate[d.key][h.id]) {
          const sk = skipsByDate[d.key][h.id];
          habitSkips.push({ date: d.key, shortDay: d.shortDay, dayNum: d.dayNum, reason: sk.reason || "" });
          const sig = `${d.key}::${h.id}`;
          if (!seenSkipSig.has(sig)) {
            seenSkipSig.add(sig);
            skipsList.push({
              date: d.key,
              label: `${d.shortDay} ${d.dayNum}`,
              title: sk.eventTitle || h.name,
              reason: sk.reason || "Não realizado"
            });
          }
        }
      });
      totalCheckins += doneDays;
      const entry = {
        id: h.id,
        name: h.name,
        icon: h.icon || "check_circle",
        doneDays,
        pct: Math.round((doneDays / 7) * 100),
        skips: habitSkips
      };
      if (doneDays >= 5) strong.push(entry);
      else if (doneDays >= 1) building.push(entry);
      else missed.push(entry);
    });

    // Include standalone calendar skipped events from the last 7 days
    Object.values(state.agendaSkipped || {}).forEach((sk) => {
      if (!sk || !keySet.has(sk.date)) return;
      const sig = sk.habitId ? `${sk.date}::${sk.habitId}` : `${sk.date}::ev::${sk.eventTitle}`;
      if (seenSkipSig.has(sig)) return;
      seenSkipSig.add(sig);
      const dObj = last7.find((d) => d.key === sk.date);
      skipsList.push({
        date: sk.date,
        label: dObj ? `${dObj.shortDay} ${dObj.dayNum}` : sk.date.split("-").reverse().slice(0, 2).join("/"),
        title: sk.eventTitle || "Compromisso",
        reason: sk.reason || "Não realizado"
      });
    });

    skipsList.sort((a, b) => b.date.localeCompare(a.date));
    strong.sort((a, b) => b.doneDays - a.doneDays);
    building.sort((a, b) => b.doneDays - a.doneDays);
    missed.sort((a, b) => a.doneDays - b.doneDays);

    const maxPossible = Math.max(1, items.length * 7);
    const overallPct = Math.round((totalCheckins / maxPossible) * 100);

    let diagnosis = "";
    if (totalCheckins === 0 && skipsList.length === 0) {
      diagnosis = "Semana começando — cada pequeno check-in vai preenchendo automaticamente sua visão de constância.";
    } else if (strong.length > 0 && missed.length > 0) {
      diagnosis = `Você manteve ${strong.length} hábito(s) firmes, está construindo ${building.length} e ${missed.length} falharam na semana — vale revisar os horários dos que escaparam.`;
    } else if (strong.length > 0 && missed.length === 0) {
      diagnosis = `Excelente consistência! ${strong.length} hábito(s) consolidados e nenhum hábito zerado esta semana.`;
    } else if (building.length > 0) {
      diagnosis = `Hábitos em construção: ${building.length} ganhando ritmo (${totalCheckins} check-ins na semana) e ${missed.length} precisando de um passo mais leve.`;
    } else {
      diagnosis = `Semana difícil (${totalCheckins} check-in(s)) — escolha apenas 1 ou 2 hábitos âncora para retomar sem pressão amanhã.`;
    }

    return {
      itemsCount: items.length,
      totalCheckins,
      overallPct,
      strong,
      building,
      missed,
      skipsList,
      diagnosis,
      isSundayToday: new Date().getDay() === 0
    };
  }

  function renderWeeklyHabitsOverviewInto(containerEl, data) {
    if (!containerEl || !data) return;

    const renderGroup = (title, icon, colorCls, badgeCls, list, emptyText) => `
      <div class="p-3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
        <div class="flex items-center justify-between gap-2">
          <span class="inline-flex items-center gap-1.5 font-label text-label-sm ${colorCls}">
            <span class="material-symbols-outlined text-[16px]">${icon}</span>
            <span>${title}</span>
          </span>
          <span class="font-mono text-[11px] px-2 py-0.5 rounded-full ${badgeCls}">${list.length}</span>
        </div>
        ${
          list.length
            ? `<ul class="flex flex-col gap-1.5">
                ${list
                  .map(
                    (h) => `<li class="flex items-center justify-between gap-2 text-[12px]">
                      <span class="font-body text-light-on-surface dark:text-dark-on-surface truncate">${escapeHtml(h.name)}</span>
                      <span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">${h.doneDays}/7d</span>
                    </li>`
                  )
                  .join("")}
              </ul>`
            : `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${emptyText}</p>`
        }
      </div>`;

    const skipsHtml = data.skipsList.length
      ? `<div class="p-3 rounded-lg bg-warning/10 border border-dashed border-warning/40 flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1.5 font-label text-label-sm text-warning">
              <span class="material-symbols-outlined text-[16px]">event_busy</span>
              <span>Não feitos &amp; justificativas registradas na semana (${data.skipsList.length})</span>
            </span>
          </div>
          <div class="flex flex-col gap-1">
            ${data.skipsList
              .slice(0, 6)
              .map(
                (s) => `<p class="font-body text-[12px] text-light-on-surface dark:text-dark-on-surface">
                  <span class="font-mono text-[11px] text-warning mr-1">[${escapeHtml(s.label)}]</span>
                  <strong>${escapeHtml(s.title)}:</strong>
                  <span class="italic text-light-on-surface-variant dark:text-dark-on-surface-variant">"${escapeHtml(s.reason)}"</span>
                </p>`
              )
              .join("")}
          </div>
        </div>`
      : "";

    containerEl.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm">
        ${renderGroup(
          "Em alta (5–7 dias)",
          "verified",
          "text-success dark:text-emerald-400",
          "bg-success/10 text-success dark:text-emerald-300",
          data.strong,
          "Nenhum hábito atingiu 5+ dias ainda."
        )}
        ${renderGroup(
          "Em construção (1–4 dias)",
          "trending_up",
          "text-light-primary dark:text-soft-neon-pink",
          "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container",
          data.building,
          "Hábitos com 1 a 4 dias na semana aparecerão aqui."
        )}
        ${renderGroup(
          "Falharam / Ainda não feitos (0 dias)",
          "warning",
          "text-warning",
          "bg-warning/15 text-warning",
          data.missed,
          "Nenhum hábito ficou zerado esta semana!"
        )}
      </div>
      ${skipsHtml}
    `;
  }

  function renderHomeWeeklyHabitsOverview() {
    const bodyEl = document.getElementById("home-weekly-overview-body");
    const badgeEl = document.getElementById("home-weekly-overview-badge");
    const diagEl = document.getElementById("home-weekly-overview-diagnosis");
    if (!bodyEl) return;

    const data = computeWeeklyHabitsOverview();
    if (badgeEl) badgeEl.textContent = `${data.overallPct}% · ${data.totalCheckins} check-ins (7d)`;
    if (diagEl) diagEl.textContent = data.diagnosis;
    renderWeeklyHabitsOverviewInto(bodyEl, data);
  }

  function buildWeeklyDiaryText(data) {
    const lines = [];
    lines.push("═══ FECHAMENTO SEMANAL DE HÁBITOS (ÚLTIMOS 7 DIAS) ═══");
    lines.push(`Ritmo geral da semana: ${data.overallPct}% (${data.totalCheckins} check-ins realizados)`);
    lines.push("");

    lines.push("✅ Hábitos que concluí bem (5–7 dias):");
    if (data.strong.length) {
      data.strong.forEach((h) => lines.push(`  • ${h.name} (${h.doneDays}/7 dias)`));
    } else {
      lines.push("  • Ainda construindo constância (nenhum chegou a 5+ dias ainda).");
    }
    lines.push("");

    lines.push("🌱 Hábitos em construção (1–4 dias):");
    if (data.building.length) {
      data.building.forEach((h) => lines.push(`  • ${h.name} (${h.doneDays}/7 dias)`));
    } else {
      lines.push("  • Nenhum nesta faixa esta semana.");
    }
    lines.push("");

    lines.push("❌ Hábitos não feitos na semana (0 dias):");
    if (data.missed.length) {
      data.missed.forEach((h) => lines.push(`  • ${h.name} (0/7 dias)`));
    } else {
      lines.push("  • Nenhum! Você praticou todos pelo menos uma vez.");
    }

    if (data.skipsList.length) {
      lines.push("");
      lines.push("📝 Justificativas que registrei nos dias não feitos:");
      data.skipsList.forEach((s) => lines.push(`  • [${s.label}] ${s.title}: "${s.reason}"`));
    }

    lines.push("");
    lines.push("💭 Reflexão para a próxima semana:");
    lines.push("  1. O que facilitou os hábitos que eu consegui manter?");
    lines.push("  2. Qual pequeno ajuste de horário ou expectativa vou fazer nos hábitos que falharam?");
    lines.push("  → ");
    return lines.join("\n");
  }

  function renderJournalWeeklyReview() {
    const cardEl = document.getElementById("journal-weekly-review-card");
    const badgeEl = document.getElementById("journal-weekly-sunday-badge");
    const diagEl = document.getElementById("journal-weekly-diagnosis");
    const bodyEl = document.getElementById("journal-weekly-review-body");
    const toggleLbl = document.getElementById("journal-toggle-weekly-label");
    if (!cardEl || !bodyEl) return;

    const data = computeWeeklyHabitsOverview();
    const selDateStr = document.getElementById("journal-date-input")?.value || todayKey();
    let isSelSunday = data.isSundayToday;
    try {
      const [y, m, d] = selDateStr.split("-").map(Number);
      isSelSunday = new Date(y, m - 1, d).getDay() === 0;
    } catch {
      // ignore
    }

    const isExpanded = journalWeeklyExpanded !== null ? journalWeeklyExpanded : isSelSunday;

    if (badgeEl) {
      badgeEl.textContent = isSelSunday
        ? `🌙 Domingo · Fechamento da Semana (${data.overallPct}%)`
        : `Prévia da semana (${data.overallPct}%) · destaque aos domingos`;
    }
    if (diagEl) diagEl.textContent = data.diagnosis;
    cardEl.classList.toggle("border-vibrant-rose/60", isSelSunday);
    bodyEl.hidden = !isExpanded;
    if (toggleLbl) toggleLbl.textContent = isExpanded ? "Ocultar detalhes" : "Ver detalhes";

    if (isExpanded) {
      renderWeeklyHabitsOverviewInto(bodyEl, data);
    }
  }

  // ==================== LEITURA DE LIVROS ====================
  function addReadingMinutes(mins, opts = {}) {
    const val = +(Number(mins) || 0).toFixed(4);
    if (val <= 0) return;
    if (!state.reading) state.reading = createDefaultState().reading;
    if (!Array.isArray(state.reading.sessions)) state.reading.sessions = [];
    if (!state.reading.minutesByDate || typeof state.reading.minutesByDate !== "object") state.reading.minutesByDate = {};
    const dk = (opts && opts.date) || todayKey();
    addMinutesToDateMap(state.reading.minutesByDate, val, dk);
    syncWeeklyArrayFromDateMap(state.reading.weeklyMinutes, state.reading.minutesByDate);
    const books = state.reading.books || [];
    const activeBook = books.find((b) => (b.status || "lendo") === "lendo") || books[0];
    const bookTitle = (opts && opts.bookTitle) || (activeBook ? activeBook.title : "Leitura livre");
    const note = (opts && opts.note) ? String(opts.note).trim() : "";

    state.reading.sessions.unshift({
      id: "rs_" + uid(),
      date: todayKey(),
      time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
      minutes: val,
      bookTitle,
      note
    });
    state.reading.sessions = state.reading.sessions.slice(0, 80);

    const xpGain = val >= 0.25 ? Math.max(1, Math.round(val * 2)) : 0;
    const prettyDur = formatMinutesExact(val);
    addXP(xpGain, val, `Leitura · ${bookTitle} (${prettyDur})`);
    renderReading();
    if (val >= 0.5) completeHabitAuto("leitura", `${bookTitle} (+${prettyDur})`);
  }

  function deleteReadingSession(sessionId) {
    if (!state.reading || !Array.isArray(state.reading.sessions)) return;
    const idx = state.reading.sessions.findIndex((s) => s.id === sessionId);
    if (idx < 0) return;
    const item = state.reading.sessions[idx];
    state.reading.sessions.splice(idx, 1);
    const mins = Number(item.minutes) || 0;
    if (mins > 0) {
      const dk = item.date || todayKey();
      if (state.reading.minutesByDate && typeof state.reading.minutesByDate === "object") {
        addMinutesToDateMap(state.reading.minutesByDate, -mins, dk);
        syncWeeklyArrayFromDateMap(state.reading.weeklyMinutes, state.reading.minutesByDate);
      } else if (dk === todayKey()) {
        state.reading.weeklyMinutes[6] = Math.max(0, +(Number(state.reading.weeklyMinutes[6] || 0) - mins).toFixed(4));
      }
      if (state.studyMinutesByDate && typeof state.studyMinutesByDate === "object") {
        addMinutesToDateMap(state.studyMinutesByDate, -mins, dk);
        syncWeeklyArrayFromDateMap(state.weeklyMinutes, state.studyMinutesByDate);
        state.todayMinutes = +(Number(state.studyMinutesByDate[todayKey()]) || 0).toFixed(4);
      } else if (dk === todayKey()) {
        state.todayMinutes = Math.max(0, +(Number(state.todayMinutes || 0) - mins).toFixed(4));
      }
    }
    scheduleSave();
    renderReading();
    renderHeaderAndDashboard();
    showToast("Sessão de leitura removida.");
  }

  let readingHistoryEventsBound = false;
  function bindReadingHistoryEventsOnce() {
    if (readingHistoryEventsBound) return;
    readingHistoryEventsBound = true;
    const toggleBtn = document.getElementById("reading-toggle-log-form-btn");
    const form = document.getElementById("reading-manual-session-form");
    if (toggleBtn && form) {
      toggleBtn.addEventListener("click", () => {
        form.hidden = !form.hidden;
        if (!form.hidden) document.getElementById("reading-session-mins-input")?.focus();
      });
    }
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const bookSel = document.getElementById("reading-session-book-select");
        const minsInp = document.getElementById("reading-session-mins-input");
        const noteInp = document.getElementById("reading-session-note-input");
        const mins = Math.max(1, parseInt(minsInp?.value || "15", 10) || 15);
        const bookTitle = (bookSel?.value || "").trim() || "Leitura livre";
        const note = (noteInp?.value || "").trim();
        addReadingMinutes(mins, { bookTitle, note });
        if (noteInp) noteInp.value = "";
        form.hidden = true;
        showToast(`Sessão de ${formatMinutesExact(mins, true)} em "${bookTitle}" registrada!`);
      });
    }
  }

  const BOOK_FORMATS = {
    fisico: { emoji: "📖", label: "Livro físico" },
    kindle: { emoji: "📱", label: "E-book · Kindle" },
    celular: { emoji: "📲", label: "E-book · Celular" },
    computador: { emoji: "💻", label: "E-book · Notebook/PC" },
    audiobook: { emoji: "🎧", label: "Audiobook" },
    outro: { emoji: "📚", label: "Outro" }
  };

  function getBookFormatMeta(b) {
    const raw = (b && b.format) || ((b && b.unit === "location") ? "kindle" : "fisico");
    const key = BOOK_FORMATS[raw] ? raw : "fisico";
    return { key, ...BOOK_FORMATS[key] };
  }

  function getBookUnitMeta(b) {
    const unit = (b && b.unit) || "pages";
    if (unit === "location") {
      return {
        unit: "location",
        label: "Posição",
        short: "pos.",
        plural: "posições",
        badge: "Kindle",
        quickSteps: [10, 50, 100],
        maxDefault: 30000
      };
    }
    if (unit === "percent") {
      return {
        unit: "percent",
        label: "Progresso",
        short: "%",
        plural: "%",
        badge: "%",
        quickSteps: [1, 5, 10],
        maxDefault: 100
      };
    }
    return {
      unit: "pages",
      label: "Pág.",
      short: "pág.",
      plural: "páginas",
      badge: "",
      quickSteps: [1, 5, 10],
      maxDefault: 9999
    };
  }

  function computeBookPct(b) {
    if (!b) return 0;
    const unit = b.unit || "pages";
    if (unit === "percent") {
      return Math.min(100, Math.max(0, Math.round(Number(b.manualPct ?? b.currentPage ?? 0))));
    }
    if (b.totalPages) {
      return Math.min(100, Math.max(0, Math.round(((Number(b.currentPage) || 0) / Number(b.totalPages)) * 100)));
    }
    return Math.min(100, Math.max(0, Math.round(Number(b.manualPct) || 0)));
  }

  function formatBookProgressLine(b) {
    const u = getBookUnitMeta(b);
    const bpct = computeBookPct(b);
    if (u.unit === "percent") return `${bpct}% concluído`;
    if (u.unit === "location") {
      const cur = (Number(b.currentPage) || 0).toLocaleString("pt-BR");
      const tot = b.totalPages ? Number(b.totalPages).toLocaleString("pt-BR") : "?";
      return `Posição ${cur} / ${tot} (${bpct}%)`;
    }
    return `${b.currentPage || 0} / ${b.totalPages || "?"} páginas (${bpct}%)`;
  }

  let editingBookId = null;
  let pendingEditBookCoverUpload = null; // { url, storagePath, bucket }
  let editBookModalBound = false;

  function syncEditBookUnitFields() {
    const unitSel = document.getElementById("edit-book-unit");
    const curLbl = document.getElementById("edit-book-current-label");
    const totLbl = document.getElementById("edit-book-total-label");
    const totInp = document.getElementById("edit-book-total");
    const curInp = document.getElementById("edit-book-current");
    if (!unitSel) return;
    const u = unitSel.value || "pages";
    if (u === "location") {
      if (curLbl) curLbl.textContent = "Posição atual";
      if (totLbl) totLbl.textContent = "Total de posições";
      if (totInp) totInp.disabled = false;
      if (curInp) curInp.max = "100000";
    } else if (u === "percent") {
      if (curLbl) curLbl.textContent = "Progresso (%)";
      if (totLbl) totLbl.textContent = "Total (%)";
      if (totInp) {
        totInp.value = "100";
        totInp.disabled = true;
      }
      if (curInp) curInp.max = "100";
    } else {
      if (curLbl) curLbl.textContent = "Página atual";
      if (totLbl) totLbl.textContent = "Total de páginas";
      if (totInp) totInp.disabled = false;
      if (curInp) curInp.max = "50000";
    }
  }

  function bindEditBookModalEventsOnce() {
    if (editBookModalBound) return;
    editBookModalBound = true;
    const modal = document.getElementById("edit-book-modal");
    const form = document.getElementById("edit-book-form");
    const closeBtn = document.getElementById("close-edit-book-modal-btn");
    const cancelBtn = document.getElementById("cancel-edit-book-btn");
    const unitSel = document.getElementById("edit-book-unit");
    const fetchCoverBtn = document.getElementById("edit-book-fetch-cover-btn");
    const coverFileInp = document.getElementById("edit-book-cover-file");
    const clearCoverBtn = document.getElementById("edit-book-clear-cover-btn");

    const closeModal = () => {
      if (modal) modal.hidden = true;
      editingBookId = null;
      pendingEditBookCoverUpload = null;
    };
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (cancelBtn) cancelBtn.addEventListener("click", closeModal);
    if (modal) {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal();
      });
    }
    if (unitSel) unitSel.addEventListener("change", syncEditBookUnitFields);

    if (fetchCoverBtn) {
      fetchCoverBtn.addEventListener("click", async () => {
        const title = (document.getElementById("edit-book-title")?.value || "").trim();
        if (!title) {
          showToast("Digite o título do livro primeiro para buscar a capa.");
          return;
        }
        fetchCoverBtn.disabled = true;
        try {
          const resp = await fetch(`https://openlibrary.org/search.json?title=${encodeURIComponent(title)}&limit=1`);
          const data = await resp.json();
          const doc = data?.docs?.[0];
          if (doc && doc.cover_i) {
            const urlInp = document.getElementById("edit-book-cover-url");
            if (urlInp) urlInp.value = `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`;
            pendingEditBookCoverUpload = null;
            const lbl = document.getElementById("edit-book-upload-label");
            if (lbl) lbl.textContent = "Enviar foto";
            showToast("Capa encontrada automaticamente!");
          } else {
            showToast("Capa não encontrada — você pode colar uma URL ou enviar uma foto.");
          }
        } catch {
          showToast("Não foi possível buscar a capa agora.");
        } finally {
          fetchCoverBtn.disabled = false;
        }
      });
    }

    if (coverFileInp) {
      coverFileInp.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const lbl = document.getElementById("edit-book-upload-label");
        if (lbl) lbl.textContent = "Enviando...";
        try {
          const up = await uploadMediaImage(file, "books");
          pendingEditBookCoverUpload = up;
          const urlInp = document.getElementById("edit-book-cover-url");
          if (urlInp) urlInp.value = up.url || "";
          if (lbl) lbl.textContent = "Foto pronta ✓";
          showToast("Nova capa carregada!");
        } catch {
          pendingEditBookCoverUpload = null;
          if (lbl) lbl.textContent = "Enviar foto";
          showToast("Não foi possível enviar a foto.");
        } finally {
          coverFileInp.value = "";
        }
      });
    }

    if (clearCoverBtn) {
      clearCoverBtn.addEventListener("click", () => {
        pendingEditBookCoverUpload = null;
        const urlInp = document.getElementById("edit-book-cover-url");
        if (urlInp) urlInp.value = "";
        const lbl = document.getElementById("edit-book-upload-label");
        if (lbl) lbl.textContent = "Enviar foto";
      });
    }

    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!editingBookId || !state.reading || !Array.isArray(state.reading.books)) return;
        const bk = state.reading.books.find((x) => x.id === editingBookId);
        if (!bk) return;

        const title = (document.getElementById("edit-book-title")?.value || "").trim();
        if (!title) return;
        const author = (document.getElementById("edit-book-author")?.value || "").trim();
        const format = document.getElementById("edit-book-format")?.value || "fisico";
        const unit = document.getElementById("edit-book-unit")?.value || "pages";
        const status = document.getElementById("edit-book-status")?.value || "lendo";
        const defaultTotal = unit === "location" ? 3500 : unit === "percent" ? 100 : 200;
        const totalPages = unit === "percent" ? 100 : Math.max(1, parseInt(document.getElementById("edit-book-total")?.value, 10) || defaultTotal);
        let currentPage = Math.max(0, parseInt(document.getElementById("edit-book-current")?.value, 10) || 0);
        if (unit === "percent") currentPage = Math.min(100, currentPage);
        else currentPage = Math.min(totalPages, currentPage);

        const prevCurrent = Number(bk.currentPage) || 0;
        const prevStatus = bk.status;
        const manualUrl = (document.getElementById("edit-book-cover-url")?.value || "").trim();

        // Clean up old Storage cover if removed or replaced
        const prevPath = bk.coverStoragePath || "";
        const prevBucket = bk.coverBucket || "rebrain-media";
        if (pendingEditBookCoverUpload) {
          bk.coverUrl = pendingEditBookCoverUpload.url || "";
          bk.coverStoragePath = pendingEditBookCoverUpload.storagePath || "";
          bk.coverBucket = pendingEditBookCoverUpload.bucket || "";
          if (prevPath && prevPath !== bk.coverStoragePath) {
            deleteStorageFile(prevPath, prevBucket);
          }
        } else if (!manualUrl) {
          if (prevPath) deleteStorageFile(prevPath, prevBucket);
          bk.coverUrl = "";
          bk.coverStoragePath = "";
          bk.coverBucket = "";
        } else if (manualUrl !== bk.coverUrl) {
          if (prevPath) deleteStorageFile(prevPath, prevBucket);
          bk.coverUrl = manualUrl;
          bk.coverStoragePath = "";
          bk.coverBucket = "";
        }

        bk.title = title;
        bk.author = author;
        bk.format = format;
        bk.unit = unit;
        bk.totalPages = totalPages;
        bk.status = status;
        if (status === "concluido") {
          bk.currentPage = totalPages;
          bk.manualPct = 100;
          if (!bk.finishedAt) bk.finishedAt = new Date().toLocaleDateString("pt-BR");
        } else {
          bk.currentPage = currentPage;
          bk.manualPct = unit === "percent" ? currentPage : Math.round((currentPage / totalPages) * 100);
        }

        scheduleSave();
        renderReading();
        if (bk.currentPage > prevCurrent || (status === "concluido" && prevStatus !== "concluido")) {
          completeHabitAuto("leitura", `Leitura atualizada: ${bk.title}`);
        }
        closeModal();
        showToast(`Livro "${bk.title}" atualizado ✓`);
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal && !modal.hidden) closeModal();
    });
  }

  function openEditBookModal(bk) {
    if (!bk) return;
    bindEditBookModalEventsOnce();
    const modal = document.getElementById("edit-book-modal");
    if (!modal) return;
    editingBookId = bk.id;
    pendingEditBookCoverUpload = null;

    const fmt = getBookFormatMeta(bk);
    const u = getBookUnitMeta(bk);
    const titleEl = document.getElementById("edit-book-title");
    const authorEl = document.getElementById("edit-book-author");
    const fmtEl = document.getElementById("edit-book-format");
    const unitEl = document.getElementById("edit-book-unit");
    const curEl = document.getElementById("edit-book-current");
    const totEl = document.getElementById("edit-book-total");
    const statusEl = document.getElementById("edit-book-status");
    const coverUrlEl = document.getElementById("edit-book-cover-url");
    const upLbl = document.getElementById("edit-book-upload-label");

    if (titleEl) titleEl.value = bk.title || "";
    if (authorEl) authorEl.value = bk.author || "";
    if (fmtEl) {
      fmtEl.value = fmt.key;
      if (typeof fmtEl._rbSyncLabel === "function") fmtEl._rbSyncLabel();
    }
    if (unitEl) {
      unitEl.value = u.unit;
      if (typeof unitEl._rbSyncLabel === "function") unitEl._rbSyncLabel();
    }
    if (curEl) curEl.value = String(u.unit === "percent" ? computeBookPct(bk) : Number(bk.currentPage) || 0);
    if (totEl) totEl.value = String(bk.totalPages || (u.unit === "location" ? 3500 : u.unit === "percent" ? 100 : 200));
    if (statusEl) {
      statusEl.value = bk.status || "lendo";
      if (typeof statusEl._rbSyncLabel === "function") statusEl._rbSyncLabel();
    }
    if (coverUrlEl) coverUrlEl.value = bk.coverUrl || "";
    if (upLbl) upLbl.textContent = "Enviar foto";
    syncEditBookUnitFields();

    modal.hidden = false;
    setTimeout(() => titleEl?.focus(), 30);
  }

  function renderReading() {
    if (!state.reading) state.reading = createDefaultState().reading;
    const reading = state.reading;
    if (!Array.isArray(reading.weeklyMinutes) || reading.weeklyMinutes.length !== 7) {
      reading.weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
    }
    const readSeries = syncWeeklyArrayFromDateMap(reading.weeklyMinutes, reading.minutesByDate || {});
    const totalRead = readSeries.reduce((a, d) => a + d.minutes, 0);
    const goal = Math.max(15, Number(reading.weeklyGoalMinutes) || 150);
    const pct = Math.min(100, Math.round((totalRead / goal) * 100));
    const totalReadFmt = formatMinutesExact(totalRead, true);

    // Visão Geral card elements
    const homeGoalBadge = document.getElementById("home-reading-goal-badge");
    const homeGoalBar = document.getElementById("home-reading-goal-bar");
    const homeWeeklyLabel = document.getElementById("reading-weekly-label");
    if (homeGoalBadge) homeGoalBadge.textContent = `${totalReadFmt} / ${goal} min`;
    if (homeGoalBar) homeGoalBar.style.width = `${pct}%`;
    if (homeWeeklyLabel) homeWeeklyLabel.textContent = `${totalReadFmt} lidos esta semana`;

    // Active book summary on Visão Geral
    const books = reading.books || [];
    const currentBook = books.find((b) => b.status === "lendo") || books[0];
    const bookBox = document.getElementById("home-current-book-box");
    const authorEl = document.getElementById("home-book-author");
    if (bookBox) {
      if (currentBook) {
        const bookPct = computeBookPct(currentBook);
        const progLine = formatBookProgressLine(currentBook);
        if (authorEl) authorEl.textContent = currentBook.author ? `Lendo agora · ${currentBook.author}` : "Lendo agora";
        bookBox.innerHTML = `
          <div class="flex items-start justify-between gap-2">
            <div>
              <p class="font-title text-title-md">${escapeHtml(currentBook.title)}</p>
              <p class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">${escapeHtml(progLine)}</p>
            </div>
            <button type="button" id="home-open-book-nb" class="shrink-0 font-label text-label-sm text-light-primary dark:text-soft-neon-pink hover:underline cursor-pointer">Caderno →</button>
          </div>
          <div class="w-full h-2 rounded-full bg-light-primary-container dark:bg-dark-surface overflow-hidden">
            <div class="h-full rounded-full bg-vibrant-rose dark:bg-soft-neon-pink" style="width:${bookPct}%"></div>
          </div>`;
        const openBtn = document.getElementById("home-open-book-nb");
        if (openBtn) {
          openBtn.addEventListener("click", () =>
            openOrCreateNotebookForTopic(currentBook.title, "Leitura", "leitura")
          );
        }
      } else {
        if (authorEl) authorEl.textContent = "Adicione seu livro atual na aba Leitura";
        bookBox.innerHTML = `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Nenhum livro cadastrado ainda. Clique no indicador acima para adicionar um livro.</p>`;
      }
    }

    // 7-day bars (rolling real last 7 days — Visão Geral & Leitura view)
    const homeBars = document.getElementById("reading-seven-day-bars");
    const viewBars = document.getElementById("reading-view-bars");
    if (homeBars) homeBars.innerHTML = renderSevenDayBarsHtml(readSeries, { minMax: 30, showValues: false });
    if (viewBars) viewBars.innerHTML = renderSevenDayBarsHtml(readSeries, { minMax: 30, showValues: true });

    // Dedicated Leitura View header & shelf
    const goalInp = document.getElementById("reading-goal-input");
    const viewTotal = document.getElementById("reading-view-total");
    const viewPct = document.getElementById("reading-view-pct");
    const viewBar = document.getElementById("reading-view-bar");
    const viewSub = document.getElementById("reading-view-week-sub");
    if (goalInp && document.activeElement !== goalInp) goalInp.value = String(goal);
    if (viewTotal) viewTotal.textContent = totalReadFmt;
    if (viewPct) viewPct.textContent = `${pct}% da meta`;
    if (viewBar) viewBar.style.width = `${pct}%`;
    if (viewSub) viewSub.textContent = `${totalReadFmt} de leitura registrados nesta semana (Meta: ${goal} min).`;

    // Reading Session History + book selector for manual session logging
    bindReadingHistoryEventsOnce();
    const bookSelEl = document.getElementById("reading-session-book-select");
    if (bookSelEl) {
      const prevBook = bookSelEl.value;
      const optsHtml =
        books
          .map((b) => `<option value="${escapeHtml(b.title)}">📖 ${escapeHtml(b.title)}</option>`)
          .join("") + `<option value="Leitura livre">📚 Leitura livre</option>`;
      bookSelEl.innerHTML = optsHtml;
      if (prevBook && Array.from(bookSelEl.options).some((o) => o.value === prevBook)) {
        bookSelEl.value = prevBook;
      } else if (currentBook) {
        bookSelEl.value = currentBook.title;
      }
    }

    const histEl = document.getElementById("reading-sessions-history-list");
    if (histEl) {
      const sessList = Array.isArray(reading.sessions) ? reading.sessions : [];
      const tKey = todayKey();
      histEl.innerHTML = sessList.length
        ? sessList
            .slice(0, 30)
            .map((s) => {
              const dLbl = s.date === tKey ? "Hoje" : (s.date || "").split("-").reverse().slice(0, 2).join("/");
              return `<div class="flex items-start justify-between gap-2 px-3 py-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-[13px]">
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">${escapeHtml(formatMinutesExact(s.minutes, true))}</span>
                    <span class="font-medium truncate">📖 ${escapeHtml(s.bookTitle || "Leitura livre")}</span>
                    <span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(dLbl)}${s.time ? ` · ${escapeHtml(s.time)}` : ""}</span>
                  </div>
                  ${s.note ? `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">${escapeHtml(s.note)}</p>` : ""}
                </div>
                <button type="button" data-del-read-sess="${escapeHtml(s.id)}" title="Remover sessão" class="p-1 text-light-on-surface-variant hover:text-error cursor-pointer shrink-0">
                  <span class="material-symbols-outlined text-[16px]">delete</span>
                </button>
              </div>`;
            })
            .join("")
        : `<p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-2 text-center">Nenhuma sessão de leitura salva ainda. Use o cronômetro acima, +15m ou clique em "+ Registrar sessão".</p>`;
      histEl.querySelectorAll("[data-del-read-sess]").forEach((btn) => {
        btn.addEventListener("click", () => deleteReadingSession(btn.dataset.delReadSess));
      });
    }

    // Update shelf tab highlight & counts
    const lendoCount = books.filter((b) => (b.status || "lendo") === "lendo").length;
    const lidosCount = books.filter((b) => b.status === "concluido").length;
    const filaCount = books.filter((b) => b.status === "fila").length;
    document.querySelectorAll(".shelf-tab-btn").forEach((btn) => {
      const tab = btn.dataset.shelfTab;
      const act = tab === activeShelfTab;
      btn.classList.toggle("bg-light-primary-container", act);
      btn.classList.toggle("dark:bg-dark-primary-container", act);
      btn.classList.toggle("text-light-on-primary-container", act);
      btn.classList.toggle("dark:text-dark-on-primary-container", act);
      if (tab === "lendo") btn.textContent = `Lendo agora (${lendoCount})`;
      if (tab === "biblioteca") btn.textContent = `Biblioteca · Lidos (${lidosCount})`;
      if (tab === "fila") btn.textContent = `Quero ler (${filaCount})`;
    });

    const filteredBooks = books.filter((b) => {
      if (activeShelfTab === "biblioteca") return b.status === "concluido";
      if (activeShelfTab === "fila") return b.status === "fila";
      return (b.status || "lendo") === "lendo";
    });

    const sortedBooks = [...filteredBooks].sort((a, b) => {
      if (activeBooksSort === "rating") {
        const scoreDiff = (Number(b.score10) || (b.stars || 0) * 2) - (Number(a.score10) || (a.stars || 0) * 2);
        if (scoreDiff !== 0) return scoreDiff;
        return (b.stars || 0) - (a.stars || 0);
      }
      if (activeBooksSort === "favorites") {
        return Number(!!b.favorite) - Number(!!a.favorite);
      }
      return 0;
    });

    const booksList = document.getElementById("books-list");
    if (booksList) {
      const emptyMsg =
        activeShelfTab === "biblioteca"
          ? "Nenhum livro concluído na sua Biblioteca ainda. Quando terminar uma leitura (ou cadastrar como 'Já li'), ela aparecerá aqui com sua capa, estrelas e ranking."
          : activeShelfTab === "fila"
          ? "Sua lista 'Quero ler' está vazia. Adicione próximas leituras acima!"
          : "Adicione o livro que você está lendo para acompanhar páginas, capa, estrelas e abrir seu caderno de notas.";

      booksList.innerHTML = sortedBooks.length
        ? sortedBooks
            .map((b, idx) => {
              const u = getBookUnitMeta(b);
              const fmt = getBookFormatMeta(b);
              const bpct = computeBookPct(b);
              const starsVal = Number(b.stars) || 0;
              const scoreVal = b.score10 !== undefined && b.score10 !== "" && b.score10 !== null ? b.score10 : "";
              const rankBadge =
                activeBooksSort === "rating"
                  ? `<span class="px-2 py-0.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-[11px]">#${idx + 1}</span>`
                  : "";
              const unitBadge = `<span class="px-2 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-[10px]">${fmt.emoji} ${escapeHtml(fmt.label)}</span>`;
              const coverHtml = b.coverUrl
                ? `<div class="relative w-20 h-28 shrink-0 group">
                    <img src="${escapeHtml(b.coverUrl)}" alt="Capa de ${escapeHtml(b.title)}" class="w-20 h-28 object-cover rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface">
                    <button type="button" data-book-remove-cover="${b.id}" title="Remover imagem da capa" class="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-dark-background/85 text-white hover:bg-error flex items-center justify-center shadow cursor-pointer transition-colors">
                      <span class="material-symbols-outlined text-[13px]">close</span>
                    </button>
                  </div>`
                : `<div class="w-20 h-28 rounded-md bg-light-primary-container dark:bg-dark-primary-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center justify-center p-2 text-center shrink-0">
                    <span class="material-symbols-outlined text-2xl text-vibrant-rose dark:text-soft-neon-pink">auto_stories</span>
                    <span class="font-label text-[10px] text-light-on-primary-container dark:text-dark-on-primary-container line-clamp-2 mt-1">${escapeHtml(b.title)}</span>
                  </div>`;

              const starsHtml = [1, 2, 3, 4, 5]
                .map(
                  (n) =>
                    `<button type="button" data-book-star="${b.id}" data-star-val="${n}" title="${n} estrela(s)" class="text-lg leading-none cursor-pointer transition-transform hover:scale-110 ${
                      n <= starsVal ? "text-vibrant-rose dark:text-soft-neon-pink" : "text-light-outline/40 dark:text-dark-outline/40"
                    }">★</button>`
                )
                .join("");

              const progressLeftLabel =
                u.unit === "percent"
                  ? `<span>Progresso: <strong>${bpct}%</strong></span>`
                  : u.unit === "location"
                  ? `<span>Posição <strong>${(Number(b.currentPage) || 0).toLocaleString("pt-BR")}</strong> <span class="text-light-on-surface-variant dark:text-dark-on-surface-variant">/ ${b.totalPages ? Number(b.totalPages).toLocaleString("pt-BR") : "?"}</span></span>`
                  : `<span>Pág. <strong>${b.currentPage || 0}</strong> <span class="text-light-on-surface-variant dark:text-dark-on-surface-variant">/ ${b.totalPages || "?"}</span></span>`;

              const quickButtonsHtml = u.quickSteps
                .map(
                  (inc) =>
                    `<button type="button" data-book-addpages="${b.id}" data-add-count="${inc}" class="px-2 py-1 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[12px] hover:border-vibrant-rose cursor-pointer">+${inc}${u.unit === "percent" ? "%" : ""}</button>`
                )
                .join("");

              return `
              <div class="p-gutter-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-3">
                <div class="flex gap-3">
                  ${coverHtml}
                  <div class="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5 mb-0.5">
                          ${rankBadge}
                          ${unitBadge}
                          ${b.finishedAt && b.status === "concluido" ? `<span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Lido em ${escapeHtml(b.finishedAt)}</span>` : ""}
                        </div>
                        <h3 class="font-title text-title-md leading-snug line-clamp-2">${escapeHtml(b.title)}</h3>
                        <p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">${escapeHtml(b.author || "Autor não informado")}</p>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" data-edit-book="${b.id}" title="Editar livro" class="p-0.5 text-light-on-surface-variant hover:text-light-primary dark:hover:text-soft-neon-pink cursor-pointer">
                          <span class="material-symbols-outlined text-[16px]">edit</span>
                        </button>
                        <button type="button" data-book-fav="${b.id}" title="Favoritar" class="cursor-pointer ${
                          b.favorite ? "text-vibrant-rose dark:text-soft-neon-pink" : "text-light-outline/50 hover:text-vibrant-rose"
                        }">
                          <span class="material-symbols-outlined text-[18px]" style="font-variation-settings:'FILL' ${b.favorite ? 1 : 0};">favorite</span>
                        </button>
                        <button type="button" data-del-book="${b.id}" title="Remover livro" class="text-light-on-surface-variant hover:text-error cursor-pointer">×</button>
                      </div>
                    </div>

                    <!-- Estrelas & Nota (0-10) -->
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div class="inline-flex items-center gap-0.5" aria-label="Avaliação em estrelas">${starsHtml}</div>
                      <label class="inline-flex items-center gap-1 font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <span>Nota:</span>
                        <input type="number" min="0" max="10" step="0.5" placeholder="—" value="${scoreVal}" data-book-score="${b.id}" class="w-14 rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-1.5 py-0.5 text-center font-mono text-[12px]">
                        <span>/10</span>
                      </label>
                    </div>
                  </div>
                </div>

                ${
                  b.status !== "concluido"
                    ? `<div class="flex flex-col gap-1.5">
                        <div class="flex items-center justify-between gap-2 font-mono text-mono-sm">
                          ${progressLeftLabel}
                          <span class="font-semibold text-light-primary dark:text-soft-neon-pink">${bpct}%</span>
                        </div>
                        <div class="w-full h-2 rounded-full bg-light-primary-container dark:bg-dark-surface overflow-hidden">
                          <div class="h-full rounded-full bg-vibrant-rose dark:bg-soft-neon-pink transition-all" style="width:${bpct}%"></div>
                        </div>
                      </div>`
                    : ""
                }

                <div class="flex flex-col gap-2 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                      ${
                        b.status !== "concluido"
                          ? `${quickButtonsHtml}
                             <button type="button" data-book-edit-toggle="${b.id}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-light-primary-container/70 dark:bg-dark-primary-container/70 text-light-on-primary-container dark:text-dark-on-primary-container font-label text-[11px] hover:opacity-90 cursor-pointer">
                               <span class="material-symbols-outlined text-[14px]">tune</span>
                               <span>${u.unit === "location" ? "Pos / %" : "Pág / Pos / %"}</span>
                             </button>
                             <button type="button" data-book-finish="${b.id}" title="Marcar livro como concluído" class="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[11px] hover:opacity-90 cursor-pointer">
                               <span class="material-symbols-outlined text-[14px]">check</span>
                               <span>Concluído</span>
                             </button>`
                          : ""
                      }
                      <select data-book-status="${b.id}" class="rounded-md border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-[12px] px-2 py-1">
                        <option value="lendo" ${b.status === "lendo" ? "selected" : ""}>Lendo</option>
                        <option value="concluido" ${b.status === "concluido" ? "selected" : ""}>Já li (Biblioteca)</option>
                        <option value="fila" ${b.status === "fila" ? "selected" : ""}>Quero ler</option>
                      </select>
                    </div>
                    <button type="button" data-book-notebook="${b.id}" class="inline-flex items-center gap-1 font-label text-label-sm text-light-primary dark:text-soft-neon-pink hover:underline cursor-pointer">
                      <span class="material-symbols-outlined text-[16px]">edit_note</span>
                      <span>Caderno do livro</span>
                    </button>
                  </div>
                  ${
                    b.status !== "concluido"
                      ? `<form data-book-custom-form="${b.id}" hidden class="flex flex-col gap-2 p-2.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                           <div class="flex flex-wrap items-center gap-1.5">
                             <select data-book-format-switch="${b.id}" title="Formato / onde está lendo" class="rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-[11px] px-2 py-1">
                               ${Object.entries(BOOK_FORMATS)
                                 .map(([fk, fv]) => `<option value="${fk}" ${fmt.key === fk ? "selected" : ""}>${fv.emoji} ${escapeHtml(fv.label)}</option>`)
                                 .join("")}
                             </select>
                             <select data-book-unit-switch="${b.id}" title="Tipo de marcação do progresso" class="rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-[11px] px-2 py-1">
                               <option value="pages" ${u.unit === "pages" ? "selected" : ""}>Páginas</option>
                               <option value="location" ${u.unit === "location" ? "selected" : ""}>Posição (loc)</option>
                               <option value="percent" ${u.unit === "percent" ? "selected" : ""}>Porcentagem (%)</option>
                             </select>
                             ${
                               u.unit !== "percent"
                                 ? `<label class="inline-flex items-center gap-1 text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                      <span>Total:</span>
                                      <input type="number" min="1" max="100000" value="${b.totalPages || ""}" placeholder="${u.unit === "location" ? "Ex.: 4200" : "Ex.: 300"}" data-book-total-edit="${b.id}" class="w-20 rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container font-mono text-[11px] px-1.5 py-1 text-center">
                                    </label>`
                                 : ""
                             }
                           </div>
                           <div class="flex flex-wrap items-center gap-1.5">
                             <select data-book-custom-mode="${b.id}" class="rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-[12px] px-2 py-1">
                               <option value="add">Somar ${u.plural} (+)</option>
                               <option value="page">${u.unit === "location" ? "Ir para posição" : u.unit === "percent" ? "Definir %" : "Ir para página"}</option>
                               ${u.unit !== "percent" ? `<option value="pct">Definir %</option>` : ""}
                             </select>
                             <input type="number" min="0" max="${u.unit === "percent" ? 100 : b.totalPages || u.maxDefault}" placeholder="${u.unit === "location" ? "Ex.: 80" : "Ex.: 15"}" data-book-custom-val="${b.id}" class="w-24 rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container font-mono text-[12px] px-2 py-1 text-center">
                             <button type="submit" class="px-3 py-1 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[12px] hover:opacity-90 cursor-pointer">Aplicar</button>
                           </div>
                         </form>`
                      : ""
                  }
                </div>
              </div>`;
            })
            .join("")
        : `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant col-span-2 py-2">${emptyMsg}</p>`;

      booksList.querySelectorAll("[data-book-star]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const bk = state.reading.books.find((x) => x.id === btn.dataset.bookStar);
          if (!bk) return;
          bk.stars = Number(btn.dataset.starVal);
          if (bk.score10 === undefined || bk.score10 === "") bk.score10 = bk.stars * 2;
          scheduleSave();
          renderReading();
        });
      });

      booksList.querySelectorAll("[data-book-score]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const bk = state.reading.books.find((x) => x.id === inp.dataset.bookScore);
          if (!bk) return;
          const v = inp.value === "" ? "" : Math.min(10, Math.max(0, Number(inp.value)));
          bk.score10 = v;
          if (v !== "") bk.stars = Math.max(1, Math.min(5, Math.round(v / 2)));
          scheduleSave();
          renderReading();
        });
      });

      booksList.querySelectorAll("[data-book-fav]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const bk = state.reading.books.find((x) => x.id === btn.dataset.bookFav);
          if (!bk) return;
          bk.favorite = !bk.favorite;
          scheduleSave();
          renderReading();
        });
      });

      booksList.querySelectorAll("[data-book-edit-toggle]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const form = booksList.querySelector(`[data-book-custom-form="${btn.dataset.bookEditToggle}"]`);
          if (!form) return;
          form.hidden = !form.hidden;
          if (!form.hidden) {
            const inp = form.querySelector(`[data-book-custom-val]`);
            if (inp) inp.focus();
          }
        });
      });

      booksList.querySelectorAll("[data-edit-book]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const bk = state.reading.books.find((x) => x.id === btn.dataset.editBook);
          if (bk) openEditBookModal(bk);
        });
      });

      booksList.querySelectorAll("[data-book-remove-cover]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const bk = state.reading.books.find((x) => x.id === btn.dataset.bookRemoveCover);
          if (!bk) return;
          if (bk.coverStoragePath) {
            deleteStorageFile(bk.coverStoragePath, bk.coverBucket || "rebrain-media");
          }
          bk.coverUrl = "";
          bk.coverStoragePath = "";
          bk.coverBucket = "";
          scheduleSave();
          renderReading();
          showToast(`Capa removida de "${bk.title}".`);
        });
      });

      booksList.querySelectorAll("[data-book-format-switch]").forEach((sel) => {
        sel.addEventListener("change", () => {
          const id = sel.dataset.bookFormatSwitch;
          const bk = state.reading.books.find((x) => x.id === id);
          if (!bk) return;
          bk.format = sel.value || "fisico";
          scheduleSave();
          renderReading();
          const formAfter = document.querySelector(`[data-book-custom-form="${id}"]`);
          if (formAfter) formAfter.hidden = false;
          const fMeta = getBookFormatMeta(bk);
          showToast(`Formato alterado para ${fMeta.emoji} ${fMeta.label}.`);
        });
      });

      booksList.querySelectorAll("[data-book-unit-switch]").forEach((sel) => {
        sel.addEventListener("change", () => {
          const id = sel.dataset.bookUnitSwitch;
          const bk = state.reading.books.find((x) => x.id === id);
          if (!bk) return;
          const newUnit = sel.value || "pages";
          const curPct = computeBookPct(bk);
          bk.unit = newUnit;
          if (newUnit === "percent") {
            bk.manualPct = curPct;
            bk.totalPages = 100;
            bk.currentPage = curPct;
          } else if (newUnit === "location" && (!bk.totalPages || bk.totalPages === 100)) {
            bk.totalPages = 3500;
            bk.currentPage = Math.round((curPct / 100) * bk.totalPages);
          } else if (newUnit === "pages" && (!bk.totalPages || bk.totalPages === 100)) {
            bk.totalPages = 250;
            bk.currentPage = Math.round((curPct / 100) * bk.totalPages);
          }
          scheduleSave();
          renderReading();
          const formAfter = document.querySelector(`[data-book-custom-form="${id}"]`);
          if (formAfter) formAfter.hidden = false;
          showToast(`Acompanhamento alterado para ${newUnit === "location" ? "Posição (Kindle)" : newUnit === "percent" ? "Porcentagem (%)" : "Páginas"}.`);
        });
      });

      booksList.querySelectorAll("[data-book-total-edit]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const bk = state.reading.books.find((x) => x.id === inp.dataset.bookTotalEdit);
          if (!bk) return;
          const v = Math.max(1, parseInt(inp.value, 10) || 1);
          bk.totalPages = v;
          if ((bk.currentPage || 0) > v) bk.currentPage = v;
          scheduleSave();
          renderReading();
          const formAfter = document.querySelector(`[data-book-custom-form="${bk.id}"]`);
          if (formAfter) formAfter.hidden = false;
        });
      });

      booksList.querySelectorAll("[data-book-custom-mode]").forEach((sel) => {
        sel.addEventListener("change", () => {
          const id = sel.dataset.bookCustomMode;
          const bk = state.reading.books.find((x) => x.id === id);
          const inp = booksList.querySelector(`[data-book-custom-val="${id}"]`);
          if (!inp || !bk) return;
          const u = getBookUnitMeta(bk);
          if (sel.value === "pct" || u.unit === "percent") {
            inp.max = "100";
            inp.placeholder = "0-100%";
            inp.value = String(computeBookPct(bk));
          } else if (sel.value === "page") {
            inp.max = String(bk.totalPages || u.maxDefault);
            inp.placeholder = `Até ${bk.totalPages || "?"}`;
            inp.value = String(bk.currentPage || 0);
          } else {
            inp.max = String(bk.totalPages || u.maxDefault);
            inp.placeholder = u.unit === "location" ? "Ex.: 80" : "Ex.: 15";
            inp.value = "";
          }
        });
      });

      booksList.querySelectorAll("[data-book-custom-form]").forEach((form) => {
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const id = form.dataset.bookCustomForm;
          const bk = state.reading.books.find((x) => x.id === id);
          if (!bk) return;
          const u = getBookUnitMeta(bk);
          const modeSel = form.querySelector(`[data-book-custom-mode="${id}"]`);
          const valInp = form.querySelector(`[data-book-custom-val="${id}"]`);
          const totalInp = form.querySelector(`[data-book-total-edit="${id}"]`);
          if (totalInp && totalInp.value && u.unit !== "percent") {
            bk.totalPages = Math.max(1, parseInt(totalInp.value, 10) || bk.totalPages || 200);
          }
          const mode = (modeSel && modeSel.value) || "add";
          const raw = parseInt(valInp && valInp.value, 10);
          if (Number.isNaN(raw) || raw < 0) {
            showToast("Informe um número válido.");
            return;
          }
          let habitNote = "";
          if (mode === "pct" || (u.unit === "percent" && mode === "page")) {
            const pctVal = Math.min(100, Math.max(0, raw));
            bk.manualPct = pctVal;
            if (u.unit === "percent") {
              bk.currentPage = pctVal;
              bk.totalPages = 100;
            } else if (bk.totalPages) {
              bk.currentPage = Math.round((pctVal / 100) * bk.totalPages);
            }
            habitNote = `${pctVal}% lido em ${bk.title}`;
            if (pctVal >= 100) {
              bk.status = "concluido";
              bk.finishedAt = new Date().toLocaleDateString("pt-BR");
              showToast(`Parabéns! "${bk.title}" movido para sua Biblioteca!`);
            } else {
              showToast(`Progresso atualizado: ${pctVal}%${u.unit !== "percent" && bk.totalPages ? ` (${u.short} ${bk.currentPage})` : ""}`);
            }
          } else if (u.unit === "percent" && mode === "add") {
            const addPct = Math.max(1, raw);
            const pctVal = Math.min(100, computeBookPct(bk) + addPct);
            bk.manualPct = pctVal;
            bk.currentPage = pctVal;
            bk.totalPages = 100;
            habitNote = `+${addPct}% em ${bk.title} (${pctVal}%)`;
            if (pctVal >= 100) {
              bk.status = "concluido";
              bk.finishedAt = new Date().toLocaleDateString("pt-BR");
              showToast(`Parabéns! "${bk.title}" movido para sua Biblioteca!`);
            } else {
              showToast(`+${addPct}% registrados (${pctVal}%)!`);
            }
          } else if (mode === "page") {
            bk.currentPage = bk.totalPages ? Math.min(bk.totalPages, raw) : raw;
            habitNote = `Leitura até ${u.short} ${bk.currentPage} em ${bk.title}`;
            if (bk.totalPages && bk.currentPage >= bk.totalPages) {
              bk.status = "concluido";
              bk.finishedAt = new Date().toLocaleDateString("pt-BR");
              showToast(`Parabéns! "${bk.title}" movido para sua Biblioteca!`);
            } else {
              showToast(`Progresso atualizado: ${u.label} ${bk.currentPage}`);
            }
          } else {
            const addN = Math.max(1, raw);
            bk.currentPage = bk.totalPages ? Math.min(bk.totalPages, (bk.currentPage || 0) + addN) : (bk.currentPage || 0) + addN;
            habitNote = `+${addN} ${u.short} em ${bk.title}`;
            if (bk.totalPages && bk.currentPage >= bk.totalPages) {
              bk.status = "concluido";
              bk.finishedAt = new Date().toLocaleDateString("pt-BR");
              showToast(`Parabéns! "${bk.title}" movido para sua Biblioteca!`);
            } else {
              showToast(`+${addN} ${u.plural} registradas (${u.short} ${bk.currentPage})!`);
            }
          }
          addXP(15, 0);
          scheduleSave();
          renderReading();
          completeHabitAuto("leitura", habitNote);
        });
      });

      booksList.querySelectorAll("[data-book-addpages]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const bk = state.reading.books.find((x) => x.id === btn.dataset.bookAddpages);
          if (!bk) return;
          const u = getBookUnitMeta(bk);
          const inc = Math.max(1, Number(btn.dataset.addCount) || u.quickSteps[0]);
          if (u.unit === "percent") {
            const nextPct = Math.min(100, computeBookPct(bk) + inc);
            bk.manualPct = nextPct;
            bk.currentPage = nextPct;
            bk.totalPages = 100;
            if (nextPct >= 100) {
              bk.status = "concluido";
              bk.finishedAt = new Date().toLocaleDateString("pt-BR");
              showToast(`Livro "${bk.title}" movido para sua Biblioteca!`);
            } else {
              showToast(`+${inc}% em "${bk.title}" (${nextPct}%)`);
            }
          } else {
            bk.currentPage = Math.min(bk.totalPages || u.maxDefault, (bk.currentPage || 0) + inc);
            if (bk.totalPages && bk.currentPage >= bk.totalPages) {
              bk.status = "concluido";
              bk.finishedAt = new Date().toLocaleDateString("pt-BR");
              showToast(`Livro "${bk.title}" movido para sua Biblioteca!`);
            } else {
              showToast(`+${inc} ${u.short} em "${bk.title}" (${u.short} ${bk.currentPage})`);
            }
          }
          addXP(inc >= u.quickSteps[2] ? 15 : 8, 0);
          scheduleSave();
          renderReading();
          completeHabitAuto("leitura", `+${inc} ${u.short} em ${bk.title}`);
        });
      });

      booksList.querySelectorAll("[data-book-finish]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const bk = state.reading.books.find((x) => x.id === btn.dataset.bookFinish);
          if (!bk) return;
          bk.status = "concluido";
          bk.manualPct = 100;
          if (bk.totalPages) bk.currentPage = bk.totalPages;
          bk.finishedAt = new Date().toLocaleDateString("pt-BR");
          addXP(40, 0);
          scheduleSave();
          renderReading();
          completeHabitAuto("leitura", `Livro concluído: ${bk.title}`);
          showToast(`Parabéns! "${bk.title}" concluído e movido para sua Biblioteca! 🎉`);
        });
      });

      booksList.querySelectorAll("[data-book-status]").forEach((sel) => {
        sel.addEventListener("change", () => {
          const bk = state.reading.books.find((x) => x.id === sel.dataset.bookStatus);
          if (!bk) return;
          bk.status = sel.value;
          if (bk.status === "concluido") {
            bk.manualPct = 100;
            if (bk.totalPages) bk.currentPage = bk.totalPages;
            if (!bk.finishedAt) bk.finishedAt = new Date().toLocaleDateString("pt-BR");
            completeHabitAuto("leitura", `Livro concluído: ${bk.title}`);
          }
          scheduleSave();
          renderReading();
        });
      });

      booksList.querySelectorAll("[data-book-notebook]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const bk = state.reading.books.find((x) => x.id === btn.dataset.bookNotebook);
          if (bk) openOrCreateNotebookForTopic(bk.title, "Leitura", "leitura");
        });
      });

      booksList.querySelectorAll("[data-del-book]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const target = state.reading.books.find((x) => x.id === btn.dataset.delBook);
          if (target && target.coverStoragePath) {
            deleteStorageFile(target.coverStoragePath, target.coverBucket || "rebrain-media");
          }
          state.reading.books = state.reading.books.filter((x) => x.id !== btn.dataset.delBook);
          scheduleSave();
          renderReading();
          showToast("Livro removido da estante.");
        });
      });
    }
  }

  function getRoutineLinkedHabit(item) {
    if (!item || !state.habits || !Array.isArray(state.habits.items)) return null;
    const byIdMap = {
      r1: "temas",
      r2: "caderno",
      r3: "idiomas",
      r4: "flashcards",
      r5: "leitura",
      r6: "digitacao",
      r7: "jogos"
    };
    const mappedKey = byIdMap[item.id];
    if (mappedKey) {
      const exact = state.habits.items.find((h) => h.autoKey === mappedKey);
      if (exact) return exact;
    }
    const matched = matchAgendaEventToHabit({ summary: `${item.text || ""} ${item.badge || ""}` });
    return matched ? matched.habit : null;
  }

  function renderRoutine() {
    const list = document.getElementById("routine-list");
    if (!list) return;
    const items = state.routine || [];
    const last7 = lastNDaysKeys(7);
    const completions = (state.habits && state.habits.completions) || {};

    const enriched = items.map((item) => {
      const linkedHabit = getRoutineLinkedHabit(item);
      let weekDaysDone = 0;
      if (linkedHabit) {
        last7.forEach((d) => {
          if ((completions[d.key] || []).includes(linkedHabit.id)) weekDaysDone++;
        });
      }
      const isDone = linkedHabit ? (weekDaysDone > 0 || !!item.done) : !!item.done;
      return { item, linkedHabit, weekDaysDone, isDone };
    });

    const done = enriched.filter((x) => x.isDone).length;
    const pct = items.length ? Math.round((done / items.length) * 100) : 0;

    document.getElementById("routine-summary").textContent = `${done} de ${items.length} concluídas · ${pct}%`;
    document.getElementById("routine-progress-bar").style.width = `${pct}%`;

    list.innerHTML = enriched
      .map(
        ({ item, weekDaysDone, isDone }) => `
      <div class="flex items-center justify-between gap-2 p-3 rounded-md ${
        isDone
          ? "bg-light-primary-container/45 dark:bg-dark-primary-container/45 border border-vibrant-rose/40"
          : "bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
      } hover:border-vibrant-rose/60 transition-colors">
        <label class="flex items-center gap-3 flex-1 cursor-pointer min-w-0">
          <input type="checkbox" data-routine-id="${item.id}" ${isDone ? "checked" : ""} class="routine-cb w-4 h-4 rounded-sm text-vibrant-rose focus:ring-vibrant-rose shrink-0">
          <span class="font-body text-body-md ${isDone ? "line-through text-light-on-surface-variant dark:text-dark-on-surface-variant" : ""}">${escapeHtml(item.text)}</span>
        </label>
        <div class="flex items-center gap-1.5 shrink-0">
          ${
            weekDaysDone > 0
              ? `<span class="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary">${weekDaysDone}/7d ✓</span>`
              : ""
          }
          <span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(item.badge || "Meta")}</span>
          <button type="button" data-del-routine="${item.id}" title="Remover" class="opacity-50 hover:opacity-100 text-light-on-surface-variant cursor-pointer">
            <span class="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      </div>`
      )
      .join("");

    list.querySelectorAll(".routine-cb").forEach((cb) => {
      cb.addEventListener("change", () => {
        const it = state.routine.find((r) => r.id === cb.dataset.routineId);
        if (!it) return;
        const linkedHabit = getRoutineLinkedHabit(it);
        it.done = cb.checked;
        if (linkedHabit) {
          const today = todayKey();
          state.habits.completions = state.habits.completions || {};
          state.habits.completions[today] = state.habits.completions[today] || [];
          const hasToday = state.habits.completions[today].includes(linkedHabit.id);
          if (cb.checked && !hasToday) {
            toggleHabitDay(linkedHabit.id, today);
          } else if (!cb.checked && hasToday) {
            toggleHabitDay(linkedHabit.id, today);
          } else {
            scheduleSave();
          }
        } else if (cb.checked) {
          addXP(15, 0);
        } else {
          scheduleSave();
        }
        renderRoutine();
      });
    });

    list.querySelectorAll("[data-del-routine]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.routine = state.routine.filter((r) => r.id !== btn.dataset.delRoutine);
        scheduleSave();
        renderRoutine();
      });
    });
  }

  // ==================== TEMAS & ORATÓRIA ====================
  let studioManageCatsMode = false;

  function getActiveStudioCategories() {
    const hidden = new Set((state.studio && state.studio.hiddenCategories) || []);
    const base = ALL_CATEGORIES.filter((c) => !hidden.has(c.id));
    const custom = ((state.studio && state.studio.customCategories) || []).map((c) => ({
      ...c,
      icon: c.icon || "bookmark",
      isCustom: true
    }));
    return [...base, ...custom];
  }

  function renderStudioMaterials() {
    const listEl = document.getElementById("custom-materials-list");
    if (!listEl) return;
    const mats = (state.studio && state.studio.materials) || [];
    listEl.innerHTML = mats.length
      ? mats
          .map(
            (m) => `<div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
              <a href="${escapeHtml(m.url || "#")}" target="_blank" rel="noopener" class="inline-flex items-center gap-2 min-w-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-soft-neon-pink">
                <span class="material-symbols-outlined text-[18px] text-vibrant-rose dark:text-soft-neon-pink shrink-0">${m.kind === "file" ? "description" : "link"}</span>
                <span class="truncate font-medium">${escapeHtml(m.title || "Material de estudo")}</span>
                <span class="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant shrink-0">${escapeHtml(m.badge || (m.kind === "file" ? "Arquivo" : "Link"))}</span>
              </a>
              <button type="button" data-del-material="${m.id}" title="Remover material" class="p-1 text-light-on-surface-variant hover:text-error cursor-pointer shrink-0">
                <span class="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>`
          )
          .join("")
      : `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Nenhuma apostila ou link salvo ainda.</p>`;

    listEl.querySelectorAll("[data-del-material]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = (state.studio.materials || []).find((x) => x.id === btn.dataset.delMaterial);
        if (target && target.storagePath) {
          deleteStorageFile(target.storagePath, target.bucket || "rebrain-media");
        }
        state.studio.materials = (state.studio.materials || []).filter((x) => x.id !== btn.dataset.delMaterial);
        scheduleSave();
        renderStudioMaterials();
      });
    });
  }

  function renderStudio() {
    const mode = state.studio.mode || "pesquisa";

    document.querySelectorAll(".studio-mode-btn").forEach((btn) => {
      const active = btn.dataset.studioMode === mode;
      btn.classList.toggle("bg-light-primary-container", active);
      btn.classList.toggle("dark:bg-dark-primary-container", active);
      btn.classList.toggle("text-light-on-primary-container", active);
      btn.classList.toggle("dark:text-dark-on-primary-container", active);
      btn.classList.toggle("text-light-on-surface-variant", !active);
      btn.classList.toggle("dark:text-dark-on-surface-variant", !active);
    });

    const catsCard = document.getElementById("studio-categories-card");
    const customCard = document.getElementById("studio-custom-card");
    catsCard.hidden = mode === "custom";
    customCard.hidden = mode !== "custom";

    // Timers labels
    const rMin = state.studio.researchMinutes || 10;
    const sMin = state.studio.speakMinutes || 1;
    document.getElementById("timer-summary-chip").textContent = `Pesquisa ${rMin}m · Fala ${sMin}m`;
    document.getElementById("research-btn-label").textContent = `Pesquisar · ${rMin} min`;
    document.getElementById("speak-btn-label").textContent = `Falar & Gravar · ${sMin} min`;
    document.getElementById("start-research-btn").hidden = mode === "improviso";

    const instructionEl = document.getElementById("studio-instruction");
    if (mode === "improviso") {
      instructionEl.textContent = "Modo Improviso: gire um tema e fale imediatamente seguindo o Arco da Fala (O quê? → Por que importa? → E agora?).";
    } else if (mode === "custom") {
      instructionEl.textContent = "Use quando estiver em um determinado mood ou quiser estudar para algum curso, prova ou assunto específico — com suporte às suas apostilas.";
    } else {
      instructionEl.textContent = `Modo Pesquisa Profunda: gire um assunto, pesquise por ${rMin} min anotando links e depois explique por ${sMin} min gravando sua voz.`;
    }

    // Category filter pills (customizable per user!)
    const visibleCats = getActiveStudioCategories();
    const visibleIds = new Set(visibleCats.map((c) => c.id));
    state.studio.selectedCategories = (state.studio.selectedCategories || []).filter((id) => visibleIds.has(id));
    const selected = state.studio.selectedCategories;
    const allBtn = document.getElementById("cat-all-btn");
    const isAll = selected.length === 0;
    allBtn.className = `px-3 py-1 rounded-full font-label text-label-sm border transition-colors cursor-pointer ${
      isAll
        ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent"
        : "border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-vibrant-rose"
    }`;

    const restoreBtn = document.getElementById("studio-restore-cats-btn");
    if (restoreBtn) restoreBtn.hidden = !((state.studio.hiddenCategories || []).length > 0);

    const manageLbl = document.getElementById("studio-manage-cats-label");
    if (manageLbl) manageLbl.textContent = studioManageCatsMode ? "Concluir remoção" : "Remover áreas";

    document.getElementById("selected-cats-count").textContent = isAll
      ? `Todas as áreas (${visibleCats.length})`
      : `${selected.length} selecionada(s)`;

    const pillsContainer = document.getElementById("category-pills-container");
    pillsContainer.innerHTML = visibleCats.length
      ? visibleCats
          .map((cat) => {
            const active = selected.includes(cat.id);
            return `<span class="inline-flex items-center rounded-full border transition-colors ${
              active
                ? "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border-vibrant-rose"
                : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-vibrant-rose/60"
            }">
              <button type="button" data-cat-id="${cat.id}" class="cat-pill inline-flex items-center gap-1.5 px-3 py-1.5 font-label text-label-sm cursor-pointer">
                <span class="material-symbols-outlined text-[15px]">${cat.icon}</span>
                <span>${escapeHtml(cat.name)}</span>
              </button>
              ${
                studioManageCatsMode
                  ? `<button type="button" data-remove-cat="${cat.id}" data-is-custom="${cat.isCustom ? "1" : "0"}" title="Remover área" class="pr-2.5 pl-0.5 text-error hover:opacity-75 cursor-pointer font-bold">×</button>`
                  : ""
              }
            </span>`;
          })
          .join("")
      : `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Nenhuma área ativa. Clique em "+ Nova área" ou "Restaurar padrões".</p>`;

    pillsContainer.querySelectorAll(".cat-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.catId;
        const idx = state.studio.selectedCategories.indexOf(id);
        if (idx >= 0) state.studio.selectedCategories.splice(idx, 1);
        else state.studio.selectedCategories.push(id);
        scheduleSave();
        renderStudio();
      });
    });

    pillsContainer.querySelectorAll("[data-remove-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.removeCat;
        if (btn.dataset.isCustom === "1") {
          state.studio.customCategories = (state.studio.customCategories || []).filter((c) => c.id !== id);
        } else {
          state.studio.hiddenCategories = state.studio.hiddenCategories || [];
          if (!state.studio.hiddenCategories.includes(id)) state.studio.hiddenCategories.push(id);
        }
        state.studio.selectedCategories = (state.studio.selectedCategories || []).filter((x) => x !== id);
        scheduleSave();
        renderStudio();
        showToast("Área removida da sua lista.");
      });
    });

    // Custom wheel UI
    const customTopics = state.studio.customTopics || [];
    document.getElementById("custom-wheel-counter").textContent = `${customTopics.length} tema(s) na roleta`;
    document.getElementById("custom-wheel-editor").hidden = !!state.studio.customCompact;
    document.getElementById("toggle-custom-compact").textContent = state.studio.customCompact ? "✎ editar temas" : "Pronto";

    const chips = document.getElementById("custom-topics-chips");
    chips.innerHTML = customTopics.length
      ? customTopics
          .map(
            (t, idx) => `
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm">
          <span>${escapeHtml(t)}</span>
          <button type="button" data-del-custom="${idx}" class="hover:opacity-70 cursor-pointer">×</button>
        </span>`
          )
          .join("")
      : `<span class="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Adicione pelo menos 1 tema para girar sua roleta personalizada.</span>`;

    chips.querySelectorAll("[data-del-custom]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.studio.customTopics.splice(Number(btn.dataset.delCustom), 1);
        scheduleSave();
        renderStudio();
      });
    });

    renderStudioMaterials();

    // Current active topic display
    const cur = state.studio.currentTopic;
    if (cur) {
      document.getElementById("active-topic-category").textContent = cur.category;
      document.getElementById("active-topic-title").textContent = cur.title;
      document.getElementById("spin-btn-label").textContent = "Girar novamente";
    } else {
      document.getElementById("active-topic-category").textContent = "Pronto para girar";
      document.getElementById("active-topic-title").textContent = "Gire para descobrir seu próximo tema";
      document.getElementById("spin-btn-label").textContent = "Girar";
    }

    // Saved Pautas
    const saved = state.studio.savedPautas || [];
    document.getElementById("saved-pautas-count").textContent = `${saved.length} salva(s)`;
    const savedList = document.getElementById("saved-pautas-list");
    savedList.innerHTML = saved.length
      ? saved
          .map(
            (p) => `
        <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-[11px]">${escapeHtml(p.category)}</span>
            <span class="font-body text-body-md font-semibold">${escapeHtml(p.title)}</span>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" data-use-pauta="${p.id}" class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink hover:underline cursor-pointer">Selecionar</button>
            <button type="button" data-nb-pauta="${p.id}" class="font-label text-label-sm text-light-on-surface-variant hover:underline cursor-pointer">Caderno</button>
            <button type="button" data-del-pauta="${p.id}" class="text-light-on-surface-variant hover:text-error cursor-pointer">×</button>
          </div>
        </div>`
          )
          .join("")
      : `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Nenhuma pauta salva ainda. Clique em "Salvar pauta" quando um tema chamar sua atenção.</p>`;

    savedList.querySelectorAll("[data-use-pauta]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = state.studio.savedPautas.find((x) => x.id === btn.dataset.usePauta);
        if (p) {
          state.studio.currentTopic = { title: p.title, category: p.category };
          scheduleSave();
          renderStudio();
        }
      });
    });

    savedList.querySelectorAll("[data-nb-pauta]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = state.studio.savedPautas.find((x) => x.id === btn.dataset.nbPauta);
        if (p) openOrCreateNotebookForTopic(p.title, p.category, "tema");
      });
    });

    savedList.querySelectorAll("[data-del-pauta]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.studio.savedPautas = state.studio.savedPautas.filter((x) => x.id !== btn.dataset.delPauta);
        scheduleSave();
        renderStudio();
      });
    });
  }

  function getActiveTopicPool() {
    if (state.studio.mode === "custom") {
      return (state.studio.customTopics || []).map((t) => ({ title: t, category: "Personalizado" }));
    }
    const activeCats = getActiveStudioCategories();
    const sel = state.studio.selectedCategories || [];
    const cats = sel.length ? activeCats.filter((c) => sel.includes(c.id)) : activeCats;
    const pool = [];
    cats.forEach((c) => (c.topics || [c.name]).forEach((t) => pool.push({ title: t, category: c.name })));
    return pool;
  }

  function spinTopic() {
    const pool = getActiveTopicPool();
    if (!pool.length) {
      showToast("Adicione ao menos 1 tema para girar a roleta.");
      return;
    }
    const btn = document.getElementById("spin-topic-btn");
    const titleEl = document.getElementById("active-topic-title");
    const catEl = document.getElementById("active-topic-category");
    btn.disabled = true;
    let ticks = 0;
    const maxTicks = 10;
    const timer = setInterval(() => {
      const sample = pool[Math.floor(Math.random() * pool.length)];
      catEl.textContent = sample.category;
      titleEl.textContent = sample.title;
      ticks++;
      if (ticks >= maxTicks) {
        clearInterval(timer);
        const finalPick = pool[Math.floor(Math.random() * pool.length)];
        state.studio.currentTopic = finalPick;
        titleEl.classList.remove("topic-pop");
        void titleEl.offsetWidth;
        titleEl.classList.add("topic-pop");
        btn.disabled = false;
        playSoftChime("spin");
        scheduleSave();
        renderStudio();
      }
    }, 55);
  }

  // ==================== SESSION MODAL (RESEARCH -> SPEAK + VOICE) ====================
  function ensureNotebookForTopic(title, category, type) {
    let nb = state.notebooks.find((n) => n.title.toLowerCase() === title.toLowerCase());
    if (!nb) {
      nb = {
        id: uid(),
        title,
        category: category || "Geral",
        type: type || "tema",
        status: "em-estudo",
        updatedAt: new Date().toISOString(),
        notes: "",
        aiSummary: "",
        links: [],
        recordings: []
      };
      state.notebooks.unshift(nb);
      scheduleSave();
    }
    return nb;
  }

  function openOrCreateNotebookForTopic(title, category, type) {
    const nb = ensureNotebookForTopic(title, category, type);
    activeNotebookId = nb.id;
    navigateTo("cadernos");
    renderNotebooksView();
  }

  function openSessionModal(phase, customTopicObj = null) {
    const topicObj = customTopicObj || state.studio.currentTopic;
    if (!topicObj) {
      showToast("Gire um tema primeiro antes de iniciar o cronômetro.");
      return;
    }
    const nb = ensureNotebookForTopic(topicObj.title, topicObj.category, topicObj.type || "tema");
    modalState.open = true;
    modalState.topic = topicObj.title;
    modalState.category = topicObj.category;
    modalState.mode = topicObj.type === "idioma" ? "idioma" : state.studio.mode;
    modalState.notebookId = nb.id;
    modalState.paused = false;

    document.getElementById("modal-topic-title").textContent = nb.title;
    document.getElementById("modal-topic-category").textContent = nb.category;
    document.getElementById("modal-scratchpad").value = nb.notes || "";
    document.getElementById("modal-voice-lang").value =
      topicObj.whisperCode || (topicObj.type === "idioma" ? getActiveLanguage().whisperCode || "en" : "pt");
    renderModalQuickLinks(nb);

    document.getElementById("session-modal").hidden = false;
    setModalPhase(phase);
  }

  function setModalPhase(phase) {
    clearInterval(modalState.intervalId);
    modalState.phase = phase;
    modalState.paused = false;

    const badge = document.getElementById("modal-phase-badge");
    const cue = document.getElementById("modal-timer-cue");
    const arc = document.getElementById("modal-speech-arc");
    const voiceBox = document.getElementById("modal-voice-controls");
    const primaryBtn = document.getElementById("modal-primary-action");
    const secondaryBtn = document.getElementById("modal-secondary-action");

    if (phase === "research") {
      const mins = state.studio.researchMinutes || 10;
      modalState.totalSeconds = mins * 60;
      modalState.remainingSeconds = mins * 60;
      badge.textContent = "PESQUISANDO";
      cue.textContent = "Pesquise e anote links ao lado.";
      arc.hidden = true;
      voiceBox.hidden = true;
      primaryBtn.textContent = "Pronto, pesquisei →";
      secondaryBtn.hidden = false;
      secondaryBtn.textContent = "Pausar";
      startModalCountdown();
    } else if (phase === "ready") {
      const sMin = state.studio.speakMinutes || 1;
      modalState.totalSeconds = sMin * 60;
      modalState.remainingSeconds = sMin * 60;
      badge.textContent = "PESQUISA CONCLUÍDA";
      cue.textContent = `Agora: ${sMin} min para explicar.`;
      arc.hidden = false;
      voiceBox.hidden = true;
      primaryBtn.textContent = "Quero falar agora";
      secondaryBtn.hidden = true;
      updateModalTimerUI();
    } else if (phase === "speak") {
      const sMin = state.studio.speakMinutes || 1;
      modalState.totalSeconds = sMin * 60;
      modalState.remainingSeconds = sMin * 60;
      badge.textContent = "FALANDO";
      cue.textContent = "Explique com suas palavras.";
      arc.hidden = false;
      voiceBox.hidden = false;
      primaryBtn.textContent = "Terminei e abrir caderno";
      secondaryBtn.hidden = false;
      secondaryBtn.textContent = "Pausar";
      startModalCountdown();
    }
  }

  function startModalCountdown() {
    updateModalTimerUI();
    modalState.intervalId = setInterval(() => {
      if (modalState.paused) return;
      modalState.remainingSeconds = Math.max(0, modalState.remainingSeconds - 1);
      updateModalTimerUI();
      if (modalState.remainingSeconds <= 0) {
        clearInterval(modalState.intervalId);
        playSoftChime("done");
        if (modalState.phase === "research") {
          setModalPhase("ready");
        } else if (modalState.phase === "speak") {
          if (mediaRecorder && mediaRecorder.state === "recording") {
            stopVoiceRecording();
          }
          showToast("Tempo concluído! Sua explicação está pronta para ir ao caderno.");
        }
      }
    }, 1000);
  }

  function updateModalTimerUI() {
    const mins = Math.floor(modalState.remainingSeconds / 60);
    const secs = modalState.remainingSeconds % 60;
    document.getElementById("modal-timer-text").textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    const ring = document.getElementById("modal-timer-ring");
    const circ = 502.65;
    const progress = modalState.totalSeconds > 0 ? modalState.remainingSeconds / modalState.totalSeconds : 0;
    ring.setAttribute("stroke-dashoffset", String(circ * (1 - progress)));

    // Highlight Speech Arc stage (Unprompted style!)
    const elapsedPct = modalState.totalSeconds > 0 ? 1 - progress : 0;
    const activeStage = elapsedPct < 0.34 ? 0 : elapsedPct < 0.7 ? 1 : 2;
    [0, 1, 2].forEach((idx) => {
      const el = document.getElementById(`arc-step-${idx}`);
      if (!el) return;
      const isCur = modalState.phase === "speak" && idx === activeStage;
      el.className = `px-2 py-1.5 rounded-md font-label text-label-sm transition-colors ${
        isCur
          ? "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-semibold"
          : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
      }`;
    });
  }

  function renderModalQuickLinks(nb) {
    const el = document.getElementById("modal-quick-links-list");
    el.innerHTML = (nb.links || [])
      .map(
        (l) =>
          `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container text-[12px] hover:opacity-85">${escapeHtml(
            l.title || l.url
          )} ↗</a>`
      )
      .join("");
  }

  function closeSessionModal(openNotebookAfter = false) {
    clearInterval(modalState.intervalId);
    if (mediaRecorder && mediaRecorder.state === "recording") {
      stopVoiceRecording();
    }
    const nb = state.notebooks.find((n) => n.id === modalState.notebookId);
    if (nb) {
      nb.notes = document.getElementById("modal-scratchpad").value;
      nb.updatedAt = new Date().toISOString();
      scheduleSave();
    }
    modalState.open = false;
    document.getElementById("session-modal").hidden = true;
    if (openNotebookAfter && nb) {
      state.sessionsCompleted = (state.sessionsCompleted || 0) + 1;
      addXP(45, Math.max(1, state.studio.speakMinutes || 1));
      if (modalState.mode === "idioma") {
        completeHabitAuto("idiomas", `Prática oral: ${nb.title}`);
      } else {
        completeHabitAuto("temas", `Tema estudado: ${nb.title}`);
      }
      activeNotebookId = nb.id;
      navigateTo("cadernos");
      renderNotebooksView();
    }
  }

  // ==================== VOICE RECORDING + TRANSCRIPTION (Desktop, Android & iOS Safari) ====================
  function getSupportedAudioMimeType() {
    if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
      return "";
    }
    const candidates = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4;codecs=mp4a.40.2",
      "audio/mp4",
      "audio/aac",
      "audio/ogg;codecs=opus"
    ];
    return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";
  }

  function audioExtensionForMime(mime) {
    const m = (mime || "").toLowerCase();
    if (m.includes("mp4") || m.includes("m4a") || m.includes("aac")) return "m4a";
    if (m.includes("ogg")) return "ogg";
    return "webm";
  }

  async function toggleVoiceRecording(target) {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      stopVoiceRecording();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast("Microfone indisponível neste navegador.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordedChunks = [];
      recordingTarget = target;
      recordingStartMs = Date.now();

      const mimeType = getSupportedAudioMimeType();
      mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const durationSec = Math.max(1, Math.round((Date.now() - recordingStartMs) / 1000));
        const finalMime = mediaRecorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(recordedChunks, { type: finalMime });
        const skipTranscribe = target === "hobby" && !document.getElementById("hobby-transcribe-toggle")?.checked;
        setRecordingUI(
          target,
          false,
          skipTranscribe
            ? "Salvando gravação de áudio..."
            : runtimeMode === "vercel"
            ? "Transcrevendo áudio com IA..."
            : "Transcrevendo com Whisper local..."
        );
        await uploadAndTranscribe(blob, target, durationSec);
      };

      mediaRecorder.start();
      setRecordingUI(target, true, "Gravando... toque novamente para encerrar.");
    } catch (err) {
      showToast("Permita o acesso ao microfone para gravar sua fala.");
      console.error(err);
    }
  }

  function stopVoiceRecording() {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
    }
  }

  function setRecordingUI(target, isRecording, statusText) {
    if (target === "notebook") {
      const btn = document.getElementById("nb-record-btn");
      document.getElementById("nb-record-icon").textContent = isRecording ? "stop" : "mic";
      document.getElementById("nb-record-label").textContent = isRecording ? "Parar e transcrever" : "Gravar voz & transcrever";
      btn.classList.toggle("mic-recording", isRecording);
      document.getElementById("nb-voice-status").textContent = statusText || "";
    } else if (target === "modal") {
      const btn = document.getElementById("modal-record-toggle");
      document.getElementById("modal-record-icon").textContent = isRecording ? "stop" : "mic";
      document.getElementById("modal-record-label").textContent = isRecording ? "Parar e transcrever" : "Gravar minha fala";
      btn.classList.toggle("mic-recording", isRecording);
      document.getElementById("modal-voice-status").textContent = statusText || "";
    } else if (target === "journal") {
      const btn = document.getElementById("journal-record-btn");
      document.getElementById("journal-record-icon").textContent = isRecording ? "stop" : "mic";
      document.getElementById("journal-record-label").textContent = isRecording ? "Parar e transcrever" : "Falar no diário";
      btn.classList.toggle("mic-recording", isRecording);
      const st = document.getElementById("journal-voice-status");
      if (st) {
        st.textContent = statusText || "";
        st.hidden = !statusText;
      }
    } else if (target === "bible") {
      const btn = document.getElementById("bible-record-btn");
      const icon = document.getElementById("bible-record-icon");
      const lbl = document.getElementById("bible-record-label");
      const st = document.getElementById("bible-voice-status");
      if (icon) icon.textContent = isRecording ? "stop" : "mic";
      if (lbl) lbl.textContent = isRecording ? "Parar e transcrever" : "Falar anotações";
      if (btn) btn.classList.toggle("mic-recording", isRecording);
      if (st) {
        st.textContent = statusText || "";
        st.hidden = !statusText;
      }
    } else if (target === "hobby") {
      const btn = document.getElementById("hobby-record-btn");
      const icon = document.getElementById("hobby-record-icon");
      const lbl = document.getElementById("hobby-record-label");
      const st = document.getElementById("hobby-voice-status");
      if (icon) icon.textContent = isRecording ? "stop" : "mic";
      if (lbl) lbl.textContent = isRecording ? "Parar gravação" : "Gravar áudio";
      if (btn) btn.classList.toggle("mic-recording", isRecording);
      if (st) {
        st.textContent = statusText || "";
        st.hidden = !statusText;
      }
    } else if (target === "mission_learnings") {
      const btn = document.getElementById("mission-learnings-record-btn");
      const icon = document.getElementById("mission-learnings-record-icon");
      const lbl = document.getElementById("mission-learnings-record-label");
      const st = document.getElementById("mission-learnings-voice-status");
      if (icon) icon.textContent = isRecording ? "stop" : "mic";
      if (lbl) lbl.textContent = isRecording ? "Parar e transcrever" : "Falar aprendizados";
      if (btn) btn.classList.toggle("mic-recording", isRecording);
      if (st) {
        st.textContent = statusText || "";
        st.hidden = !statusText;
      }
    }
  }

  async function uploadAndTranscribe(blob, target, durationSec) {
    const isJournal = target === "journal";
    const isBible = target === "bible";
    const isHobby = target === "hobby";
    const isMissionLearnings = target === "mission_learnings";
    const isTextOnlyTarget = isJournal || isBible || isMissionLearnings;
    const nbId = target === "modal" ? modalState.notebookId : isHobby ? activeHobbyNotebookId : activeNotebookId;
    const nb = isTextOnlyTarget ? null : state.notebooks.find((n) => n.id === nbId);
    if (!isTextOnlyTarget && !nb) return;

    const shouldTranscribe = !isHobby || !!document.getElementById("hobby-transcribe-toggle")?.checked;
    const lang =
      isTextOnlyTarget || isHobby
        ? "pt"
        : target === "modal"
        ? document.getElementById("modal-voice-lang").value
        : document.getElementById("nb-voice-lang").value;

    const durLabel = `${Math.floor(durationSec / 60)}m ${durationSec % 60}s`;

    try {
      let data = null;
      let cloudStoragePath = null;
      let cloudSignedUrl = null;

      if (runtimeMode === "vercel") {
        // Upload audio to Supabase Storage ONLY for notebook/hobby targets (avoid orphan audio blobs for Diary/Bible)
        if (!isTextOnlyTarget && supabaseClient && currentUser) {
          try {
            const ext = audioExtensionForMime(blob.type);
            const prefix = isHobby ? "hobby" : "voz";
            const path = `${currentUser.id}/${prefix}_${Date.now()}_${uid().slice(-5)}.${ext}`;
            const { error: upErr } = await supabaseClient.storage
              .from("rebrain-audio")
              .upload(path, blob, { contentType: blob.type || "audio/webm" });
            if (!upErr) {
              cloudStoragePath = path;
              const { data: signed } = await supabaseClient.storage
                .from("rebrain-audio")
                .createSignedUrl(path, 60 * 60 * 12);
              if (signed && signed.signedUrl) cloudSignedUrl = signed.signedUrl;
            }
          } catch {
            // Audio storage optional if bucket not created yet
          }
        }

        if (shouldTranscribe) {
          const audioBase64 = await blobToBase64(blob);
          const headers = { "Content-Type": "application/json" };
          if (currentAccessToken) headers["Authorization"] = `Bearer ${currentAccessToken}`;
          const res = await fetch("/api/transcribe", {
            method: "POST",
            headers,
            body: JSON.stringify({
              audioBase64,
              mimeType: blob.type || "audio/webm",
              language: lang
            })
          });
          data = await res.json();
        } else {
          data = {
            ok: true,
            audioUrl: cloudSignedUrl || URL.createObjectURL(blob),
            transcript: "",
            model: "áudio",
            processingSeconds: 0
          };
        }
      } else if (!shouldTranscribe) {
        // Pure audio save on Local Python server (great for Canto / music practice!)
        const ext = audioExtensionForMime(blob.type);
        const form = new FormData();
        form.append("audio", blob, `hobby.${ext}`);
        try {
          const res = await fetch("/api/upload-audio", { method: "POST", body: form });
          const up = await res.json();
          data = {
            ok: true,
            audioUrl: (up && up.audioUrl) || URL.createObjectURL(blob),
            transcript: "",
            model: "áudio",
            processingSeconds: 0
          };
        } catch {
          data = { ok: true, audioUrl: URL.createObjectURL(blob), transcript: "", model: "áudio", processingSeconds: 0 };
        }
      } else {
        // Local Python faster-whisper flow
        const ext = audioExtensionForMime(blob.type);
        const form = new FormData();
        form.append("audio", blob, `gravacao.${ext}`);
        form.append("language", lang);
        const res = await fetch("/api/transcribe", { method: "POST", body: form });
        data = await res.json();
      }

      if (data && data.ok) {
        if (isJournal) {
          const ta = document.getElementById("journal-body-textarea");
          if (ta && data.transcript) {
            const prefix = ta.value.trim() ? ta.value.trim() + "\n\n" : "";
            ta.value = `${prefix}${data.transcript}`;
          }
          saveJournalEntry(false);
          addXP(20, Math.max(1, Math.round(durationSec / 60)), "Diário por voz");
          setRecordingUI("journal", false, `Transcrito em ${data.processingSeconds}s (${data.model}).`);
          showToast("Fala transcrita e adicionada ao seu diário!");
          return;
        }

        if (isBible) {
          const ta = document.getElementById("bible-notes-input");
          if (ta && data.transcript) {
            const prefix = ta.value.trim() ? ta.value.trim() + "\n\n" : "";
            ta.value = `${prefix}${data.transcript}`;
            ta.focus();
          }
          setRecordingUI("bible", false, `Transcrito em ${data.processingSeconds}s (${data.model}).`);
          showToast("Fala transcrita e adicionada às anotações do devocional!");
          return;
        }

        if (isMissionLearnings) {
          const raw = String(data.transcript || "").trim();
          const fields = [
            document.getElementById("mission-learning-1"),
            document.getElementById("mission-learning-2"),
            document.getElementById("mission-learning-3")
          ].filter(Boolean);
          if (raw && fields.length === 3) {
            const allEmpty = fields.every((f) => !f.value.trim());
            let parts = [];
            if (allEmpty) {
              // Try splitting spoken enumerations like "Primeiro..., segundo..., terceiro..." or "1... 2... 3..." or 3+ sentences
              const enumParts = raw
                .split(/(?:\b(?:primeiro|primeira|segundo|segunda|terceiro|terceira|por fim|e terceiro)\b[:,.\s-]+|(?:^|\s)[123][\.\)\-]\s+)/i)
                .map((s) => s.trim())
                .filter((s) => s.length >= 6);
              if (enumParts.length >= 3) {
                parts = [enumParts[0], enumParts[1], enumParts.slice(2).join(" ")];
              } else {
                const sentParts = raw
                  .split(/(?<=[.!?])\s+/)
                  .map((s) => s.trim())
                  .filter((s) => s.length >= 6);
                if (sentParts.length >= 3) {
                  parts = [sentParts[0], sentParts[1], sentParts.slice(2).join(" ")];
                }
              }
            }
            if (parts.length === 3) {
              fields.forEach((f, idx) => {
                f.value = parts[idx];
              });
            } else {
              const emptyField = fields.find((f) => !f.value.trim()) || fields[2];
              const prefix = emptyField.value.trim() ? emptyField.value.trim() + " " : "";
              emptyField.value = `${prefix}${raw}`;
              emptyField.focus();
            }
          }
          setRecordingUI("mission_learnings", false, "Fala transcrita! Revise os 3 aprendizados abaixo.");
          showToast("Fala transcrita nos campos de aprendizado!");
          return;
        }

        const rec = {
          id: uid(),
          createdAt: new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }),
          durationLabel: durLabel,
          audioUrl: cloudSignedUrl || data.audioUrl || "",
          storagePath: cloudStoragePath || null,
          transcript: shouldTranscribe ? data.transcript || "(nenhuma fala detectada)" : "",
          model: data.model || (shouldTranscribe ? "whisper" : "áudio")
        };
        nb.recordings = nb.recordings || [];
        nb.recordings.unshift(rec);

        if (shouldTranscribe && data.transcript) {
          const prefix = nb.notes ? nb.notes.trim() + "\n\n" : "";
          nb.notes = `${prefix}[Fala · ${rec.createdAt}]\n${data.transcript}`;
        }
        nb.updatedAt = new Date().toISOString();
        addXP(30, Math.max(1, Math.round(durationSec / 60)));
        scheduleSave();

        if (isHobby) {
          const hobby = getActiveHobby();
          setRecordingUI(
            "hobby",
            false,
            shouldTranscribe ? `Transcrito em ${data.processingSeconds}s (${data.model}).` : `Áudio salvo (${durLabel})!`
          );
          showToast(shouldTranscribe ? "Áudio transcrito e salvo no hobby!" : "Gravação de áudio salva no caderno!");
          completeHabitAuto("hobby", `${hobby.name}: áudio gravado em "${nb.title}"`);
          renderHobbies();
          return;
        }

        setRecordingUI(target, false, `Transcrito em ${data.processingSeconds}s (${data.model}).`);
        showToast("Fala transcrita e salva no caderno!");
        completeHabitAuto("caderno", `Gravação de voz em "${nb.title}"`);

        if (target === "modal") {
          document.getElementById("modal-scratchpad").value = nb.notes;
        } else {
          renderNotebookEditor();
        }
      } else {
        setRecordingUI(target, false, (data && data.error) || "Falha na transcrição.");
        showToast((data && data.error) || "Erro ao transcrever.");
      }
    } catch {
      const hint =
        runtimeMode === "vercel"
          ? "Não foi possível transcrever agora. Verifique GEMINI_API_KEY na Vercel."
          : "Servidor Python offline. Rode iniciar_rebrain.bat para ativar o Whisper local.";
      setRecordingUI(target, false, hint);
      showToast(hint);
    }
  }

  // ==================== CADERNOS (NOTEBOOKS) + LLM ENHANCEMENT ====================
  function renderNotebooksView() {
    const query = (document.getElementById("notebook-search").value || "").toLowerCase().trim();

    document.querySelectorAll(".nb-filter-btn").forEach((btn) => {
      const active = btn.dataset.nbFilter === notebookFilter;
      btn.className = `nb-filter-btn px-2.5 py-1 rounded-full font-label text-label-sm border cursor-pointer ${
        active
          ? "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border-vibrant-rose/40"
          : "border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant"
      }`;
    });

    const filtered = state.notebooks.filter((nb) => {
      if (notebookFilter === "tema" && nb.type !== "tema") return false;
      if (notebookFilter === "idioma" && nb.type !== "idioma") return false;
      if (notebookFilter === "leitura" && nb.type !== "leitura") return false;
      if (notebookFilter === "hobby" && nb.type !== "hobby") return false;
      if (notebookFilter === "dominado" && nb.status !== "dominado") return false;
      if (!query) return true;
      return (
        (nb.title || "").toLowerCase().includes(query) ||
        (nb.category || "").toLowerCase().includes(query) ||
        (nb.notes || "").toLowerCase().includes(query)
      );
    });

    const listEl = document.getElementById("notebooks-list");
    listEl.innerHTML = filtered.length
      ? filtered
          .map((nb) => {
            const active = nb.id === activeNotebookId;
            return `<button type="button" data-open-nb="${nb.id}" class="w-full text-left p-3 rounded-md border transition-colors cursor-pointer ${
              active
                ? "bg-light-primary-container dark:bg-dark-primary-container border-vibrant-rose/50"
                : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose/40"
            }">
              <div class="flex items-center justify-between gap-2 mb-1">
                <span class="font-label text-[11px] px-2 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(nb.category || "Geral")}</span>
                <span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${formatDateBR(nb.updatedAt)}</span>
              </div>
              <p class="font-title text-title-md line-clamp-1">${escapeHtml(nb.title || "Sem título")}</p>
              <div class="flex items-center gap-3 mt-1 text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span>🔗 ${(nb.links || []).length}</span>
                <span>🎙️ ${(nb.recordings || []).length}</span>
                ${nb.aiSummary ? "<span>✨ IA</span>" : ""}
              </div>
            </button>`;
          })
          .join("")
      : `<p class="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-4 text-center">Nenhum caderno encontrado.</p>`;

    listEl.querySelectorAll("[data-open-nb]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeNotebookId = btn.dataset.openNb;
        renderNotebooksView();
      });
    });

    renderNotebookEditor();
  }

  function renderNotebookEditor() {
    const nb = state.notebooks.find((n) => n.id === activeNotebookId);
    const emptyEl = document.getElementById("notebook-empty-state");
    const cardEl = document.getElementById("notebook-editor-card");

    if (!nb) {
      emptyEl.hidden = false;
      cardEl.hidden = true;
      return;
    }

    emptyEl.hidden = true;
    cardEl.hidden = false;

    document.getElementById("nb-title-input").value = nb.title || "";
    document.getElementById("nb-type-select").value = nb.type || "tema";
    document.getElementById("nb-category-input").value = nb.category || "";
    document.getElementById("nb-status-select").value = nb.status || "em-estudo";
    document.getElementById("nb-voice-lang").value = nb.type === "idioma" ? "en" : "pt";
    document.getElementById("nb-notes-textarea").value = nb.notes || "";
    document.getElementById("nb-notes-preview").innerHTML = renderSimpleMarkdown(nb.notes || "");

    // AI summary box
    const aiBox = document.getElementById("nb-ai-box");
    if (nb.aiSummary) {
      aiBox.hidden = false;
      document.getElementById("nb-ai-provider").textContent = nb.aiProvider || "IA";
      document.getElementById("nb-ai-rendered").innerHTML = renderSimpleMarkdown(nb.aiSummary);
    } else {
      aiBox.hidden = true;
    }

    // Links list
    const linksEl = document.getElementById("nb-links-list");
    linksEl.innerHTML = (nb.links || []).length
      ? nb.links
          .map(
            (l) => `
        <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
          <a href="${escapeHtml(l.url)}" target="_blank" rel="noopener" class="flex items-center gap-2 min-w-0 flex-1 hover:underline">
            <span class="px-2 py-0.5 rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container text-[11px] font-label shrink-0">${escapeHtml(l.kind || "Link")}</span>
            <span class="font-body text-body-md truncate">${escapeHtml(l.title || l.url)}</span>
          </a>
          <button type="button" data-del-link="${l.id}" class="text-light-on-surface-variant hover:text-error cursor-pointer">×</button>
        </div>`
          )
          .join("")
      : `<p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Nenhum link salvo ainda neste caderno.</p>`;

    linksEl.querySelectorAll("[data-del-link]").forEach((btn) => {
      btn.addEventListener("click", () => {
        nb.links = (nb.links || []).filter((x) => x.id !== btn.dataset.delLink);
        nb.updatedAt = new Date().toISOString();
        scheduleSave();
        renderNotebookEditor();
      });
    });

    // Images & Visual Attachments
    const imgsEl = document.getElementById("nb-images-list");
    if (imgsEl) {
      const imgs = nb.images || [];
      imgsEl.innerHTML = imgs.length
        ? imgs
            .map(
              (im) => `
          <div class="group relative rounded-lg overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container">
            <a href="${escapeHtml(im.url)}" target="_blank" rel="noopener" title="Abrir imagem em tamanho real">
              <img src="${escapeHtml(im.url)}" alt="${escapeHtml(im.name || "Anexo")}" class="w-full h-32 object-cover">
            </a>
            <div class="px-2 py-1.5 flex items-center justify-between gap-1 text-[11px]">
              <span class="truncate text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(im.name || "Imagem")}</span>
              <button type="button" data-del-img="${im.id}" title="Remover imagem" class="text-light-on-surface-variant hover:text-error cursor-pointer">×</button>
            </div>
          </div>`
            )
            .join("")
        : `<p class="col-span-3 font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Nenhuma imagem anexada ainda.</p>`;

      imgsEl.querySelectorAll("[data-del-img]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const target = (nb.images || []).find((x) => x.id === btn.dataset.delImg);
          if (target && target.storagePath) {
            deleteStorageFile(target.storagePath, target.bucket || "rebrain-media");
          }
          nb.images = (nb.images || []).filter((x) => x.id !== btn.dataset.delImg);
          nb.updatedAt = new Date().toISOString();
          scheduleSave();
          renderNotebookEditor();
        });
      });
    }

    // Recordings list
    const recs = nb.recordings || [];
    document.getElementById("nb-recordings-count").textContent = `${recs.length} gravação(ões)`;
    const recsEl = document.getElementById("nb-recordings-list");
    recsEl.innerHTML = recs.length
      ? recs
          .map(
            (r) => `
        <div class="p-3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(r.createdAt)} · ${escapeHtml(r.durationLabel || "")}</span>
            <div class="flex items-center gap-2">
              <button type="button" data-enhance-rec="${r.id}" class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink hover:underline cursor-pointer">✨ Melhorar esta fala</button>
              <button type="button" data-del-rec="${r.id}" class="text-light-on-surface-variant hover:text-error cursor-pointer">×</button>
            </div>
          </div>
          ${r.audioUrl ? `<audio controls src="${escapeHtml(r.audioUrl)}" class="w-full h-9"></audio>` : ""}
          <p class="font-body text-body-md leading-relaxed">${escapeHtml(r.transcript)}</p>
        </div>`
          )
          .join("")
      : `<p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Clique em "Gravar voz & transcrever" para registrar sua explicação em áudio e texto.</p>`;

    recsEl.querySelectorAll("[data-enhance-rec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rec = (nb.recordings || []).find((x) => x.id === btn.dataset.enhanceRec);
        if (rec) enhanceNotebookWithAI(nb, rec.transcript);
      });
    });

    recsEl.querySelectorAll("[data-del-rec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = (nb.recordings || []).find((x) => x.id === btn.dataset.delRec);
        if (target && target.storagePath) {
          deleteStorageFile(target.storagePath, "rebrain-audio");
        }
        nb.recordings = (nb.recordings || []).filter((x) => x.id !== btn.dataset.delRec);
        scheduleSave();
        renderNotebookEditor();
        showToast("Gravação de áudio apagada.");
      });
    });
  }

  async function enhanceNotebookWithAI(nb, customSourceText = null) {
    const sourceText = (customSourceText || nb.notes || "").trim();
    if (!sourceText) {
      showToast("Escreva ou grave uma transcrição antes de aprimorar com IA.");
      return;
    }
    const labelEl = document.getElementById("nb-enhance-label");
    const hobbyBtn = document.getElementById("hobby-enhance-ai-btn");
    if (labelEl) labelEl.textContent = "Organizando com IA...";
    if (hobbyBtn && activeView === "hobbies") hobbyBtn.disabled = true;
    try {
      const headers = { "Content-Type": "application/json" };
      if (currentAccessToken) headers["Authorization"] = `Bearer ${currentAccessToken}`;
      const res = await fetch("/api/enhance", {
        method: "POST",
        headers,
        body: JSON.stringify({
          transcript: sourceText,
          topic: nb.title,
          category: nb.category,
          mode: nb.type === "idioma" ? "idioma" : "tema"
        })
      });
      const data = await res.json();
      if (data.ok) {
        nb.aiSummary = data.structuredNotebook;
        nb.aiProvider = data.provider;
        nb.updatedAt = new Date().toISOString();
        scheduleSave();
        renderNotebookEditor();
        if (nb.type === "hobby") renderHobbyEditor();
        showToast(data.warning || `Caderno aprimorado via ${data.provider}!`);
        completeHabitAuto(nb.type === "hobby" ? "hobby" : "caderno", `Caderno "${nb.title}" aprimorado com IA`);
      } else {
        showToast(data.error || "Não foi possível aprimorar agora.");
      }
    } catch {
      showToast("Não foi possível conectar à IA agora.");
    } finally {
      if (labelEl) labelEl.textContent = "Melhorar caderno com IA";
      if (hobbyBtn) hobbyBtn.disabled = false;
    }
  }

  // ==================== DIÁRIO & REFLEXÕES DIÁRIAS ====================
  const JOURNAL_MOODS = [
    { id: "calma", label: "Calma", emoji: "🌿" },
    { id: "focada", label: "Focada", emoji: "✨" },
    { id: "curiosa", label: "Curiosa", emoji: "🔎" },
    { id: "grata", label: "Grata", emoji: "💛" },
    { id: "cansada", label: "Cansada", emoji: "🌙" }
  ];

  let journalCalYear = new Date().getFullYear();
  let journalCalMonth = new Date().getMonth();

  function getAllJournalMoods() {
    const custom = (state.journal && Array.isArray(state.journal.customMoods) ? state.journal.customMoods : []).map((m) => ({
      ...m,
      isCustom: true
    }));
    return [...JOURNAL_MOODS, ...custom];
  }

  function getEntryMoodIds(entry) {
    if (!entry) return [];
    if (Array.isArray(entry.moods) && entry.moods.length) return [...new Set(entry.moods.filter(Boolean))];
    if (entry.mood) return [entry.mood];
    return [];
  }

  function renderJournalCalendarPopover() {
    const grid = document.getElementById("journal-cal-grid");
    const lbl = document.getElementById("journal-cal-month-label");
    if (!grid || !lbl) return;

    const entriesObj = (state.journal && state.journal.entries) || {};
    const today = todayKey();
    const first = new Date(journalCalYear, journalCalMonth, 1);
    const daysInMonth = new Date(journalCalYear, journalCalMonth + 1, 0).getDate();
    const startDow = first.getDay();

    lbl.textContent = first.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

    const cells = [];
    for (let i = 0; i < startDow; i++) {
      cells.push(`<div></div>`);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dk = `${journalCalYear}-${String(journalCalMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const isSelected = dk === activeJournalDate;
      const isToday = dk === today;
      const hasEntry = !!entriesObj[dk];
      cells.push(`<button type="button" data-jcal-pick="${dk}" class="relative h-8 rounded-full font-mono text-[12px] flex items-center justify-center transition-all cursor-pointer ${
        isSelected
          ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-bold shadow-sm"
          : hasEntry
          ? "bg-light-primary-container/75 dark:bg-dark-primary-container/75 text-light-on-primary-container dark:text-dark-on-primary-container font-semibold hover:opacity-90"
          : isToday
          ? "border border-vibrant-rose text-light-primary dark:text-soft-neon-pink font-semibold"
          : "hover:bg-light-surface-container dark:hover:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface"
      }">
        <span>${d}</span>
        ${hasEntry && !isSelected ? `<span class="absolute bottom-0.5 w-1 h-1 rounded-full bg-vibrant-rose dark:bg-soft-neon-pink"></span>` : ""}
      </button>`);
    }
    grid.innerHTML = cells.join("");

    grid.querySelectorAll("[data-jcal-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeJournalDate = btn.dataset.jcalPick;
        const pop = document.getElementById("journal-cal-popover");
        if (pop) pop.hidden = true;
        renderJournal();
      });
    });
  }

  function getDailyJournalPrompt(offset = 0) {
    const prompts = window.REBRAIN_JOURNAL_PROMPTS || [
      "O que despertou sua curiosidade hoje?"
    ];
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now - startOfYear) / 86400000);
    const idx = (dayOfYear + offset) % prompts.length;
    return prompts[idx < 0 ? idx + prompts.length : idx];
  }

  function getDailyQuote(offset = 0) {
    const quotes = window.REBRAIN_QUOTES || [
      { text: "A disciplina é a ponte entre metas e conquistas.", author: "Jim Rohn" }
    ];
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now - startOfYear) / 86400000);
    const idx = (dayOfYear + offset) % quotes.length;
    return quotes[idx < 0 ? idx + quotes.length : idx];
  }

  function renderJournalQuote() {
    const q = getDailyQuote(journalQuoteOffset);
    const textEl = document.getElementById("journal-quote-text");
    const authorEl = document.getElementById("journal-quote-author");
    if (textEl) textEl.textContent = `"${q.text}"`;
    if (authorEl) authorEl.textContent = `— ${q.author}`;
  }

  function formatPrettyDateKey(dateKey) {
    try {
      const [y, m, d] = dateKey.split("-").map(Number);
      const dt = new Date(y, m - 1, d);
      const str = dt.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      return str.charAt(0).toUpperCase() + str.slice(1);
    } catch {
      return dateKey;
    }
  }

  function renderJournal() {
    if (!state.journal || !state.journal.entries) state.journal = { entries: {}, customMoods: [] };
    if (!Array.isArray(state.journal.customMoods)) state.journal.customMoods = [];
    const entriesObj = state.journal.entries;
    const allKeys = Object.keys(entriesObj).sort().reverse();
    const allMoods = getAllJournalMoods();

    const sideCount = document.getElementById("sidebar-journal-count");
    if (sideCount) sideCount.textContent = String(allKeys.length);

    // Daily prompt banner & bottom Quote of the Day & Weekly Review
    const promptEl = document.getElementById("journal-daily-prompt");
    if (promptEl) promptEl.textContent = getDailyJournalPrompt(journalPromptOffset);
    renderJournalQuote();
    renderJournalWeeklyReview();

    // Entries history list
    const query = (document.getElementById("journal-search")?.value || "").toLowerCase().trim();
    const filteredKeys = allKeys.filter((k) => {
      if (!query) return true;
      const e = entriesObj[k] || {};
      return (
        k.includes(query) ||
        (e.title || "").toLowerCase().includes(query) ||
        (e.body || "").toLowerCase().includes(query) ||
        (e.highlight || "").toLowerCase().includes(query)
      );
    });

    const listEl = document.getElementById("journal-entries-list");
    if (listEl) {
      listEl.innerHTML = filteredKeys.length
        ? filteredKeys
            .map((k) => {
              const e = entriesObj[k];
              const isCur = k === activeJournalDate;
              const mIds = getEntryMoodIds(e);
              const moodBadges = mIds
                .map((id) => allMoods.find((m) => m.id === id))
                .filter(Boolean)
                .slice(0, 3)
                .map((m) => `${m.emoji} ${m.label}`)
                .join(" · ");
              return `<button type="button" data-open-journal="${k}" class="w-full text-left p-3 rounded-md border transition-colors cursor-pointer ${
                isCur
                  ? "bg-light-primary-container dark:bg-dark-primary-container border-vibrant-rose/50"
                  : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose/40"
              }">
                <div class="flex items-center justify-between gap-2 mb-1">
                  <span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${k.split("-").reverse().join("/")}</span>
                  ${moodBadges ? `<span class="text-[11px] font-label truncate max-w-[160px]">${escapeHtml(moodBadges)}</span>` : ""}
                </div>
                <p class="font-title text-title-md line-clamp-1">${escapeHtml(e.title || "Reflexão do dia")}</p>
                <p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2 mt-0.5">${escapeHtml(e.body || e.highlight || "")}</p>
              </button>`;
            })
            .join("")
        : `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-4 text-center">Nenhuma entrada salva ainda. Escreva sua primeira reflexão ao lado.</p>`;

      listEl.querySelectorAll("[data-open-journal]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeJournalDate = btn.dataset.openJournal;
          renderJournal();
        });
      });
    }

    // Active entry editor
    const entry = entriesObj[activeJournalDate] || { title: "", body: "", highlight: "", mood: "", moods: [] };
    const dateInp = document.getElementById("journal-date-input");
    const dateBtnLbl = document.getElementById("journal-date-btn-label");
    const datePretty = document.getElementById("journal-date-pretty");
    const delBtn = document.getElementById("journal-delete-btn");
    if (dateInp) dateInp.value = activeJournalDate;
    if (dateBtnLbl) dateBtnLbl.textContent = activeJournalDate.split("-").reverse().join("/");
    if (datePretty) datePretty.textContent = formatPrettyDateKey(activeJournalDate);
    if (delBtn) delBtn.hidden = !entriesObj[activeJournalDate];

    // Sync calendar popover month to activeJournalDate when closed
    const calPop = document.getElementById("journal-cal-popover");
    if (calPop && calPop.hidden && /^\d{4}-\d{2}-\d{2}$/.test(activeJournalDate)) {
      const [yy, mm] = activeJournalDate.split("-").map(Number);
      journalCalYear = yy;
      journalCalMonth = mm - 1;
    } else if (calPop && !calPop.hidden) {
      renderJournalCalendarPopover();
    }

    const titleInp = document.getElementById("journal-title-input");
    const bodyTa = document.getElementById("journal-body-textarea");
    const hlInp = document.getElementById("journal-highlight-input");
    if (titleInp && document.activeElement !== titleInp) titleInp.value = entry.title || "";
    if (bodyTa && document.activeElement !== bodyTa) bodyTa.value = entry.body || "";
    if (hlInp && document.activeElement !== hlInp) hlInp.value = entry.highlight || "";

    // Multi-select mood pills (built-in + custom moods!)
    const activeMoodIds = getEntryMoodIds(entry);
    const moodBox = document.getElementById("journal-mood-pills");
    if (moodBox) {
      moodBox.innerHTML = allMoods
        .map((m) => {
          const active = activeMoodIds.includes(m.id);
          return `<span class="inline-flex items-center rounded-full border transition-colors ${
            active
              ? "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border-vibrant-rose/60"
              : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-vibrant-rose/50"
          }">
            <button type="button" data-journal-mood="${m.id}" class="inline-flex items-center gap-1 px-3 py-1 font-label text-label-sm cursor-pointer">
              <span>${escapeHtml(m.emoji || "💫")}</span>
              <span>${escapeHtml(m.label)}</span>
            </button>
            ${
              m.isCustom
                ? `<button type="button" data-del-custom-mood="${m.id}" title="Remover emoção personalizada" class="pr-2 pl-0.5 text-[11px] opacity-60 hover:opacity-100 hover:text-error cursor-pointer">×</button>`
                : ""
            }
          </span>`;
        })
        .join("");

      moodBox.querySelectorAll("[data-journal-mood]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.journalMood;
          const cur = state.journal.entries[activeJournalDate] || { title: "", body: "", highlight: "", mood: "", moods: [] };
          const list = getEntryMoodIds(cur);
          const idx = list.indexOf(id);
          if (idx >= 0) list.splice(idx, 1);
          else list.push(id);
          cur.moods = list;
          cur.mood = list[0] || "";
          cur.updatedAt = new Date().toISOString();
          state.journal.entries[activeJournalDate] = cur;
          scheduleSave();
          renderJournal();
          renderEmotionBoard();
        });
      });

      moodBox.querySelectorAll("[data-del-custom-mood]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.delCustomMood;
          state.journal.customMoods = (state.journal.customMoods || []).filter((x) => x.id !== id);
          scheduleSave();
          renderJournal();
          renderEmotionBoard();
        });
      });
    }

    updateJournalWordCount();
  }

  function updateJournalWordCount() {
    const body = (document.getElementById("journal-body-textarea")?.value || "").trim();
    const words = body ? body.split(/\s+/).length : 0;
    const wc = document.getElementById("journal-word-count");
    if (wc) wc.textContent = `${words} palavra${words === 1 ? "" : "s"} · salvo automaticamente`;
  }

  function saveJournalEntry(showFeedback = false) {
    if (!state.journal || !state.journal.entries) state.journal = { entries: {}, customMoods: [] };
    if (!Array.isArray(state.journal.customMoods)) state.journal.customMoods = [];
    const title = (document.getElementById("journal-title-input")?.value || "").trim();
    const body = (document.getElementById("journal-body-textarea")?.value || "").trim();
    const highlight = (document.getElementById("journal-highlight-input")?.value || "").trim();
    const existing = state.journal.entries[activeJournalDate] || {};

    const existingMoods = getEntryMoodIds(existing);
    if (!title && !body && !highlight && !existingMoods.length) {
      updateJournalWordCount();
      return;
    }

    state.journal.entries[activeJournalDate] = {
      title,
      body,
      highlight,
      mood: existingMoods[0] || "",
      moods: existingMoods,
      updatedAt: new Date().toISOString()
    };

    scheduleSave();
    updateJournalWordCount();

    const sideCount = document.getElementById("sidebar-journal-count");
    if (sideCount) sideCount.textContent = String(Object.keys(state.journal.entries).length);
    const delBtn = document.getElementById("journal-delete-btn");
    if (delBtn) delBtn.hidden = false;

    if (activeJournalDate === todayKey() && (body.length >= 10 || highlight.length >= 5)) {
      completeHabitAuto("diario", title || "Reflexão registrada no diário");
    }
    if (showFeedback) {
      addXP(15, 0);
      renderJournal();
      showToast("Entrada do diário salva!");
    }
  }

  // ==================== AGENDA (GOOGLE CALENDAR API v3 VIA SUPABASE OAUTH) ====================
  const GCAL_QUICK_BLOCKS = [
    "Temas & Oratória",
    "Estudo de Inglês",
    "Estudo de Francês",
    "Leitura de Livro",
    "Prática de Canto",
    "Estudo de Tarot",
    "Bíblia & Devocional",
    "Exercício Físico"
  ];

  function showGcalError(msg) {
    const el = document.getElementById("gcal-error-banner");
    if (!el) return;
    if (!msg) {
      el.hidden = true;
      el.innerHTML = "";
    } else {
      el.hidden = false;
      el.innerHTML = msg;
    }
  }

  function formatLocalIsoWithOffset(dateStr, timeStr) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const [hh, mm] = (timeStr || "09:00").split(":").map(Number);
    const dt = new Date(y, m - 1, d, hh, mm, 0);
    const tzOffsetMin = -dt.getTimezoneOffset();
    const sign = tzOffsetMin >= 0 ? "+" : "-";
    const absMin = Math.abs(tzOffsetMin);
    const offH = String(Math.floor(absMin / 60)).padStart(2, "0");
    const offM = String(absMin % 60).padStart(2, "0");
    return `${dateStr}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00${sign}${offH}:${offM}`;
  }

  function addDaysToDateKey(dateStr, days) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const dt = new Date(y, m - 1, d + days);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  }

  async function connectGoogleCalendar() {
    if (!supabaseClient) {
      showToast("A conexão direta com a Google Agenda funciona na versão web (Vercel + Supabase).");
      return;
    }
    showGcalError("");
    try {
      sessionStorage.setItem("rebrain_post_oauth_view", "agenda");
    } catch {
      // ignore
    }
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "google",
      options: {
        scopes: "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/tasks",
        queryParams: { access_type: "offline", prompt: "consent" },
        redirectTo: window.location.origin
      }
    });
    if (error) {
      console.error("[Re-Brain][Google OAuth]", error);
      showGcalError("Não foi possível conectar ao Google agora. Clique em <strong>Reconectar Google</strong> para tentar novamente.");
    }
  }

  function updateGcalStatusUI() {
    const token = getGoogleCalendarToken();
    const connected = !!token;
    const pill = document.getElementById("gcal-status-pill");
    const desc = document.getElementById("gcal-status-desc");
    const btnLbl = document.getElementById("gcal-connect-label");
    const refBtn = document.getElementById("gcal-refresh-btn");

    if (pill) {
      pill.textContent = connected ? "Conectado ✓" : "Desconectado";
      pill.className = connected
        ? "font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
        : "font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant";
    }
    if (desc) {
      desc.textContent = connected
        ? "Sincronizado com sua Google Agenda principal. Você pode visualizar, criar e remover compromissos direto por aqui."
        : "Conecte sua conta Google para ver seus compromissos reais e criar novos blocos de estudo direto na sua Google Agenda.";
    }
    if (btnLbl) btnLbl.textContent = connected ? "Reconectar Google" : "Conectar Google Agenda";
    if (refBtn) refBtn.hidden = !connected;

    document.querySelectorAll(".gcal-range-btn").forEach((btn) => {
      const active = Number(btn.dataset.gcalRange) === gcalRangeDays;
      btn.className = `gcal-range-btn px-2.5 py-1 rounded-md font-label text-label-sm cursor-pointer ${
        active
          ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
          : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
      }`;
    });
  }

  function normalizeAgendaText(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function agendaTextMatchesKeyword(normText, kw) {
    if (!normText || !kw) return false;
    const cleanKw = normalizeAgendaText(kw);
    if (!cleanKw || cleanKw.length < 3) return false;
    const escaped = cleanKw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|\\s|-)${escaped}`).test(normText);
  }

  function matchAgendaEventToHabit(ev) {
    const normText = normalizeAgendaText(`${(ev && ev.summary) || ""} ${(ev && ev.description) || ""}`);
    if (!normText) return null;

    const habits = (state.habits && Array.isArray(state.habits.items)) ? state.habits.items : [];
    const byAutoKey = (k) => habits.find((h) => h.autoKey === k);

    const dynamicLangKeywords = [];
    ((state.languages && state.languages.profiles) || []).forEach((p) => {
      const pName = normalizeAgendaText(p.name);
      if (pName.length >= 4) dynamicLangKeywords.push(pName);
      (p.platforms || []).forEach((plat) => {
        const plName = normalizeAgendaText(plat.name);
        if (plName.length >= 4) dynamicLangKeywords.push(plName);
      });
    });
    const dynamicHobbyKeywords = ((state.hobbies && state.hobbies.items) || [])
      .map((h) => normalizeAgendaText(h.name))
      .filter((n) => n.length >= 4);

    // Ordered from most specific to most general (e.g. "Leitura da Bíblia" matches biblia before leitura)
    const rules = [
      {
        autoKey: "biblia",
        keywords: ["biblia", "devocional", "versiculo", "evangelho", "salmo", "oracao", "estudo biblico", "leitura biblica", "palavra de deus"]
      },
      {
        autoKey: "skincare",
        keywords: ["skincare", "skin care", "rotina facial", "cuidados com a pele", "protetor solar", "limpeza de pele", "hidratacao facial", "serum"]
      },
      {
        autoKey: "exercicio",
        keywords: ["exercicio", "treino", "academia", "musculacao", "alongamento", "caminhada", "corrida", "pilates", "yoga", "bike", "bicicleta", "natacao", "danca", "cardio", "funcional", "workout", "esporte", "ginastica"]
      },
      {
        autoKey: "flashcards",
        keywords: [
          "flashcard",
          "anki",
          "memhack",
          "memorizacao",
          ...((state.languages && state.languages.flashcards) || [])
            .map((f) => normalizeAgendaText(f.name))
            .filter((n) => n.length >= 4)
        ]
      },
      {
        autoKey: "idiomas",
        keywords: ["ingles", "english", "frances", "french", "espanhol", "spanish", "alemao", "italiano", "idioma", "duolingo", "fluency", "openenglish", "open english", "speaking", "listening", "conversacao", ...dynamicLangKeywords]
      },
      {
        autoKey: "digitacao",
        keywords: ["digitacao", "vocatype", "typing", "teclado"]
      },
      {
        autoKey: "jogos",
        keywords: ["sudoku", "stroop", "contexto", "conexo", "letroso", "expresso", "ordeno", "murdoku", "caca palavras", "caca-palavras", "palavras cruzadas", "jogo cognitivo", "jogos cognitivos", "treino cognitivo", "raciocinio"]
      },
      {
        autoKey: "diario",
        keywords: ["diario", "journaling", "journal", "reflexao", "gratidao"]
      },
      {
        autoKey: "hobby",
        keywords: ["hobby", "hobbies", "tarot", "taro", "canto", "vocal", "desenho", "desenhar", "pintura", "pintar", "musica", "violao", "piano", "artesanato", "croche", "bordado", "criatividade", ...dynamicHobbyKeywords]
      },
      {
        autoKey: "temas",
        keywords: ["oratoria", "fala em publico", "estudo de tema", "estudar tema", "tema do dia", "empauta", "unprompted", "discurso"]
      },
      {
        autoKey: "caderno",
        keywords: ["caderno", "transcricao", "anotacoes de estudo", "revisar notas"]
      },
      {
        autoKey: "leitura",
        keywords: ["leitura", "ler livro", "livro", "ebook", "kindle", "capitulo", "reading"]
      }
    ];

    for (const rule of rules) {
      if (rule.keywords.some((kw) => agendaTextMatchesKeyword(normText, kw))) {
        if (rule.autoKey === "skincare") {
          let skincarePeriod = "manha";
          if (/(?:^|\s)(noite|noturn\w*|night|dormir|pm)(?:$|\s)/.test(normText)) {
            skincarePeriod = "noite";
          } else if (/(?:^|\s)(manha|matinal|morning|acordar|am)(?:$|\s)/.test(normText)) {
            skincarePeriod = "manha";
          } else if (ev && ev.start && ev.start.dateTime) {
            const hr = new Date(ev.start.dateTime).getHours();
            if (hr >= 16) skincarePeriod = "noite";
          }
          const targetKey = skincarePeriod === "noite" ? "skincare_pm" : "skincare_am";
          const habit = byAutoKey(targetKey) || byAutoKey("skincare_am") || byAutoKey("skincare");
          if (habit) return { habit, skincarePeriod };
        }
        const habit = byAutoKey(rule.autoKey);
        if (habit) {
          return { habit, skincarePeriod: null };
        }
      }
    }

    // Fallback: match custom user-created habits by name
    const customHabits = habits.filter((h) => h.custom);
    for (const h of customHabits) {
      const hNorm = normalizeAgendaText(h.name);
      if (hNorm.length >= 3 && agendaTextMatchesKeyword(normText, hNorm)) {
        return { habit: h, skincarePeriod: null };
      }
      const words = hNorm.split(" ").filter((w) => w.length >= 4);
      if (words.length >= 2 && words.every((w) => agendaTextMatchesKeyword(normText, w))) {
        return { habit: h, skincarePeriod: null };
      }
    }

    return null;
  }

  function getAgendaEventDoneState(ev, dayKey) {
    const match = matchAgendaEventToHabit(ev);
    const doneKey = `${(ev && ev.id) || (ev && ev.summary) || "ev"}::${dayKey}`;
    const manualVal = state.agendaDone && Object.prototype.hasOwnProperty.call(state.agendaDone, doneKey)
      ? state.agendaDone[doneKey]
      : undefined;
    const directSkip = state.agendaSkipped && state.agendaSkipped[doneKey];

    if (!match || !match.habit) {
      const done = manualVal === true;
      return {
        done,
        skipped: !done && !!directSkip,
        skipReason: !done && directSkip ? directSkip.reason || "" : "",
        source: done ? "manual" : null,
        habit: null,
        skincarePeriod: null,
        label: null,
        doneKey
      };
    }

    const habit = match.habit;
    const completions = (state.habits && state.habits.completions && state.habits.completions[dayKey]) || [];
    const habitChecked = completions.includes(habit.id);
    const habitSkip = state.habits && state.habits.skips && state.habits.skips[dayKey] && state.habits.skips[dayKey][habit.id];

    let autoDone = habitChecked;
    let label = habit.name;

    if (habit.autoKey === "skincare" || habit.autoKey === "skincare_am" || habit.autoKey === "skincare_pm") {
      const skinLog = state.skincare && state.skincare.logsByDate && state.skincare.logsByDate[dayKey];
      const period = match.skincarePeriod || (habit.autoKey === "skincare_pm" ? "noite" : "manha");
      label = period === "noite" ? "Skincare · Noite" : "Skincare · Manhã";
      autoDone = !!(habitChecked || (skinLog && skinLog[period]));
    } else if (habit.autoKey === "biblia") {
      if (state.bible && Array.isArray(state.bible.entries) && state.bible.entries.some((e) => e.date === dayKey)) {
        autoDone = true;
      }
    } else if (habit.autoKey === "exercicio") {
      if (state.workouts && Array.isArray(state.workouts.entries) && state.workouts.entries.some((e) => e.date === dayKey)) {
        autoDone = true;
      }
    } else if (habit.autoKey === "diario") {
      if (state.journal && state.journal.entries && state.journal.entries[dayKey]) {
        autoDone = true;
      }
    }

    const finalDone = manualVal === false ? false : (autoDone || manualVal === true);
    const activeSkip = !finalDone ? (directSkip || (!match.skincarePeriod ? habitSkip : null)) : null;

    return {
      done: finalDone,
      skipped: !!activeSkip,
      skipReason: activeSkip ? activeSkip.reason || "" : "",
      source: finalDone ? (autoDone ? "habit" : "manual") : null,
      habit,
      skincarePeriod: match.skincarePeriod,
      label,
      doneKey
    };
  }

  function toggleAgendaEventDone(eventId, dayKey) {
    const ev = gcalEventsCache.find((x) => x.id === eventId);
    if (!ev) return;
    if (!state.agendaDone || typeof state.agendaDone !== "object") state.agendaDone = {};

    const info = getAgendaEventDoneState(ev, dayKey);
    const nextDone = !info.done;

    // Marking as Done automatically clears any "Não feito" skip for this event/habit
    if (nextDone) {
      if (state.agendaSkipped && state.agendaSkipped[info.doneKey]) {
        delete state.agendaSkipped[info.doneKey];
      }
      if (info.habit && state.habits && state.habits.skips && state.habits.skips[dayKey] && state.habits.skips[dayKey][info.habit.id]) {
        delete state.habits.skips[dayKey][info.habit.id];
      }
    }

    if (info.habit) {
      if (info.habit.autoKey === "skincare" || info.habit.autoKey === "skincare_am" || info.habit.autoKey === "skincare_pm") {
        const period = info.skincarePeriod || (info.habit.autoKey === "skincare_pm" ? "noite" : "manha");
        if (!state.skincare) state.skincare = { products: [], logsByDate: {} };
        if (!state.skincare.logsByDate) state.skincare.logsByDate = {};
        const cur = state.skincare.logsByDate[dayKey] || { manha: false, noite: false };
        cur[period] = nextDone;
        state.skincare.logsByDate[dayKey] = cur;

        if (!state.habits) state.habits = createDefaultState().habits;
        state.habits.completions = state.habits.completions || {};
        state.habits.completions[dayKey] = state.habits.completions[dayKey] || [];
        const arr = state.habits.completions[dayKey];
        const idx = arr.indexOf(info.habit.id);
        if (nextDone && idx < 0) {
          arr.push(info.habit.id);
          if (dayKey === todayKey()) addXP(15, 0);
        } else if (!nextDone && idx >= 0) {
          arr.splice(idx, 1);
        }
        delete state.agendaDone[info.doneKey];
        scheduleSave();
        renderSkincare();
        renderHabits();
        renderHeaderAndDashboard();
        renderGcalEventsList();
        showToast(nextDone ? `${info.label} marcada como Done ✓` : `${info.label} desmarcada.`);
        return;
      }

      if (nextDone) {
        delete state.agendaDone[info.doneKey];
        const completions = (state.habits && state.habits.completions && state.habits.completions[dayKey]) || [];
        if (!completions.includes(info.habit.id)) {
          toggleHabitDay(info.habit.id, dayKey);
        } else {
          scheduleSave();
        }
        renderGcalEventsList();
        showToast(`Done ✓ · Hábito "${info.label}" concluído!`);
      } else {
        const completions = (state.habits && state.habits.completions && state.habits.completions[dayKey]) || [];
        if (completions.includes(info.habit.id)) {
          toggleHabitDay(info.habit.id, dayKey);
        }
        // If a module record (e.g. Bible/Workout entry) still exists for that day, keep explicit override false
        const stillAuto = getAgendaEventDoneState(ev, dayKey).done;
        if (stillAuto) {
          state.agendaDone[info.doneKey] = false;
          scheduleSave();
        }
        renderGcalEventsList();
        showToast(`Status Done removido de "${ev.summary || "evento"}".`);
      }
      return;
    }

    if (nextDone) {
      state.agendaDone[info.doneKey] = true;
      showToast(`"${ev.summary || "Compromisso"}" marcado como Done ✓`);
    } else {
      delete state.agendaDone[info.doneKey];
      showToast(`Status Done removido.`);
    }
    scheduleSave();
    renderGcalEventsList();
  }

  function renderGcalEventsList() {
    const box = document.getElementById("gcal-events-container");
    if (!box) return;
    const token = getGoogleCalendarToken();

    if (!token) {
      box.innerHTML = `<div class="p-gutter-lg rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-center flex flex-col items-center gap-2">
        <span class="material-symbols-outlined text-3xl text-vibrant-rose dark:text-soft-neon-pink">event_available</span>
        <p class="font-title text-title-md">Google Agenda ainda não conectada nesta sessão</p>
        <p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
          Clique em <strong>Conectar Google Agenda</strong> acima para autorizar e carregar seus compromissos reais — ou use o formulário ao lado com o botão <em>Abrir no Google</em>.
        </p>
      </div>`;
      return;
    }

    if (gcalLoading) {
      box.innerHTML = `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-6 text-center">Carregando compromissos da sua Google Agenda...</p>`;
      return;
    }

    if (!gcalEventsCache.length) {
      box.innerHTML = `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-6 text-center">Nenhum compromisso encontrado para este período. Aproveite para agendar um bloco de foco ao lado!</p>`;
      return;
    }

    // Group events by local date key
    const groups = new Map();
    const today = todayKey();
    const tomorrow = addDaysToDateKey(today, 1);

    gcalEventsCache.forEach((ev) => {
      const startRaw = (ev.start && (ev.start.dateTime || ev.start.date)) || "";
      let key = today;
      if (startRaw.length === 10) {
        key = startRaw;
      } else if (startRaw) {
        const dt = new Date(startRaw);
        key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      }
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(ev);
    });

    const formatTimeRange = (ev) => {
      if (ev.start && ev.start.date && !ev.start.dateTime) return "Dia inteiro";
      try {
        const s = new Date(ev.start.dateTime);
        const e = ev.end && ev.end.dateTime ? new Date(ev.end.dateTime) : null;
        const sFmt = s.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
        const eFmt = e ? e.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
        return eFmt ? `${sFmt} – ${eFmt}` : sFmt;
      } catch {
        return "";
      }
    };

    const formatGroupHeader = (k) => {
      const pretty = formatPrettyDateKey(k);
      if (k === today) return `Hoje · ${pretty}`;
      if (k === tomorrow) return `Amanhã · ${pretty}`;
      return pretty;
    };

    box.innerHTML = [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dayKey, evs]) => {
        let dayDoneCount = 0;
        let daySkippedCount = 0;
        const cards = evs
          .map((ev) => {
            const timeLabel = formatTimeRange(ev);
            const status = getAgendaEventDoneState(ev, dayKey);
            if (status.done) dayDoneCount++;
            if (status.skipped) daySkippedCount++;

            const checkTitle = status.habit
              ? status.done
                ? `Desmarcar "${status.label}"`
                : `Marcar "${status.label}" como concluído`
              : status.done
                ? "Desmarcar Done"
                : "Marcar compromisso como Done";

            const habitTagHtml = status.habit
              ? `<span class="inline-flex items-center gap-1 font-label text-[11px] ${
                  status.done
                    ? "text-light-on-primary-container dark:text-dark-on-primary-container opacity-90"
                    : "text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-80"
                }">
                  <span class="material-symbols-outlined text-[13px]">${escapeHtml(status.habit.icon || "check_circle")}</span>
                  ${escapeHtml(status.label)}
                </span>`
              : "";

            const statusPillHtml = status.done
              ? `<span class="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shrink-0">
                  <span class="material-symbols-outlined text-[12px]">check</span>
                  Done
                </span>`
              : status.skipped
                ? `<span class="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-warning/15 text-warning shrink-0">
                    <span class="material-symbols-outlined text-[12px]">close</span>
                    Não feito
                  </span>`
                : "";

            const skipReasonHtml = status.skipped && status.skipReason
              ? `<p class="font-body text-[12px] text-warning italic">Justificativa: "${escapeHtml(status.skipReason)}"</p>`
              : "";

            const cardStateClass = status.done
              ? "gcal-event-done"
              : status.skipped
                ? "gcal-event-skipped"
                : "";

            return `<div class="gcal-event-card ${cardStateClass} p-3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-start justify-between gap-3">
              <div class="flex items-start gap-2.5 min-w-0 flex-1">
                <button type="button" data-toggle-gcal-done="${escapeHtml(ev.id)}" data-gcal-day="${escapeHtml(dayKey)}" title="${escapeHtml(checkTitle)}" aria-pressed="${status.done ? "true" : "false"}" class="mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  status.done
                    ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm"
                    : "border-2 border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose dark:hover:border-soft-neon-pink text-transparent hover:text-vibrant-rose/50"
                }">
                  <span class="material-symbols-outlined text-[15px]">check</span>
                </button>
                <div class="flex flex-col gap-1 min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="gcal-event-time font-mono text-[11px] px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container shrink-0">${escapeHtml(timeLabel)}</span>
                    <span class="gcal-event-title font-title text-title-md leading-snug">${escapeHtml(ev.summary || "(Sem título)")}</span>
                    ${statusPillHtml}
                  </div>
                  ${habitTagHtml ? `<div class="flex flex-wrap items-center gap-2">${habitTagHtml}</div>` : ""}
                  ${skipReasonHtml}
                  ${ev.location ? `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">📍 ${escapeHtml(ev.location)}</p>` : ""}
                  ${ev.description ? `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">${escapeHtml(ev.description)}</p>` : ""}
                </div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" data-skip-gcal="${escapeHtml(ev.id)}" data-gcal-day="${escapeHtml(dayKey)}" title="${
                  status.skipped ? "Editar justificativa / remover 'Não feito'" : "Marcar como não feito + justificativa"
                }" class="p-1 rounded-md transition-colors cursor-pointer ${
                  status.skipped ? "text-warning bg-warning/15" : "text-light-on-surface-variant hover:text-warning"
                }">
                  <span class="material-symbols-outlined text-[16px]">event_busy</span>
                </button>
                ${
                  ev.htmlLink
                    ? `<a href="${escapeHtml(ev.htmlLink)}" target="_blank" rel="noopener" title="Abrir no Google Agenda" class="p-1 rounded-md text-light-on-surface-variant hover:text-light-primary dark:hover:text-soft-neon-pink">
                        <span class="material-symbols-outlined text-[16px]">open_in_new</span>
                      </a>`
                    : ""
                }
                <button type="button" data-del-gcal="${escapeHtml(ev.id)}" title="Excluir evento da Google Agenda" class="p-1 rounded-md text-light-on-surface-variant hover:text-error cursor-pointer">
                  <span class="material-symbols-outlined text-[16px]">delete</span>
                </button>
              </div>
            </div>`;
          })
          .join("");
        const progressParts = [];
        if (dayDoneCount > 0) progressParts.push(`${dayDoneCount}/${evs.length} done`);
        if (daySkippedCount > 0) progressParts.push(`${daySkippedCount} não feito`);
        const progressBadge =
          progressParts.length
            ? `<span class="font-mono text-[10px] px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">${progressParts.join(" · ")}</span>`
            : "";
        return `<div class="flex flex-col gap-2">
          <div class="flex items-center justify-between gap-2">
            <h4 class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink uppercase tracking-wide">${escapeHtml(formatGroupHeader(dayKey))}</h4>
            ${progressBadge}
          </div>
          ${cards}
        </div>`;
      })
      .join("");

    box.querySelectorAll("[data-toggle-gcal-done]").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleAgendaEventDone(btn.dataset.toggleGcalDone, btn.dataset.gcalDay);
      });
    });

    box.querySelectorAll("[data-skip-gcal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ev = gcalEventsCache.find((x) => x.id === btn.dataset.skipGcal);
        if (!ev) return;
        const dKey = btn.dataset.gcalDay || todayKey();
        const st = getAgendaEventDoneState(ev, dKey);
        openSkipReasonModal({
          mode: "agenda",
          eventId: ev.id,
          eventTitle: ev.summary || "Compromisso",
          dayKey: dKey,
          habit: st.habit,
          skincarePeriod: st.skincarePeriod,
          doneKey: st.doneKey,
          existingReason: st.skipReason || "",
          isCurrentlySkipped: st.skipped
        });
      });
    });

    box.querySelectorAll("[data-del-gcal]").forEach((btn) => {
      btn.addEventListener("click", () => deleteGoogleCalendarEvent(btn.dataset.delGcal));
    });

    renderHomeAgendaPreview();
  }

  let gcalAutoFetchedHome = false;

  function renderHomeAgendaPreview() {
    const previewEl = document.getElementById("home-agenda-preview");
    const badgeEl = document.getElementById("home-agenda-badge");
    if (!previewEl) return;

    const token = getGoogleCalendarToken();
    if (!token) {
      if (badgeEl) {
        badgeEl.textContent = "Google Calendar";
        badgeEl.className = "font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant";
      }
      previewEl.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2 pt-1">
        <p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Acompanhe seus compromissos reais do dia e veja os hábitos concluídos marcados como <strong>Done</strong>.
        </p>
      </div>`;
      return;
    }

    if (!gcalAutoFetchedHome && !gcalLoading && !gcalEventsCache.length) {
      gcalAutoFetchedHome = true;
      fetchGoogleCalendarEvents();
    }

    if (gcalLoading && !gcalEventsCache.length) {
      if (badgeEl) badgeEl.textContent = "Sincronizando...";
      previewEl.innerHTML = `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Carregando compromissos de hoje...</p>`;
      return;
    }

    const today = todayKey();
    const todayEvents = gcalEventsCache.filter((ev) => {
      const startRaw = (ev.start && (ev.start.dateTime || ev.start.date)) || "";
      if (startRaw.length === 10) return startRaw === today;
      if (!startRaw) return false;
      const dt = new Date(startRaw);
      const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      return k === today;
    });

    if (!todayEvents.length) {
      if (badgeEl) {
        badgeEl.textContent = "Conectado ✓";
        badgeEl.className = "font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container";
      }
      previewEl.innerHTML = `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Nenhum compromisso listado para hoje. Abra a Agenda para ver os próximos dias ou agendar um bloco de foco.
      </p>`;
      return;
    }

    const doneCount = todayEvents.filter((ev) => getAgendaEventDoneState(ev, today).done).length;
    if (badgeEl) {
      badgeEl.textContent = `${doneCount}/${todayEvents.length} done hoje`;
      badgeEl.className = "font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container";
    }

    const fmtTime = (ev) => {
      if (ev.start && ev.start.date && !ev.start.dateTime) return "Dia todo";
      try {
        const s = new Date(ev.start.dateTime);
        return s.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      } catch {
        return "";
      }
    };

    const visible = todayEvents.slice(0, 4);
    const extraCount = todayEvents.length - visible.length;

    previewEl.innerHTML = `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
      ${visible
        .map((ev) => {
          const st = getAgendaEventDoneState(ev, today);
          const cls = st.done ? "gcal-event-done" : st.skipped ? "gcal-event-skipped" : "";
          return `<div class="gcal-event-card ${cls} px-3 py-2 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <button type="button" data-home-gcal-done="${escapeHtml(ev.id)}" title="${st.done ? "Desmarcar Done" : "Marcar como Done"}" class="w-5 h-5 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                st.done
                  ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
                  : "border-2 border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose text-transparent"
              }">
                <span class="material-symbols-outlined text-[13px]">check</span>
              </button>
              <span class="gcal-event-time font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container shrink-0">${escapeHtml(fmtTime(ev))}</span>
              <span class="gcal-event-title font-label text-label-sm truncate">${escapeHtml(ev.summary || "(Sem título)")}</span>
            </div>
            ${
              st.done
                ? `<span class="font-mono text-[9px] uppercase font-semibold px-1.5 py-0.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shrink-0">Done</span>`
                : st.skipped
                  ? `<span class="font-mono text-[9px] uppercase font-semibold px-1.5 py-0.5 rounded-full bg-warning/15 text-warning shrink-0">Não feito</span>`
                  : ""
            }
          </div>`;
        })
        .join("")}
    </div>${
      extraCount > 0
        ? `<p class="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">+ ${extraCount} ${extraCount === 1 ? "outro compromisso" : "outros compromissos"} hoje · clique em <strong>Ver Agenda</strong>.</p>`
        : ""
    }`;

    previewEl.querySelectorAll("[data-home-gcal-done]").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleAgendaEventDone(btn.dataset.homeGcalDone, today);
      });
    });
  }

  async function fetchGoogleCalendarEvents() {
    let token = await ensureValidGoogleToken(false);
    updateGcalStatusUI();
    if (!token) {
      gcalEventsCache = [];
      renderGcalEventsList();
      return;
    }

    gcalLoading = true;
    showGcalError("");
    renderGcalEventsList();

    try {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + gcalRangeDays);
      end.setHours(23, 59, 59, 999);

      const params = new URLSearchParams({
        singleEvents: "true",
        orderBy: "startTime",
        timeMin: start.toISOString(),
        timeMax: end.toISOString(),
        maxResults: "60"
      });

      const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`;
      let res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });

      if (res.status === 401) {
        const refreshed = await ensureValidGoogleToken(true);
        if (refreshed) {
          token = refreshed;
          res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
        }
      }

      if (res.status === 401) {
        console.warn("[Re-Brain][Google Calendar] 401 token expirado");
        clearGoogleCalendarToken(false);
        gcalEventsCache = [];
        gcalLoading = false;
        updateGcalStatusUI();
        renderGcalEventsList();
        showGcalError("Sua conexão com a Google Agenda expirou. Clique em <strong>Reconectar Google</strong> acima para continuar.");
        return;
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        console.warn("[Re-Brain][Google Calendar]", res.status, errData);
        gcalLoading = false;
        renderGcalEventsList();
        if (res.status === 403) {
          showGcalError(
            "Precisamos renovar sua permissão na Google Agenda. Clique em <strong>Reconectar Google</strong> acima e aceite o acesso à agenda."
          );
        } else {
          showGcalError("Não foi possível carregar sua agenda agora. Clique em <strong>Atualizar</strong> ou <strong>Reconectar Google</strong>.");
        }
        return;
      }

      const data = await res.json();
      gcalEventsCache = Array.isArray(data.items) ? data.items : [];
    } catch (err) {
      console.warn("[Re-Brain][Google Calendar] erro de rede:", err);
      showGcalError("Não foi possível conectar à Google Agenda agora. Tente novamente em instantes.");
    } finally {
      gcalLoading = false;
      updateGcalStatusUI();
      renderGcalEventsList();
    }
  }

  async function createGoogleCalendarEvent({ title, date, startTime, endTime, allDay, description }) {
    let token = await ensureValidGoogleToken(false);
    if (!token) {
      showToast("Conecte sua Google Agenda primeiro ou use 'Abrir no Google'.");
      return false;
    }

    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo";
    const body = {
      summary: title,
      description: description || ""
    };

    if (allDay) {
      body.start = { date };
      body.end = { date: addDaysToDateKey(date, 1) };
    } else {
      body.start = { dateTime: formatLocalIsoWithOffset(date, startTime), timeZone: tz };
      const safeEnd = endTime && endTime > startTime ? endTime : startTime;
      body.end = { dateTime: formatLocalIsoWithOffset(date, safeEnd), timeZone: tz };
    }

    const postEv = (tk) =>
      fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
        method: "POST",
        headers: { Authorization: `Bearer ${tk}`, "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

    let res = await postEv(token);
    if (res.status === 401) {
      const refreshed = await ensureValidGoogleToken(true);
      if (refreshed) {
        token = refreshed;
        res = await postEv(token);
      }
    }

    if (res.status === 401) {
      console.warn("[Re-Brain][Google Calendar create] 401 token expirado");
      clearGoogleCalendarToken(false);
      updateGcalStatusUI();
      showGcalError("Sua conexão com a Google Agenda expirou. Clique em <strong>Reconectar Google</strong> acima.");
      return false;
    }

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      console.warn("[Re-Brain][Google Calendar create]", res.status, errData);
      showGcalError("Não foi possível salvar o compromisso agora. Clique em <strong>Reconectar Google</strong> e tente novamente.");
      return false;
    }

    showToast(`Evento "${title}" salvo na sua Google Agenda!`);
    await fetchGoogleCalendarEvents();
    return true;
  }

  async function deleteGoogleCalendarEvent(eventId) {
    const token = getGoogleCalendarToken();
    if (!token || !eventId) return;
    try {
      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok || res.status === 204) {
        gcalEventsCache = gcalEventsCache.filter((e) => e.id !== eventId);
        renderGcalEventsList();
        showToast("Evento removido da Google Agenda.");
      } else {
        showToast("Não foi possível excluir este evento.");
      }
    } catch {
      showToast("Erro de conexão ao excluir evento.");
    }
  }

  function openGoogleCalendarTemplate() {
    const title = (document.getElementById("gcal-title-input")?.value || "").trim() || "Bloco de Foco · Re-Brain";
    const date = document.getElementById("gcal-date-input")?.value || todayKey();
    const startTime = document.getElementById("gcal-start-input")?.value || "09:00";
    const endTime = document.getElementById("gcal-end-input")?.value || "10:00";
    const allDay = !!document.getElementById("gcal-allday-check")?.checked;
    const desc = (document.getElementById("gcal-desc-input")?.value || "").trim();

    let datesParam = "";
    if (allDay) {
      datesParam = `${date.replace(/-/g, "")}/${addDaysToDateKey(date, 1).replace(/-/g, "")}`;
    } else {
      const dClean = date.replace(/-/g, "");
      const sClean = startTime.replace(":", "") + "00";
      const eClean = endTime.replace(":", "") + "00";
      datesParam = `${dClean}T${sClean}/${dClean}T${eClean}`;
    }
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${encodeURIComponent(datesParam)}&details=${encodeURIComponent(desc)}`;
    window.open(url, "_blank", "noopener");
  }

  // ==================== TAREFAS & COISAS A FAZER (GOOGLE TAREFAS + RE-BRAIN) ====================
  const TASK_CATEGORIES = {
    casa: { label: "Afazeres de casa", emoji: "🏠" },
    estudo: { label: "Estudo", emoji: "📚" },
    trabalho: { label: "Trabalho", emoji: "💼" },
    cuidado: { label: "Cuidado pessoal", emoji: "✨" },
    lazer: { label: "Lazer", emoji: "🎨" },
    saude: { label: "Saúde", emoji: "🏃" },
    financeiro: { label: "Financeiro", emoji: "💰" },
    outros: { label: "Outros", emoji: "📌" }
  };

  function getAllTaskCategories() {
    const map = { ...TASK_CATEGORIES };
    (state.customTaskCategories || []).forEach((c) => {
      if (c && c.id && c.label) {
        map[c.id] = { label: c.label, emoji: c.emoji || "🏷️", custom: true };
      }
    });
    return map;
  }

  function renderTaskCategorySelects() {
    const allCats = getAllTaskCategories();
    const entries = Object.entries(allCats);

    const formSel = document.getElementById("agenda-task-cat");
    if (formSel) {
      const prev = formSel.value || "casa";
      formSel.innerHTML = entries
        .map(([id, c]) => `<option value="${escapeHtml(id)}">${escapeHtml(c.emoji)} ${escapeHtml(c.label)}</option>`)
        .join("");
      formSel.value = allCats[prev] ? prev : "casa";
      if (typeof formSel._rbSyncLabel === "function") formSel._rbSyncLabel();
    }

    const editSel = document.getElementById("edit-task-cat");
    if (editSel) {
      const prevEdit = editSel.value || "outros";
      editSel.innerHTML = entries
        .map(([id, c]) => `<option value="${escapeHtml(id)}">${escapeHtml(c.emoji)} ${escapeHtml(c.label)}</option>`)
        .join("");
      editSel.value = allCats[prevEdit] ? prevEdit : "outros";
      if (typeof editSel._rbSyncLabel === "function") editSel._rbSyncLabel();
    }

    const filterSel = document.getElementById("agenda-task-filter-cat");
    if (filterSel) {
      const prev = agendaTaskFilterCat || "all";
      filterSel.innerHTML =
        `<option value="all">Todas as categorias</option>` +
        entries.map(([id, c]) => `<option value="${escapeHtml(id)}">${escapeHtml(c.emoji)} ${escapeHtml(c.label)}</option>`).join("");
      filterSel.value = prev === "all" || allCats[prev] ? prev : "all";
      agendaTaskFilterCat = filterSel.value;
    }

    const chipsEl = document.getElementById("custom-task-cats-chips");
    if (chipsEl) {
      const customs = state.customTaskCategories || [];
      chipsEl.innerHTML = customs.length
        ? customs
            .map(
              (c) => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-[11px]">
                <span>${escapeHtml(c.emoji || "🏷️")} ${escapeHtml(c.label)}</span>
                <button type="button" data-del-custom-cat="${escapeHtml(c.id)}" title="Remover categoria" class="hover:text-error cursor-pointer ml-0.5">×</button>
              </span>`
            )
            .join("")
        : `<span class="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Suas categorias personalizadas aparecerão aqui e no filtro acima.</span>`;
      chipsEl.querySelectorAll("[data-del-custom-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cid = btn.dataset.delCustomCat;
          state.customTaskCategories = (state.customTaskCategories || []).filter((x) => x.id !== cid);
          if (agendaTaskFilterCat === cid) agendaTaskFilterCat = "all";
          scheduleSave();
          renderTaskCategorySelects();
          renderAgendaTasks();
          showToast("Categoria removida.");
        });
      });
    }
  }
  let agendaTaskFilter = "pending"; // "pending" | "done"
  let agendaTaskFilterCat = "all";
  let agendaTaskFilterPriority = "all";
  let agendaTaskSort = "prio_desc"; // "prio_desc" | "prio_asc" | "date_asc" | "date_desc"
  let agendaNewTaskPriority = 3;
  let gtasksEnabled = false;
  let gtasksLists = [];
  let gtasksActiveListId = "@default";
  let gtasksCache = [];
  let gtasksEventsBound = false;

  function getTaskMeta(taskId, fallbackTask = null) {
    const meta = (state.agendaTaskMeta && state.agendaTaskMeta[taskId]) || {};
    return {
      priority: Math.min(5, Math.max(1, Number(meta.priority || (fallbackTask && fallbackTask.priority) || 3))),
      category: meta.category || (fallbackTask && fallbackTask.category) || "outros",
      dueTime: meta.dueTime || (fallbackTask && fallbackTask.dueTime) || ""
    };
  }

  function setTaskMeta(taskId, patch) {
    if (!state.agendaTaskMeta || typeof state.agendaTaskMeta !== "object") state.agendaTaskMeta = {};
    state.agendaTaskMeta[taskId] = { ...(state.agendaTaskMeta[taskId] || {}), ...patch };
    const localTask = (state.agendaTasks || []).find((x) => x.id === taskId);
    if (localTask) Object.assign(localTask, patch);
  }

  function renderPrioDotsHtml(level, taskId = "") {
    const lv = Math.min(5, Math.max(1, Number(level) || 3));
    const dots = [1, 2, 3, 4, 5]
      .map(
        (n) =>
          `<button type="button" ${taskId ? `data-set-task-prio="${escapeHtml(taskId)}" data-prio="${n}"` : `data-prio="${n}"`} title="Prioridade ${n}/5" aria-label="Prioridade ${n} de 5" class="prio-dot ${
            n <= lv ? "is-filled" : ""
          }"></button>`
      )
      .join("");
    return `<span class="prio-dots inline-flex items-center gap-1" data-level="${lv}" title="Prioridade ${lv}/5">${dots}</span>`;
  }

  async function gtasksApiFetch(path, options = {}) {
    let token = await ensureValidGoogleToken(false);
    if (!token) return { ok: false, status: 401, data: null };
    const run = (tk) =>
      fetch(`https://tasks.googleapis.com/tasks/v1${path}`, {
        ...options,
        headers: {
          Authorization: `Bearer ${tk}`,
          "Content-Type": "application/json",
          ...(options.headers || {})
        }
      });
    let res = await run(token);
    if (res.status === 401) {
      const refreshed = await ensureValidGoogleToken(true);
      if (refreshed) {
        token = refreshed;
        res = await run(token);
      }
    }
    const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  async function fetchGoogleTasks() {
    const syncPill = document.getElementById("gtasks-sync-pill");
    const hintEl = document.getElementById("gtasks-hint-banner");
    const listSel = document.getElementById("gtasks-list-select");
    const refBtn = document.getElementById("gtasks-refresh-btn");

    const token = await ensureValidGoogleToken(false);
    if (!token) {
      gtasksEnabled = false;
      if (syncPill) syncPill.textContent = "Re-Brain (Nuvem)";
      if (listSel) listSel.hidden = true;
      if (refBtn) refBtn.hidden = true;
      if (hintEl) hintEl.hidden = true;
      renderAgendaTasks();
      return;
    }

    const listsRes = await gtasksApiFetch("/users/@me/lists");
    if (!listsRes.ok) {
      gtasksEnabled = false;
      if (syncPill) syncPill.textContent = "Re-Brain (Nuvem)";
      if (listSel) listSel.hidden = true;
      if (refBtn) refBtn.hidden = true;
      if (hintEl) {
        if (listsRes.status === 403) {
          console.warn("[Re-Brain][Google Tasks] 403 escopo ou API não habilitada:", listsRes.data);
          hintEl.innerHTML =
            `Suas tarefas abaixo estão salvas no <strong>Re-Brain</strong>. Para sincronizar também com o <strong>Google Tarefas</strong>, clique em <strong>Reconectar Google</strong> acima e permita o acesso às tarefas.`;
          hintEl.hidden = false;
        } else {
          hintEl.hidden = true;
        }
      }
      renderAgendaTasks();
      return;
    }

    gtasksEnabled = true;
    gtasksLists = Array.isArray(listsRes.data.items) ? listsRes.data.items : [];
    if (gtasksLists.length && !gtasksLists.some((l) => l.id === gtasksActiveListId)) {
      gtasksActiveListId = gtasksLists[0].id;
    }

    if (listSel && gtasksLists.length) {
      listSel.innerHTML = gtasksLists
        .map((l) => `<option value="${escapeHtml(l.id)}" ${l.id === gtasksActiveListId ? "selected" : ""}>${escapeHtml(l.title)}</option>`)
        .join("");
      listSel.hidden = gtasksLists.length <= 1;
    }
    if (syncPill) {
      syncPill.textContent = "Google Tarefas ✓";
      syncPill.className =
        "font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container";
    }
    if (refBtn) refBtn.hidden = false;
    if (hintEl) hintEl.hidden = true;

    const tasksRes = await gtasksApiFetch(
      `/lists/${encodeURIComponent(gtasksActiveListId)}/tasks?showCompleted=true&showHidden=true&maxResults=100`
    );
    if (tasksRes.ok && Array.isArray(tasksRes.data.items)) {
      gtasksCache = tasksRes.data.items.filter((t) => t && t.title && !t.deleted);
    } else {
      gtasksCache = [];
    }
    renderAgendaTasks();
  }

  async function addAgendaTask({ title, due, dueTime, notes, priority, category, silent = false }) {
    const cleanTitle = (title || "").trim();
    if (!cleanTitle) return null;
    const prio = Math.min(5, Math.max(1, Number(priority) || 3));
    const allCats = getAllTaskCategories();
    const cat = allCats[category] ? category : "outros";
    const timeVal = (dueTime || "").trim();

    if (gtasksEnabled) {
      const payload = { title: cleanTitle, notes: (notes || "").trim() || undefined };
      if (due && /^\d{4}-\d{2}-\d{2}$/.test(due)) {
        payload.due = `${due}T00:00:00.000Z`;
      }
      const res = await gtasksApiFetch(`/lists/${encodeURIComponent(gtasksActiveListId)}/tasks`, {
        method: "POST",
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const createdId = (res.data && res.data.id) || "";
        if (createdId) {
          setTaskMeta(createdId, { priority: prio, category: cat, dueTime: timeVal });
          scheduleSave();
        }
        if (!silent) showToast(`Tarefa "${cleanTitle}" salva no Google Tarefas ✓`);
        await fetchGoogleTasks();
        return createdId ? { id: createdId, isGoogle: true } : null;
      }
    }

    if (!Array.isArray(state.agendaTasks)) state.agendaTasks = [];
    const newId = "tsk_" + uid();
    state.agendaTasks.unshift({
      id: newId,
      title: cleanTitle,
      due: due || "",
      dueTime: timeVal,
      notes: (notes || "").trim(),
      priority: prio,
      category: cat,
      done: false,
      createdAt: new Date().toISOString()
    });
    setTaskMeta(newId, { priority: prio, category: cat, dueTime: timeVal });
    scheduleSave();
    renderAgendaTasks();
    if (!silent) showToast(`Tarefa "${cleanTitle}" adicionada ✓`);
    return { id: newId, isGoogle: false };
  }

  async function toggleAgendaTask(id, isGoogle) {
    if (isGoogle && gtasksEnabled) {
      const task = gtasksCache.find((t) => t.id === id);
      if (!task) return;
      const nextDone = task.status !== "completed";
      const res = await gtasksApiFetch(
        `/lists/${encodeURIComponent(gtasksActiveListId)}/tasks/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            id,
            status: nextDone ? "completed" : "needsAction",
            completed: nextDone ? new Date().toISOString() : null
          })
        }
      );
      if (res.ok) {
        if (nextDone) addXP(10, 0);
        await fetchGoogleTasks();
        showToast(nextDone ? "Tarefa concluída no Google Tarefas ✓ (+10 XP)" : "Tarefa reaberta.");
      }
      return;
    }

    if (!Array.isArray(state.agendaTasks)) state.agendaTasks = [];
    const t = state.agendaTasks.find((x) => x.id === id);
    if (!t) return;
    t.done = !t.done;
    if (t.done) addXP(10, 0);
    scheduleSave();
    renderAgendaTasks();
    showToast(t.done ? "Tarefa concluída ✓ (+10 XP)" : "Tarefa reaberta.");
  }

  async function deleteAgendaTask(id, isGoogle) {
    if (isGoogle && gtasksEnabled) {
      const res = await gtasksApiFetch(
        `/lists/${encodeURIComponent(gtasksActiveListId)}/tasks/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        await fetchGoogleTasks();
        showToast("Tarefa removida do Google Tarefas.");
      }
      return;
    }
    state.agendaTasks = (state.agendaTasks || []).filter((x) => x.id !== id);
    scheduleSave();
    renderAgendaTasks();
    showToast("Tarefa removida.");
  }

  let editingTaskRef = null; // { id, isGoogle }
  let editingTaskPriority = 3;

  function syncEditTaskPriorityPicker() {
    const picker = document.getElementById("edit-task-priority-picker");
    const lbl = document.getElementById("edit-task-priority-label");
    if (picker) {
      picker.dataset.level = String(editingTaskPriority);
      picker.querySelectorAll("[data-edit-prio]").forEach((dot) => {
        dot.classList.toggle("is-filled", Number(dot.dataset.editPrio) <= editingTaskPriority);
      });
    }
    if (lbl) lbl.textContent = `${editingTaskPriority}/5`;
  }

  function openEditTaskModal(taskObj) {
    if (!taskObj) return;
    const modal = document.getElementById("edit-task-modal");
    if (!modal) return;
    renderTaskCategorySelects();
    editingTaskRef = { id: taskObj.id, isGoogle: !!taskObj.isGoogle };
    editingTaskPriority = Math.min(5, Math.max(1, Number(taskObj.priority) || 3));

    const titleEl = document.getElementById("edit-task-title");
    const catEl = document.getElementById("edit-task-cat");
    const dueEl = document.getElementById("edit-task-due");
    const timeEl = document.getElementById("edit-task-time");
    const notesEl = document.getElementById("edit-task-notes");

    if (titleEl) titleEl.value = taskObj.title || "";
    if (catEl) {
      const allCats = getAllTaskCategories();
      catEl.value = allCats[taskObj.category] ? taskObj.category : "outros";
      if (typeof catEl._rbSyncLabel === "function") catEl._rbSyncLabel();
    }
    if (dueEl) dueEl.value = taskObj.due || "";
    if (timeEl) timeEl.value = taskObj.dueTime || "";
    if (notesEl) notesEl.value = taskObj.notes || "";
    syncEditTaskPriorityPicker();

    modal.hidden = false;
    setTimeout(() => titleEl?.focus(), 30);
  }

  async function updateAgendaTask(id, isGoogle, { title, due, dueTime, notes, priority, category }) {
    const cleanTitle = (title || "").trim();
    if (!cleanTitle) return;
    const prio = Math.min(5, Math.max(1, Number(priority) || 3));
    const allCats = getAllTaskCategories();
    const cat = allCats[category] ? category : "outros";
    const dueVal = (due || "").trim();
    const timeVal = (dueTime || "").trim();
    const cleanNotes = (notes || "").trim();

    if (isGoogle && gtasksEnabled) {
      const payload = {
        id,
        title: cleanTitle,
        notes: cleanNotes,
        due: dueVal && /^\d{4}-\d{2}-\d{2}$/.test(dueVal) ? `${dueVal}T00:00:00.000Z` : null
      };
      const res = await gtasksApiFetch(
        `/lists/${encodeURIComponent(gtasksActiveListId)}/tasks/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify(payload)
        }
      );
      if (res.ok) {
        setTaskMeta(id, { priority: prio, category: cat, dueTime: timeVal });
        scheduleSave();
        await fetchGoogleTasks();
        showToast(`Tarefa "${cleanTitle}" atualizada no Google Tarefas ✓`);
      } else {
        showToast("Não foi possível atualizar a tarefa no Google Tarefas.");
      }
      return;
    }

    if (!Array.isArray(state.agendaTasks)) state.agendaTasks = [];
    const t = state.agendaTasks.find((x) => x.id === id);
    if (!t) return;
    t.title = cleanTitle;
    t.due = dueVal;
    t.dueTime = timeVal;
    t.notes = cleanNotes;
    t.priority = prio;
    t.category = cat;
    setTaskMeta(id, { priority: prio, category: cat, dueTime: timeVal });
    scheduleSave();
    renderAgendaTasks();
    showToast(`Tarefa "${cleanTitle}" atualizada ✓`);
  }

  function renderAgendaTasks() {
    const listEl = document.getElementById("agenda-tasks-list");
    if (!listEl) return;

    document.querySelectorAll(".agenda-task-filter-btn").forEach((btn) => {
      const act = (btn.dataset.taskFilter || "pending") === agendaTaskFilter;
      btn.classList.toggle("bg-light-primary-container", act);
      btn.classList.toggle("dark:bg-dark-primary-container", act);
      btn.classList.toggle("text-light-on-primary-container", act);
      btn.classList.toggle("dark:text-dark-on-primary-container", act);
    });

    const unified = (gtasksEnabled
      ? gtasksCache.map((t) => ({
          id: t.id,
          title: t.title,
          due: t.due ? t.due.slice(0, 10) : "",
          notes: t.notes || "",
          done: t.status === "completed",
          createdAt: t.updated || "",
          isGoogle: true
        }))
      : (state.agendaTasks || []).map((t) => ({ ...t, isGoogle: false }))
    ).map((t) => {
      const meta = getTaskMeta(t.id, t);
      return {
        ...t,
        priority: meta.priority,
        category: meta.category,
        dueTime: meta.dueTime || t.dueTime || ""
      };
    });

    let filtered = unified.filter((t) => (agendaTaskFilter === "done" ? t.done : !t.done));
    if (agendaTaskFilterCat !== "all") {
      filtered = filtered.filter((t) => t.category === agendaTaskFilterCat);
    }
    if (agendaTaskFilterPriority !== "all") {
      const targetPrio = Number(agendaTaskFilterPriority);
      filtered = filtered.filter((t) => t.priority === targetPrio);
    }

    const sortKeyDate = (t) => {
      if (!t.due) return null;
      return `${t.due}T${t.dueTime || "23:59"}`;
    };

    filtered.sort((a, b) => {
      if (agendaTaskSort === "prio_desc") {
        if (b.priority !== a.priority) return b.priority - a.priority;
        const da = sortKeyDate(a) || "9999-99-99T99:99";
        const db = sortKeyDate(b) || "9999-99-99T99:99";
        return da.localeCompare(db);
      }
      if (agendaTaskSort === "prio_asc") {
        if (a.priority !== b.priority) return a.priority - b.priority;
        const da = sortKeyDate(a) || "9999-99-99T99:99";
        const db = sortKeyDate(b) || "9999-99-99T99:99";
        return da.localeCompare(db);
      }
      if (agendaTaskSort === "date_asc") {
        const da = sortKeyDate(a);
        const db = sortKeyDate(b);
        if (da && db) return da.localeCompare(db) || b.priority - a.priority;
        if (da) return -1;
        if (db) return 1;
        return b.priority - a.priority;
      }
      if (agendaTaskSort === "date_desc") {
        const da = sortKeyDate(a);
        const db = sortKeyDate(b);
        if (da && db) return db.localeCompare(da) || b.priority - a.priority;
        if (da) return -1;
        if (db) return 1;
        return b.priority - a.priority;
      }
      return 0;
    });

    const allCats = getAllTaskCategories();
    listEl.innerHTML = filtered.length
      ? filtered
          .map((t) => {
            const dueFmt = t.due ? t.due.split("-").reverse().slice(0, 2).join("/") : "";
            const dueFull = dueFmt ? `${dueFmt}${t.dueTime ? ` · ${t.dueTime}` : ""}` : t.dueTime ? `⏰ ${t.dueTime}` : "";
            const isOverdue = !t.done && t.due && t.due < todayKey();
            const catObj = allCats[t.category] || TASK_CATEGORIES.outros;
            return `<div class="flex items-start justify-between gap-2.5 p-3 rounded-lg border transition-colors ${
              t.done
                ? "bg-light-primary-container/35 dark:bg-dark-primary-container/30 border-vibrant-rose/25"
                : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant"
            }">
              <button type="button" data-toggle-task="${escapeHtml(t.id)}" data-task-google="${t.isGoogle ? "1" : "0"}" class="mt-0.5 text-light-primary dark:text-soft-neon-pink cursor-pointer shrink-0">
                <span class="material-symbols-outlined text-[20px]">${t.done ? "check_circle" : "radio_button_unchecked"}</span>
              </button>
              <div class="flex-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-body text-body-md font-medium ${t.done ? "line-through opacity-65" : ""}">${escapeHtml(t.title)}</span>
                  <span class="inline-flex items-center gap-1 font-label text-[10px] px-2 py-0.5 rounded-full bg-light-primary-container/70 dark:bg-dark-primary-container/70 text-light-on-primary-container dark:text-dark-on-primary-container">${catObj.emoji} ${escapeHtml(catObj.label)}</span>
                  ${
                    dueFull
                      ? `<span class="font-mono text-[10px] px-2 py-0.5 rounded-full ${
                          isOverdue
                            ? "bg-error/15 text-error"
                            : "bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant"
                        }">📅 ${escapeHtml(dueFull)}</span>`
                      : ""
                  }
                </div>
                <div class="flex flex-wrap items-center gap-3 mt-1.5">
                  <div class="inline-flex items-center gap-1.5" title="Clique nas bolinhas para alterar prioridade (1 a 5)">
                    ${renderPrioDotsHtml(t.priority, t.id)}
                    <span class="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">P${t.priority}</span>
                  </div>
                  ${t.notes ? `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(t.notes)}</p>` : ""}
                </div>
              </div>
              <div class="flex items-center gap-0.5 shrink-0">
                <button type="button" data-edit-task="${escapeHtml(t.id)}" title="Editar tarefa" class="p-1 text-light-on-surface-variant hover:text-light-primary dark:hover:text-soft-neon-pink cursor-pointer">
                  <span class="material-symbols-outlined text-[16px]">edit</span>
                </button>
                <button type="button" data-del-task="${escapeHtml(t.id)}" data-task-google="${t.isGoogle ? "1" : "0"}" title="Excluir tarefa" class="p-1 text-light-on-surface-variant hover:text-error cursor-pointer">
                  <span class="material-symbols-outlined text-[16px]">delete</span>
                </button>
              </div>
            </div>`;
          })
          .join("")
      : `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-3 text-center">${
          agendaTaskFilterCat !== "all" || agendaTaskFilterPriority !== "all"
            ? "Nenhuma tarefa encontrada com esses filtros."
            : agendaTaskFilter === "done"
            ? "Nenhuma tarefa concluída ainda."
            : "Tudo em dia! Adicione acima qualquer pendência que não precisa de horário fixo."
        }</p>`;

    listEl.querySelectorAll("[data-toggle-task]").forEach((btn) => {
      btn.addEventListener("click", () => toggleAgendaTask(btn.dataset.toggleTask, btn.dataset.taskGoogle === "1"));
    });
    listEl.querySelectorAll("[data-edit-task]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = unified.find((x) => x.id === btn.dataset.editTask);
        if (target) openEditTaskModal(target);
      });
    });
    listEl.querySelectorAll("[data-del-task]").forEach((btn) => {
      btn.addEventListener("click", () => deleteAgendaTask(btn.dataset.delTask, btn.dataset.taskGoogle === "1"));
    });
    listEl.querySelectorAll("[data-set-task-prio]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const taskId = btn.dataset.setTaskPrio;
        const prio = Math.min(5, Math.max(1, Number(btn.dataset.prio) || 3));
        setTaskMeta(taskId, { priority: prio });
        scheduleSave();
        renderAgendaTasks();
      });
    });
  }

  function syncNewTaskPriorityPicker() {
    const picker = document.getElementById("agenda-task-priority-picker");
    const lbl = document.getElementById("agenda-task-priority-label");
    if (picker) {
      picker.dataset.level = String(agendaNewTaskPriority);
      picker.querySelectorAll("[data-prio]").forEach((dot) => {
        dot.classList.toggle("is-filled", Number(dot.dataset.prio) <= agendaNewTaskPriority);
      });
    }
    if (lbl) lbl.textContent = `${agendaNewTaskPriority}/5`;
  }

  function bindAgendaTasksEventsOnce() {
    if (gtasksEventsBound) return;
    gtasksEventsBound = true;

    const prioPicker = document.getElementById("agenda-task-priority-picker");
    if (prioPicker) {
      prioPicker.querySelectorAll("[data-prio]").forEach((dot) => {
        dot.addEventListener("click", () => {
          agendaNewTaskPriority = Math.min(5, Math.max(1, Number(dot.dataset.prio) || 3));
          syncNewTaskPriorityPicker();
        });
      });
      syncNewTaskPriorityPicker();
    }

    const toggleCatBtn = document.getElementById("toggle-add-task-cat-btn");
    const addCatBar = document.getElementById("add-task-cat-bar");
    const saveCatBtn = document.getElementById("save-new-task-cat-btn");
    const newCatName = document.getElementById("new-task-cat-name");
    const newCatEmoji = document.getElementById("new-task-cat-emoji");
    if (toggleCatBtn && addCatBar) {
      toggleCatBtn.addEventListener("click", () => {
        addCatBar.hidden = !addCatBar.hidden;
        renderTaskCategorySelects();
        if (!addCatBar.hidden) newCatName?.focus();
      });
    }
    const handleCreateCustomCat = () => {
      const label = (newCatName?.value || "").trim();
      if (!label) {
        newCatName?.focus();
        return;
      }
      const emoji = (newCatEmoji?.value || "").trim() || "🏷️";
      const id = "cat_" + uid().slice(-6);
      if (!Array.isArray(state.customTaskCategories)) state.customTaskCategories = [];
      state.customTaskCategories.push({ id, label, emoji });
      scheduleSave();
      renderTaskCategorySelects();
      const formSel = document.getElementById("agenda-task-cat");
      if (formSel) formSel.value = id;
      if (newCatName) newCatName.value = "";
      if (newCatEmoji) newCatEmoji.value = "🏷️";
      showToast(`Categoria "${emoji} ${label}" criada ✓`);
    };
    if (saveCatBtn) saveCatBtn.addEventListener("click", handleCreateCustomCat);
    if (newCatName) {
      newCatName.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleCreateCustomCat();
        }
      });
    }

    const form = document.getElementById("agenda-task-form");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const tEl = document.getElementById("agenda-task-title");
        const cEl = document.getElementById("agenda-task-cat");
        const dEl = document.getElementById("agenda-task-due");
        const tmEl = document.getElementById("agenda-task-time");
        const nEl = document.getElementById("agenda-task-notes");
        const title = (tEl?.value || "").trim();
        if (!title) return;
        await addAgendaTask({
          title,
          category: cEl?.value || "outros",
          due: dEl?.value || "",
          dueTime: tmEl?.value || "",
          notes: nEl?.value || "",
          priority: agendaNewTaskPriority
        });
        if (tEl) tEl.value = "";
        if (dEl) dEl.value = "";
        if (tmEl) tmEl.value = "";
        if (nEl) nEl.value = "";
      });
    }
    document.querySelectorAll(".agenda-task-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        agendaTaskFilter = btn.dataset.taskFilter || "pending";
        renderAgendaTasks();
      });
    });
    const filterCat = document.getElementById("agenda-task-filter-cat");
    if (filterCat) {
      filterCat.addEventListener("change", () => {
        agendaTaskFilterCat = filterCat.value || "all";
        renderAgendaTasks();
      });
    }
    const filterPrio = document.getElementById("agenda-task-filter-priority");
    if (filterPrio) {
      filterPrio.addEventListener("change", () => {
        agendaTaskFilterPriority = filterPrio.value || "all";
        renderAgendaTasks();
      });
    }
    const sortSel = document.getElementById("agenda-task-sort");
    if (sortSel) {
      sortSel.addEventListener("change", () => {
        agendaTaskSort = sortSel.value || "prio_desc";
        renderAgendaTasks();
      });
    }
    const listSel = document.getElementById("gtasks-list-select");
    if (listSel) {
      listSel.addEventListener("change", () => {
        gtasksActiveListId = listSel.value || "@default";
        fetchGoogleTasks();
      });
    }
    const refBtn = document.getElementById("gtasks-refresh-btn");
    if (refBtn) refBtn.addEventListener("click", fetchGoogleTasks);

    // Edit Task Modal events
    const editModal = document.getElementById("edit-task-modal");
    const editForm = document.getElementById("edit-task-form");
    const closeEditBtn = document.getElementById("close-edit-task-modal-btn");
    const cancelEditBtn = document.getElementById("cancel-edit-task-btn");
    const editPrioPicker = document.getElementById("edit-task-priority-picker");

    const closeEditTaskModal = () => {
      if (editModal) editModal.hidden = true;
      editingTaskRef = null;
    };
    if (closeEditBtn) closeEditBtn.addEventListener("click", closeEditTaskModal);
    if (cancelEditBtn) cancelEditBtn.addEventListener("click", closeEditTaskModal);
    if (editModal) {
      editModal.addEventListener("click", (e) => {
        if (e.target === editModal) closeEditTaskModal();
      });
    }
    if (editPrioPicker) {
      editPrioPicker.querySelectorAll("[data-edit-prio]").forEach((dot) => {
        dot.addEventListener("click", () => {
          editingTaskPriority = Math.min(5, Math.max(1, Number(dot.dataset.editPrio) || 3));
          syncEditTaskPriorityPicker();
        });
      });
    }
    if (editForm) {
      editForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!editingTaskRef) return;
        const saveBtn = document.getElementById("save-edit-task-btn");
        if (saveBtn) saveBtn.disabled = true;
        try {
          await updateAgendaTask(editingTaskRef.id, editingTaskRef.isGoogle, {
            title: document.getElementById("edit-task-title")?.value || "",
            category: document.getElementById("edit-task-cat")?.value || "outros",
            due: document.getElementById("edit-task-due")?.value || "",
            dueTime: document.getElementById("edit-task-time")?.value || "",
            notes: document.getElementById("edit-task-notes")?.value || "",
            priority: editingTaskPriority
          });
          closeEditTaskModal();
        } finally {
          if (saveBtn) saveBtn.disabled = false;
        }
      });
    }
  }

  function renderAgendaView() {
    bindAgendaTasksEventsOnce();
    renderTaskCategorySelects();
    const chipsEl = document.getElementById("gcal-quick-chips");
    if (chipsEl && !chipsEl.dataset.ready) {
      chipsEl.dataset.ready = "1";
      chipsEl.innerHTML = GCAL_QUICK_BLOCKS.map(
        (b) => `<button type="button" data-gcal-chip="${escapeHtml(b)}" class="px-2.5 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container hover:border-vibrant-rose font-label text-label-sm cursor-pointer">${escapeHtml(b)}</button>`
      ).join("");
      chipsEl.querySelectorAll("[data-gcal-chip]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const inp = document.getElementById("gcal-title-input");
          if (inp) {
            inp.value = btn.dataset.gcalChip;
            inp.focus();
          }
        });
      });
    }

    const dateInp = document.getElementById("gcal-date-input");
    if (dateInp && !dateInp.value) dateInp.value = todayKey();

    updateGcalStatusUI();
    renderAgendaTasks();
    ensureValidGoogleToken(false).then((tok) => {
      updateGcalStatusUI();
      if (tok) {
        fetchGoogleCalendarEvents();
        fetchGoogleTasks();
      } else {
        renderGcalEventsList();
      }
    });
  }

  // ==================== BÍBLIA & DEVOCIONAL ====================
  function addBibleMinutes(mins, refNote = "") {
    const val = +(Number(mins) || 0).toFixed(4);
    if (val <= 0) return;
    if (!state.bible) state.bible = { entries: [], weeklyMinutes: [0, 0, 0, 0, 0, 0, 0], sessions: [] };
    if (!Array.isArray(state.bible.weeklyMinutes) || state.bible.weeklyMinutes.length !== 7) {
      state.bible.weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
    }
    if (!Array.isArray(state.bible.sessions)) state.bible.sessions = [];
    if (!state.bible.minutesByDate || typeof state.bible.minutesByDate !== "object") state.bible.minutesByDate = {};
    addMinutesToDateMap(state.bible.minutesByDate, val, todayKey());
    syncWeeklyArrayFromDateMap(state.bible.weeklyMinutes, state.bible.minutesByDate);
    state.bible.sessions.unshift({
      id: "bs_" + uid(),
      date: todayKey(),
      time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
      minutes: val,
      ref: refNote || "Leitura & Devocional"
    });
    state.bible.sessions = state.bible.sessions.slice(0, 60);
    const prettyDur = formatMinutesExact(val, true);
    const xpGain = val >= 0.25 ? Math.max(1, Math.round(val * 2)) : 0;
    addXP(xpGain, val, `Bíblia & Devocional (${prettyDur})`);
    if (val >= 0.5) completeHabitAuto("biblia", `Devocional (${prettyDur})`);
    renderBible();
  }

  async function fetchBibleVerseAuto() {
    const book = document.getElementById("bible-book-select")?.value || "Salmos";
    const chapter = (document.getElementById("bible-chapter-input")?.value || "").trim();
    const verse = (document.getElementById("bible-verse-input")?.value || "").trim();
    const translation = document.getElementById("bible-translation-select")?.value || "por_onbv";
    const highlightEl = document.getElementById("bible-highlight-input");
    const btn = document.getElementById("bible-fetch-verse-btn");
    const lbl = document.getElementById("bible-fetch-verse-label");

    if (!chapter || !/^\d+$/.test(chapter)) {
      showToast("Informe o número do capítulo (ex.: 23) antes de buscar o texto.");
      document.getElementById("bible-chapter-input")?.focus();
      return;
    }

    if (btn) btn.disabled = true;
    if (lbl) lbl.textContent = "Buscando...";
    try {
      const qs = new URLSearchParams({ book, chapter, verse, translation });
      const res = await fetch(`/api/bible-verse?${qs.toString()}`);
      const data = await res.json();
      if (data && data.ok && data.text) {
        if (highlightEl) {
          highlightEl.value = data.text;
          highlightEl.focus();
        }
        showToast(`✨ ${data.reference} (${data.translationName}) preenchido!`);
      } else {
        showToast((data && data.error) || "Não foi possível encontrar esse capítulo/versículo.");
      }
    } catch {
      showToast("Erro de conexão ao consultar a Bíblia online.");
    } finally {
      if (btn) btn.disabled = false;
      if (lbl) lbl.textContent = "Buscar texto";
    }
  }

  function renderBible() {
    if (!state.bible || !Array.isArray(state.bible.entries)) {
      state.bible = { entries: [], weeklyMinutes: [0, 0, 0, 0, 0, 0, 0], sessions: [] };
    }
    if (!Array.isArray(state.bible.weeklyMinutes) || state.bible.weeklyMinutes.length !== 7) {
      state.bible.weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
    }

    const bibleSeries = syncWeeklyArrayFromDateMap(state.bible.weeklyMinutes, state.bible.minutesByDate || {});
    const weekBibleMins = bibleSeries.reduce((a, d) => a + d.minutes, 0);
    const weekTotalEl = document.getElementById("bible-week-total");
    if (weekTotalEl) weekTotalEl.textContent = `Semana: ${formatMinutesExact(weekBibleMins, true)}`;

    const bookSel = document.getElementById("bible-book-select");
    if (bookSel && bookSel.options.length === 0) {
      const books = window.REBRAIN_BIBLE_BOOKS || ["Salmos", "Provérbios", "Mateus", "João"];
      bookSel.innerHTML = books.map((b) => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join("");
      if (books.includes("Salmos")) bookSel.value = "Salmos";
    }

    const dateInp = document.getElementById("bible-date-input");
    if (dateInp && !dateInp.value) dateInp.value = todayKey();

    const entries = state.bible.entries;
    const badge = document.getElementById("bible-total-badge");
    if (badge) badge.textContent = `${entries.length} ${entries.length === 1 ? "registro" : "registros"}`;

    const query = (document.getElementById("bible-search-input")?.value || "").toLowerCase().trim();
    const filterDate = (document.getElementById("bible-filter-date")?.value || "").trim();
    const filtered = entries
      .slice()
      .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || "").localeCompare(a.createdAt || ""))
      .filter((e) => {
        if (filterDate && e.date !== filterDate) return false;
        if (!query) return true;
        return (
          (e.book || "").toLowerCase().includes(query) ||
          (e.chapter || "").toLowerCase().includes(query) ||
          (e.verse || "").toLowerCase().includes(query) ||
          (e.highlight || "").toLowerCase().includes(query) ||
          (e.notes || "").toLowerCase().includes(query)
        );
      });

    const listEl = document.getElementById("bible-entries-list");
    if (!listEl) return;

    listEl.innerHTML = filtered.length
      ? filtered
          .map((e) => {
            const ref = `${e.book} ${e.chapter}${e.verse ? `:${e.verse}` : ""}`;
            const dateFmt = (e.date || "").split("-").reverse().join("/");
            const durBadge = e.durationMinutes
              ? `<span class="font-mono text-[10px] px-2 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">⏱ ${escapeHtml(formatMinutesExact(e.durationMinutes, true))}</span>`
              : "";
            return `<article class="p-gutter-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
              <div class="flex items-start justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="px-2.5 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm">${escapeHtml(ref)}</span>
                  ${durBadge}
                  <span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(dateFmt)}</span>
                </div>
                <button type="button" data-del-bible="${e.id}" title="Remover registro" class="p-1 rounded-md text-light-on-surface-variant hover:text-error cursor-pointer">
                  <span class="material-symbols-outlined text-[16px]">delete</span>
                </button>
              </div>
              ${
                e.highlight
                  ? `<blockquote class="pl-3 border-l-2 border-vibrant-rose/60 italic font-body text-body-md text-light-on-surface dark:text-dark-on-surface">"${escapeHtml(e.highlight)}"</blockquote>`
                  : ""
              }
              ${
                e.notes
                  ? `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-pre-wrap leading-relaxed">${escapeHtml(e.notes)}</p>`
                  : ""
              }
            </article>`;
          })
          .join("")
      : `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-6 text-center">${
          query || filterDate
            ? "Nenhuma leitura encontrada para o filtro ou data selecionada."
            : "Nenhuma leitura bíblica registrada ainda. Use o formulário ao lado para anotar seu devocional."
        }</p>`;

    listEl.querySelectorAll("[data-del-bible]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.bible.entries = state.bible.entries.filter((x) => x.id !== btn.dataset.delBible);
        scheduleSave();
        renderBible();
        showToast("Registro devocional removido.");
      });
    });
  }

  // ==================== EXERCÍCIOS FÍSICOS ====================
  const WORKOUT_QUICK_TYPES = [
    "Musculação",
    "Caminhada",
    "Corrida",
    "Pilates",
    "Yoga",
    "Bike",
    "Dança",
    "Natação",
    "Alongamento"
  ];

  function renderWorkouts() {
    if (!state.workouts || !Array.isArray(state.workouts.entries)) state.workouts = { entries: [] };

    const chipsEl = document.getElementById("workout-quick-chips");
    if (chipsEl && !chipsEl.dataset.ready) {
      chipsEl.dataset.ready = "1";
      chipsEl.innerHTML = WORKOUT_QUICK_TYPES.map(
        (t) => `<button type="button" data-workout-chip="${escapeHtml(t)}" class="px-2.5 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container hover:border-vibrant-rose font-label text-label-sm cursor-pointer">${escapeHtml(t)}</button>`
      ).join("");
      chipsEl.querySelectorAll("[data-workout-chip]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const inp = document.getElementById("workout-type-input");
          if (inp) {
            inp.value = btn.dataset.workoutChip;
            inp.focus();
          }
        });
      });
    }

    const dateInp = document.getElementById("workout-date-input");
    if (dateInp && !dateInp.value) dateInp.value = todayKey();

    const entries = state.workouts.entries;
    const today = todayKey();
    const todayEntry = entries.find((e) => e.date === today);

    const last7Set = new Set(lastNDaysKeys(7).map((d) => d.key));
    const weekEntries = entries.filter((e) => last7Set.has(e.date));
    const weekMins = weekEntries.reduce((acc, e) => acc + (Number(e.duration) || 0), 0);

    const statusEl = document.getElementById("workout-today-status");
    if (statusEl) {
      statusEl.textContent = todayEntry ? `Feito ✓ · ${todayEntry.type}` : "Ainda não registrado";
    }
    const countEl = document.getElementById("workout-week-count");
    if (countEl) countEl.textContent = String(weekEntries.length);
    const minsEl = document.getElementById("workout-week-minutes");
    if (minsEl) minsEl.textContent = `${weekMins} min`;

    const listEl = document.getElementById("workout-entries-list");
    if (!listEl) return;

    const sorted = entries
      .slice()
      .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || "").localeCompare(a.createdAt || ""));

    listEl.innerHTML = sorted.length
      ? sorted
          .map((e) => {
            const dateFmt = (e.date || "").split("-").reverse().join("/");
            return `<article class="p-gutter-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
              <div class="flex items-start justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-title text-title-md">${escapeHtml(e.type)}</span>
                  <span class="px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-mono text-[11px]">${Number(e.duration) || 0} min</span>
                  <span class="px-2 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-[11px]">${escapeHtml(e.intensity || "Moderada")}</span>
                  <span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(dateFmt)}</span>
                </div>
                <button type="button" data-del-workout="${e.id}" title="Remover treino" class="p-1 rounded-md text-light-on-surface-variant hover:text-error cursor-pointer">
                  <span class="material-symbols-outlined text-[16px]">delete</span>
                </button>
              </div>
              ${
                e.notes
                  ? `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-pre-wrap">${escapeHtml(e.notes)}</p>`
                  : ""
              }
            </article>`;
          })
          .join("")
      : `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-6 text-center">Nenhum exercício registrado ainda. Registre seu treino ao lado para marcar automaticamente nos seus hábitos.</p>`;

    listEl.querySelectorAll("[data-del-workout]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.workouts.entries = state.workouts.entries.filter((x) => x.id !== btn.dataset.delWorkout);
        scheduleSave();
        renderWorkouts();
        showToast("Treino removido.");
      });
    });
  }

  // ==================== SKINCARE (MANHÃ & NOITE + FOTO + COMPOSIÇÃO) ====================
  const SKINCARE_DEFAULT_STEPS = [
    { value: "Limpeza", label: "1. Limpeza" },
    { value: "Tônico / Essência", label: "2. Tônico" },
    { value: "Sérum / Tratamento", label: "3. Sérum / Ativo" },
    { value: "Hidratante", label: "4. Hidratante" },
    { value: "Protetor Solar", label: "5. Protetor Solar" },
    { value: "Olhos / Lábios", label: "Olhos / Lábios" },
    { value: "Máscara / Esfoliante", label: "Máscara / Extra" }
  ];
  const SKINCARE_STEP_ORDER = SKINCARE_DEFAULT_STEPS.map((s) => s.value);

  const SKINCARE_STATUS_META = {
    em_uso: { label: "Em uso", emoji: "🧴", pillClass: "bg-success/12 text-success border-success/30" },
    a_repor: { label: "A repor", emoji: "⚠️", pillClass: "bg-warning/15 text-warning border-warning/40" },
    a_tirar: { label: "A tirar do uso", emoji: "🚫", pillClass: "bg-error/12 text-error border-error/35" },
    desejos: { label: "Lista de Desejos", emoji: "✨", pillClass: "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border-vibrant-rose/35" }
  };
  let activeSkinStatusTab = "em_uso";
  let lastValidSkinStep = "Limpeza";
  let enhanceThemedSelect = () => {};

  function syncSkincareStepSelect(selectValue = null) {
    const sel = document.getElementById("skin-step-select");
    if (!sel) return;
    if (!state.skincare) state.skincare = { products: [], logsByDate: {}, customSteps: [] };
    if (!Array.isArray(state.skincare.customSteps)) state.skincare.customSteps = [];
    const customSteps = state.skincare.customSteps
      .map((s) => String(s || "").trim())
      .filter((s) => s && !SKINCARE_STEP_ORDER.some((d) => d.toLowerCase() === s.toLowerCase()));
    const prev = selectValue || (sel.value && sel.value !== "__add_custom__" ? sel.value : lastValidSkinStep) || "Limpeza";

    const opts = [
      ...SKINCARE_DEFAULT_STEPS.map((s) => `<option value="${escapeHtml(s.value)}">${escapeHtml(s.label)}</option>`),
      ...customSteps.map((s) => `<option value="${escapeHtml(s)}" data-custom-skin-step="1">✨ ${escapeHtml(s)}</option>`),
      `<option value="__add_custom__">＋ Adicionar outra descrição...</option>`
    ];
    sel.innerHTML = opts.join("");

    const validValues = new Set([...SKINCARE_STEP_ORDER, ...customSteps]);
    const target = validValues.has(prev) ? prev : "Limpeza";
    sel.value = target;
    lastValidSkinStep = target;
    if (typeof sel._rbSyncLabel === "function") sel._rbSyncLabel();
  }

  function removeCustomSkinStep(stepName) {
    if (!state.skincare || !Array.isArray(state.skincare.customSteps)) return;
    state.skincare.customSteps = state.skincare.customSteps.filter((s) => s !== stepName);
    scheduleSave();
    syncSkincareStepSelect(lastValidSkinStep === stepName ? "Limpeza" : lastValidSkinStep);
    showToast(`Descrição "${stepName}" removida da lista.`);
  }

  function renderSkincare() {
    if (!state.skincare || typeof state.skincare !== "object") {
      state.skincare = { products: [], logsByDate: {}, customSteps: [] };
    }
    if (!Array.isArray(state.skincare.products)) state.skincare.products = [];
    if (!state.skincare.logsByDate) state.skincare.logsByDate = {};
    if (!Array.isArray(state.skincare.customSteps)) state.skincare.customSteps = [];
    syncSkincareStepSelect();

    const today = todayKey();
    const todayLog = state.skincare.logsByDate[today] || { manha: false, noite: false };

    const btnManha = document.getElementById("skincare-done-manha");
    const btnNoite = document.getElementById("skincare-done-noite");
    if (btnManha) {
      btnManha.className = `inline-flex items-center gap-2 px-4 py-2 rounded-full border font-label text-label-sm cursor-pointer transition-colors ${
        todayLog.manha
          ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent"
          : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container hover:border-vibrant-rose"
      }`;
      btnManha.innerHTML = todayLog.manha ? "<span>☀️ Manhã concluída ✓</span>" : "<span>☀️ Marcar Manhã</span>";
    }
    if (btnNoite) {
      btnNoite.className = `inline-flex items-center gap-2 px-4 py-2 rounded-full border font-label text-label-sm cursor-pointer transition-colors ${
        todayLog.noite
          ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent"
          : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container hover:border-vibrant-rose"
      }`;
      btnNoite.innerHTML = todayLog.noite ? "<span>🌙 Noite concluída ✓</span>" : "<span>🌙 Marcar Noite</span>";
    }

    document.querySelectorAll(".skin-tab-btn").forEach((btn) => {
      const active = btn.dataset.skinTab === activeSkinTab;
      btn.className = `skin-tab-btn px-3 py-1 rounded-md font-label text-label-sm cursor-pointer ${
        active
          ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
          : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
      }`;
    });

    const products = state.skincare.products;
    const statusOf = (p) => (p && SKINCARE_STATUS_META[p.status] ? p.status : "em_uso");

    // Update status tab counts & active styling
    const counts = { all: products.length, em_uso: 0, a_repor: 0, a_tirar: 0, desejos: 0 };
    products.forEach((p) => {
      counts[statusOf(p)]++;
    });
    document.querySelectorAll("[data-skin-count]").forEach((el) => {
      const k = el.dataset.skinCount;
      el.textContent = String(counts[k] ?? 0);
    });
    document.querySelectorAll(".skin-status-tab-btn").forEach((btn) => {
      const active = btn.dataset.skinStatusTab === activeSkinStatusTab;
      btn.className = `skin-status-tab-btn px-3 py-1.5 rounded-full border font-label text-[12px] cursor-pointer transition-colors ${
        active
          ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent"
          : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-vibrant-rose"
      }`;
    });

    const filtered = products
      .filter((p) => {
        if (activeSkinStatusTab !== "all" && statusOf(p) !== activeSkinStatusTab) return false;
        if (activeSkinTab === "manha") return p.timing === "manha" || p.timing === "ambos";
        if (activeSkinTab === "noite") return p.timing === "noite" || p.timing === "ambos";
        return true;
      })
      .sort((a, b) => {
        const ia = SKINCARE_STEP_ORDER.indexOf(a.step);
        const ib = SKINCARE_STEP_ORDER.indexOf(b.step);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });

    const grid = document.getElementById("skincare-products-grid");
    if (!grid) return;

    const timingLabel = (t) =>
      t === "manha" ? "☀️ Manhã" : t === "noite" ? "🌙 Noite" : "☀️🌙 Manhã & Noite";

    grid.innerHTML = filtered.length
      ? filtered
          .map((p) => {
            const st = statusOf(p);
            const stMeta = SKINCARE_STATUS_META[st];
            const imgBlock = p.imageUrl
              ? `<img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.name)}" class="w-20 h-20 rounded-lg object-cover border border-light-outline-variant dark:border-dark-outline-variant shrink-0 bg-light-surface dark:bg-dark-surface">`
              : `<div class="w-20 h-20 rounded-lg bg-light-primary-container dark:bg-dark-primary-container text-vibrant-rose dark:text-soft-neon-pink flex items-center justify-center shrink-0">
                  <span class="material-symbols-outlined text-2xl">spa</span>
                </div>`;
            const priceVal = (p.price || "").trim();
            const priceHtml = priceVal
              ? /^https?:\/\//i.test(priceVal)
                ? `<a href="${escapeHtml(priceVal)}" target="_blank" rel="noopener" class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose font-label text-[11px] text-light-primary dark:text-soft-neon-pink">Link ↗</a>`
                : `<span class="px-2 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px]">${escapeHtml(priceVal)}</span>`
              : "";
            const cardBorder =
              st === "a_repor"
                ? "border-warning/50"
                : st === "a_tirar"
                ? "border-dashed border-error/40 opacity-85"
                : st === "desejos"
                ? "border-vibrant-rose/40"
                : "border-light-outline-variant dark:border-dark-outline-variant";
            const quickMoveBtn =
              st === "desejos" || st === "a_repor"
                ? `<button type="button" data-skin-move-use="${escapeHtml(p.id)}" class="px-2.5 py-1 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[11px] hover:opacity-90 cursor-pointer">${
                    st === "desejos" ? "Comprei · Mover p/ Em uso ✓" : "Reposto · Em uso ✓"
                  }</button>`
                : "";
            return `<article class="p-gutter-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container border ${cardBorder} flex gap-3 items-start">
              ${imgBlock}
              <div class="flex-1 min-w-0 flex flex-col gap-1.5">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <h3 class="font-title text-title-md leading-snug">${escapeHtml(p.name)}</h3>
                    ${p.brand ? `<p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(p.brand)}</p>` : ""}
                  </div>
                  <button type="button" data-del-skin="${p.id}" title="Remover produto" class="p-1 rounded-md text-light-on-surface-variant hover:text-error cursor-pointer shrink-0">
                    <span class="material-symbols-outlined text-[16px]">delete</span>
                  </button>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <span class="px-2 py-0.5 rounded-full border font-label text-[11px] ${stMeta.pillClass}">${stMeta.emoji} ${stMeta.label}</span>
                  <span class="px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-[11px]">${escapeHtml(p.step || "Rotina")}</span>
                  <span class="px-2 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-[11px]">${timingLabel(p.timing)}</span>
                  ${priceHtml}
                </div>
                ${
                  p.composition
                    ? `<div class="p-2 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                        <span class="font-label text-[11px] text-light-primary dark:text-soft-neon-pink block">Composição / Ativos</span>
                        <p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant leading-snug">${escapeHtml(p.composition)}</p>
                      </div>`
                    : ""
                }
                ${
                  p.notes
                    ? `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(p.notes)}</p>`
                    : ""
                }
                <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <select data-skin-status-change="${escapeHtml(p.id)}" aria-label="Alterar status" class="rounded-md border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-[11px] py-1 pl-2 pr-6 cursor-pointer">
                    <option value="em_uso" ${st === "em_uso" ? "selected" : ""}>🧴 Em uso</option>
                    <option value="a_repor" ${st === "a_repor" ? "selected" : ""}>⚠️ A repor</option>
                    <option value="a_tirar" ${st === "a_tirar" ? "selected" : ""}>🚫 A tirar do uso</option>
                    <option value="desejos" ${st === "desejos" ? "selected" : ""}>✨ Lista de Desejos</option>
                  </select>
                  ${quickMoveBtn}
                </div>
              </div>
            </article>`;
          })
          .join("")
      : `<p class="md:col-span-2 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-6 text-center">Nenhum produto nesta lista ainda. Use o formulário acima para adicionar.</p>`;

    grid.querySelectorAll("[data-skin-status-change]").forEach((sel) => {
      enhanceThemedSelect(sel, { compact: true });
      sel.addEventListener("change", () => {
        const prod = state.skincare.products.find((x) => x.id === sel.dataset.skinStatusChange);
        if (!prod) return;
        prod.status = sel.value;
        scheduleSave();
        renderSkincare();
        const m = SKINCARE_STATUS_META[prod.status] || SKINCARE_STATUS_META.em_uso;
        showToast(`"${prod.name}" movido para ${m.emoji} ${m.label}!`);
      });
    });

    grid.querySelectorAll("[data-skin-move-use]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prod = state.skincare.products.find((x) => x.id === btn.dataset.skinMoveUse);
        if (!prod) return;
        prod.status = "em_uso";
        scheduleSave();
        renderSkincare();
        showToast(`"${prod.name}" movido para 🧴 Em uso!`);
      });
    });

    grid.querySelectorAll("[data-del-skin]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = (state.skincare.products || []).find((x) => x.id === btn.dataset.delSkin);
        if (target && target.storagePath) {
          deleteStorageFile(target.storagePath, target.bucket || "rebrain-media");
        }
        state.skincare.products = state.skincare.products.filter((x) => x.id !== btn.dataset.delSkin);
        scheduleSave();
        renderSkincare();
        showToast("Produto removido da rotina.");
      });
    });
  }

  // ==================== HOBBIES (CANTO, TAROT & OUTROS — CADERNOS, ÁUDIO & FOTOS) ====================
  function getHobbyNotebooks(hobby) {
    if (!hobby) return [];
    return (state.notebooks || []).filter(
      (nb) => nb.type === "hobby" && (nb.hobbyId === hobby.id || (!nb.hobbyId && nb.category === hobby.name))
    );
  }

  function createHobbyNotebook() {
    const hobby = getActiveHobby();
    const nb = {
      id: "nb_" + uid(),
      title: "",
      type: "hobby",
      hobbyId: hobby.id,
      category: hobby.name,
      tag: "",
      status: "em-estudo",
      notes: "",
      links: [],
      images: [],
      recordings: [],
      aiSummary: "",
      aiProvider: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    state.notebooks.unshift(nb);
    activeHobbyNotebookId = nb.id;
    scheduleSave();
    renderHobbies();
    renderNotebooksView();
    renderHeaderAndDashboard();
    const titleEl = document.getElementById("hobby-entry-title");
    if (titleEl) titleEl.focus();
  }

  function renderHobbies() {
    const hobby = getActiveHobby();
    const items = (state.hobbies && state.hobbies.items) || [];

    const tabsBar = document.getElementById("hobby-tabs-bar");
    if (tabsBar) {
      tabsBar.innerHTML = items
        .map((h) => {
          const isCur = h.id === hobby.id;
          return `<div class="inline-flex items-center rounded-full border transition-colors ${
            isCur
              ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent"
              : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose/60"
          }">
            <button type="button" data-select-hobby="${h.id}" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 font-label text-label-sm cursor-pointer">
              <span class="material-symbols-outlined text-[16px]">${escapeHtml(h.icon || "palette")}</span>
              <span>${escapeHtml(h.name)}</span>
            </button>
            ${
              items.length > 1
                ? `<button type="button" data-del-hobby="${h.id}" title="Remover hobby" class="pr-2.5 text-xs opacity-75 hover:opacity-100 cursor-pointer">×</button>`
                : ""
            }
          </div>`;
        })
        .join("");

      tabsBar.querySelectorAll("[data-select-hobby]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.hobbies.activeHobbyId = btn.dataset.selectHobby;
          activeHobbyNotebookId = null;
          // Auto-set transcribe default: off for singing/music, on for Tarot/others
          const nextH = getActiveHobby();
          const trToggle = document.getElementById("hobby-transcribe-toggle");
          if (trToggle) {
            const isMusic = nextH.icon === "mic" || nextH.icon === "music_note" || /canto|m[uú]sica|viol[aã]o|piano/i.test(nextH.name);
            trToggle.checked = !isMusic;
          }
          scheduleSave();
          renderHobbies();
        });
      });

      tabsBar.querySelectorAll("[data-del-hobby]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.delHobby;
          state.hobbies.items = state.hobbies.items.filter((x) => x.id !== id);
          if (state.hobbies.activeHobbyId === id) {
            state.hobbies.activeHobbyId = state.hobbies.items[0]?.id || null;
            activeHobbyNotebookId = null;
          }
          scheduleSave();
          renderHobbies();
          showToast("Hobby removido.");
        });
      });
    }

    // Active hobby header
    const iconEl = document.getElementById("hobby-active-icon");
    const nameEl = document.getElementById("hobby-active-name");
    const noteEl = document.getElementById("hobby-active-note");
    const statsEl = document.getElementById("hobby-week-stats");
    const emptyIcon = document.getElementById("hobby-empty-icon");
    const emptyTitle = document.getElementById("hobby-empty-title");

    if (iconEl) iconEl.textContent = hobby.icon || "palette";
    if (nameEl) nameEl.textContent = hobby.name;
    if (noteEl) noteEl.textContent = hobby.note || "Cadernos, gravações de áudio, fotos e referências deste hobby.";
    if (statsEl) statsEl.textContent = `${hobby.sessionsThisWeek || 0} sessões · ${hobby.minutes || 0} min`;
    if (emptyIcon) emptyIcon.textContent = hobby.icon || "palette";
    if (emptyTitle) emptyTitle.textContent = `Comece um caderno de ${hobby.name}`;

    // Initialize transcribe toggle default once
    const trToggle = document.getElementById("hobby-transcribe-toggle");
    if (trToggle && !trToggle.dataset.init) {
      trToggle.dataset.init = "1";
      const isMusic = hobby.icon === "mic" || hobby.icon === "music_note" || /canto|m[uú]sica/i.test(hobby.name);
      trToggle.checked = !isMusic;
    }

    // Hobby notebooks list
    const allEntries = getHobbyNotebooks(hobby);
    const countEl = document.getElementById("hobby-entries-count");
    if (countEl) countEl.textContent = String(allEntries.length);

    if (!activeHobbyNotebookId || !allEntries.some((n) => n.id === activeHobbyNotebookId)) {
      activeHobbyNotebookId = allEntries[0]?.id || null;
    }

    const query = (document.getElementById("hobby-entries-search")?.value || "").toLowerCase().trim();
    const filtered = allEntries.filter((nb) => {
      if (!query) return true;
      return (
        (nb.title || "").toLowerCase().includes(query) ||
        (nb.tag || "").toLowerCase().includes(query) ||
        (nb.notes || "").toLowerCase().includes(query)
      );
    });

    const listEl = document.getElementById("hobby-entries-list");
    if (listEl) {
      listEl.innerHTML = filtered.length
        ? filtered
            .map((nb) => {
              const active = nb.id === activeHobbyNotebookId;
              return `<button type="button" data-open-hobby-nb="${nb.id}" class="w-full text-left p-3 rounded-md border transition-colors cursor-pointer ${
                active
                  ? "bg-light-primary-container dark:bg-dark-primary-container border-vibrant-rose/50"
                  : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose/40"
              }">
                <div class="flex items-center justify-between gap-2 mb-1">
                  <span class="font-label text-[11px] px-2 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(nb.tag || hobby.name)}</span>
                  <span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${formatDateBR(nb.updatedAt)}</span>
                </div>
                <p class="font-title text-title-md line-clamp-1">${escapeHtml(nb.title || "Sem título")}</p>
                <div class="flex items-center gap-3 mt-1 text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span>🖼️ ${(nb.images || []).length}</span>
                  <span>🎙️ ${(nb.recordings || []).length}</span>
                  <span>🔗 ${(nb.links || []).length}</span>
                </div>
              </button>`;
            })
            .join("")
        : `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-4 text-center">Nenhum caderno em ${escapeHtml(hobby.name)} ainda.</p>`;

      listEl.querySelectorAll("[data-open-hobby-nb]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeHobbyNotebookId = btn.dataset.openHobbyNb;
          renderHobbies();
        });
      });
    }

    renderHobbyEditor();
  }

  function renderHobbyEditor() {
    const nb = (state.notebooks || []).find((n) => n.id === activeHobbyNotebookId);
    const emptyEl = document.getElementById("hobby-empty-state");
    const cardEl = document.getElementById("hobby-editor-card");
    if (!emptyEl || !cardEl) return;

    if (!nb) {
      emptyEl.hidden = false;
      cardEl.hidden = true;
      return;
    }
    emptyEl.hidden = true;
    cardEl.hidden = false;

    const titleEl = document.getElementById("hobby-entry-title");
    const tagEl = document.getElementById("hobby-entry-tag");
    const statusEl = document.getElementById("hobby-entry-status");
    const notesEl = document.getElementById("hobby-entry-notes");

    if (titleEl && document.activeElement !== titleEl) titleEl.value = nb.title || "";
    if (tagEl && document.activeElement !== tagEl) tagEl.value = nb.tag || "";
    if (statusEl) statusEl.value = nb.status || "em-estudo";
    if (notesEl && document.activeElement !== notesEl) notesEl.value = nb.notes || "";

    const previewEl = document.getElementById("hobby-notes-preview");
    if (previewEl && !previewEl.hidden) {
      previewEl.innerHTML = renderMarkdownSimple(nb.notes || "");
    }

    // AI panel
    const aiPanel = document.getElementById("hobby-ai-panel");
    const aiOutput = document.getElementById("hobby-ai-output");
    if (aiPanel && aiOutput) {
      if (nb.aiSummary) {
        aiPanel.hidden = false;
        aiOutput.innerHTML = renderMarkdownSimple(nb.aiSummary);
      } else {
        aiPanel.hidden = true;
      }
    }

    // Photos gallery
    const imgsEl = document.getElementById("hobby-images-list");
    if (imgsEl) {
      imgsEl.innerHTML = (nb.images || []).length
        ? (nb.images || [])
            .map(
              (img) => `
          <div class="group relative rounded-lg overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container">
            <a href="${escapeHtml(img.url)}" target="_blank" rel="noopener" title="Abrir foto em tamanho real">
              <img src="${escapeHtml(img.url)}" alt="${escapeHtml(img.name || "Foto")}" class="w-full h-36 object-cover">
            </a>
            <button type="button" data-del-hobby-img="${img.id}" title="Remover foto" class="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-dark-background/75 text-white flex items-center justify-center opacity-90 hover:opacity-100 cursor-pointer">
              <span class="material-symbols-outlined text-[15px]">close</span>
            </button>
          </div>`
            )
            .join("")
        : `<p class="col-span-full font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Nenhuma foto anexada ainda. Clique em "Adicionar foto" para guardar imagens e referências neste caderno.</p>`;

      imgsEl.querySelectorAll("[data-del-hobby-img]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const target = (nb.images || []).find((x) => x.id === btn.dataset.delHobbyImg);
          if (target && target.storagePath) {
            deleteStorageFile(target.storagePath, target.bucket || "rebrain-media");
          }
          nb.images = (nb.images || []).filter((x) => x.id !== btn.dataset.delHobbyImg);
          nb.updatedAt = new Date().toISOString();
          scheduleSave();
          renderHobbies();
        });
      });
    }

    // Links
    const linksEl = document.getElementById("hobby-links-list");
    if (linksEl) {
      linksEl.innerHTML = (nb.links || []).length
        ? (nb.links || [])
            .map(
              (l) => `
          <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <a href="${escapeHtml(l.url)}" target="_blank" rel="noopener" class="text-body-md text-light-primary dark:text-soft-neon-pink hover:underline truncate">${escapeHtml(l.title || l.url)}</a>
            <button type="button" data-del-hobby-link="${l.id}" class="text-light-on-surface-variant hover:text-error cursor-pointer shrink-0">
              <span class="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>`
            )
            .join("")
        : `<p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Nenhum link de referência salvo ainda.</p>`;

      linksEl.querySelectorAll("[data-del-hobby-link]").forEach((btn) => {
        btn.addEventListener("click", () => {
          nb.links = (nb.links || []).filter((x) => x.id !== btn.dataset.delHobbyLink);
          nb.updatedAt = new Date().toISOString();
          scheduleSave();
          renderHobbies();
        });
      });
    }

    // Audio recordings
    const recs = nb.recordings || [];
    const recsCount = document.getElementById("hobby-recordings-count");
    if (recsCount) recsCount.textContent = `${recs.length} ${recs.length === 1 ? "gravação" : "gravações"}`;

    const recsEl = document.getElementById("hobby-recordings-list");
    if (recsEl) {
      recsEl.innerHTML = recs.length
        ? recs
            .map(
              (r) => `
          <div class="p-gutter-md rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">🎙️ ${escapeHtml(r.createdAt)} · ${escapeHtml(r.durationLabel || "")}</span>
              <div class="flex items-center gap-2">
                ${r.transcript ? `<button type="button" data-enhance-hobby-rec="${r.id}" class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink hover:underline cursor-pointer">Organizar com IA</button>` : ""}
                <button type="button" data-del-hobby-rec="${r.id}" class="text-light-on-surface-variant hover:text-error cursor-pointer" title="Apagar gravação">
                  <span class="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </div>
            </div>
            ${r.audioUrl ? `<audio controls src="${escapeHtml(r.audioUrl)}" class="w-full h-9"></audio>` : ""}
            ${r.transcript ? `<p class="font-body text-body-md leading-relaxed">${escapeHtml(r.transcript)}</p>` : ""}
          </div>`
            )
            .join("")
        : `<p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Clique em "Gravar áudio" acima para salvar uma gravação de prática ou reflexão falada.</p>`;

      recsEl.querySelectorAll("[data-enhance-hobby-rec]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const rec = (nb.recordings || []).find((x) => x.id === btn.dataset.enhanceHobbyRec);
          if (rec && rec.transcript) enhanceNotebookWithAI(nb, rec.transcript);
        });
      });

      recsEl.querySelectorAll("[data-del-hobby-rec]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const target = (nb.recordings || []).find((x) => x.id === btn.dataset.delHobbyRec);
          if (target && target.storagePath) {
            deleteStorageFile(target.storagePath, "rebrain-audio");
          }
          nb.recordings = (nb.recordings || []).filter((x) => x.id !== btn.dataset.delHobbyRec);
          nb.updatedAt = new Date().toISOString();
          scheduleSave();
          renderHobbies();
          showToast("Gravação de áudio apagada.");
        });
      });
    }
  }

  // ==================== IDIOMAS (MULTI-IDIOMA + META SEMANAL + FLASHCARDS + HISTÓRICO) ====================
  function ensureLanguageTracking(lang) {
    if (!lang) return;
    if (!Array.isArray(lang.weeklyMinutes) || lang.weeklyMinutes.length !== 7) {
      lang.weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
    }
    if (!lang.weeklyGoalMinutes || Number(lang.weeklyGoalMinutes) < 15) {
      lang.weeklyGoalMinutes = 120;
    }
    if (!Array.isArray(lang.sessionHistory)) {
      lang.sessionHistory = [];
    }
    if (!lang.minutesByDate || typeof lang.minutesByDate !== "object") {
      lang.minutesByDate = {};
      lang.sessionHistory.forEach((s) => {
        if (s && s.date && Number(s.minutes) > 0) {
          addMinutesToDateMap(lang.minutesByDate, Number(s.minutes), s.date);
        }
      });
      const legacySum = lang.weeklyMinutes.reduce((a, b) => a + (Number(b) || 0), 0);
      const histLast7 = getLast7DaysMinutes(lang.minutesByDate).reduce((a, d) => a + d.minutes, 0);
      if (legacySum > histLast7 + 0.01) {
        addMinutesToDateMap(lang.minutesByDate, +(legacySum - histLast7).toFixed(4), todayKey());
      }
    }
    syncWeeklyArrayFromDateMap(lang.weeklyMinutes, lang.minutesByDate);
  }

  function addLanguageMinutes(mins, detail = null, dateKey = todayKey()) {
    const val = +(Number(mins) || 0).toFixed(4);
    if (val <= 0) return;
    const lang = getActiveLanguage();
    ensureLanguageTracking(lang);
    addMinutesToDateMap(lang.minutesByDate, val, dateKey);
    syncWeeklyArrayFromDateMap(lang.weeklyMinutes, lang.minutesByDate);
    const xpGain = val >= 0.25 ? Math.max(1, Math.round(val * 2)) : 0;
    const prettyDur = formatMinutesExact(val);
    addXP(xpGain, val, detail || `${lang.name} (${prettyDur})`);
    renderLanguagesView();
    if (val >= 0.5) completeHabitAuto("idiomas", detail || `${lang.name} · +${prettyDur}`);
  }

  function recordLanguageSession({ mins, sourceType = "free", sourceId = "free", sourceName = "Estudo Livre", note = "" }) {
    const lang = getActiveLanguage();
    ensureLanguageTracking(lang);
    const safeMins = +(Math.max(1 / 60, Number(mins) || 1)).toFixed(4);
    const prettyDur = formatMinutesExact(safeMins);
    const nowTime = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

    if (sourceType === "platform") {
      const plat = (lang.platforms || []).find((p) => p.id === sourceId);
      if (plat) {
        plat.sessionsThisWeek = (plat.sessionsThisWeek || 0) + 1;
        plat.minutes = +(Number(plat.minutes || 0) + safeMins).toFixed(4);
        sourceName = plat.name;
      }
    } else if (sourceType === "flashcard") {
      const fc = (state.languages.flashcards || []).find((f) => f.id === sourceId);
      if (fc) {
        fc.reviewsThisWeek = (fc.reviewsThisWeek || 0) + 1;
        fc.minutes = +(Number(fc.minutes || 0) + safeMins).toFixed(4);
        sourceName = fc.name;
        if (safeMins >= 0.5) completeHabitAuto("flashcards", `Flashcards no ${fc.name} (${lang.name} · ${prettyDur})`);
      }
    }

    lang.sessionHistory.unshift({
      id: "ls_" + uid(),
      date: todayKey(),
      time: nowTime,
      minutes: safeMins,
      sourceType,
      sourceId,
      sourceName,
      note: String(note || "").trim()
    });
    lang.sessionHistory = lang.sessionHistory.slice(0, 60);

    addLanguageMinutes(safeMins, `${lang.name} · ${sourceName} (${prettyDur})`);
    showToast(`${prettyDur} salvos em ${sourceName} (${lang.name})!`);
  }

  function deleteLanguageSession(sessionId) {
    const lang = getActiveLanguage();
    ensureLanguageTracking(lang);
    const idx = lang.sessionHistory.findIndex((s) => s.id === sessionId);
    if (idx < 0) return;
    const item = lang.sessionHistory[idx];
    lang.sessionHistory.splice(idx, 1);

    const mins = Number(item.minutes) || 0;
    if (item.sourceType === "platform") {
      const plat = (lang.platforms || []).find((p) => p.id === item.sourceId);
      if (plat) {
        plat.sessionsThisWeek = Math.max(0, (plat.sessionsThisWeek || 0) - 1);
        plat.minutes = Math.max(0, (plat.minutes || 0) - mins);
      }
    } else if (item.sourceType === "flashcard") {
      const fc = (state.languages.flashcards || []).find((f) => f.id === item.sourceId);
      if (fc) {
        fc.reviewsThisWeek = Math.max(0, (fc.reviewsThisWeek || 0) - 1);
        fc.minutes = Math.max(0, (fc.minutes || 0) - mins);
      }
    }
    if (mins > 0) {
      const dk = item.date || todayKey();
      addMinutesToDateMap(lang.minutesByDate, -mins, dk);
      syncWeeklyArrayFromDateMap(lang.weeklyMinutes, lang.minutesByDate);
      if (state.studyMinutesByDate && typeof state.studyMinutesByDate === "object") {
        addMinutesToDateMap(state.studyMinutesByDate, -mins, dk);
        syncWeeklyArrayFromDateMap(state.weeklyMinutes, state.studyMinutesByDate);
        state.todayMinutes = +(Number(state.studyMinutesByDate[todayKey()]) || 0).toFixed(4);
      }
    }
    scheduleSave();
    renderLanguagesView();
    renderHeaderAndDashboard();
    showToast(`Sessão de ${item.sourceName} removida.`);
  }

  function updateLanguageSession(sessionId, { mins, sourceType, sourceId, sourceName, note }) {
    const lang = getActiveLanguage();
    ensureLanguageTracking(lang);
    const item = lang.sessionHistory.find((s) => s.id === sessionId);
    if (!item) return;

    const oldMins = Number(item.minutes) || 0;
    const newMins = Math.max(1, Number(mins) || 1);

    // Reverse old platform / flashcard counts
    if (item.sourceType === "platform") {
      const oldPlat = (lang.platforms || []).find((p) => p.id === item.sourceId);
      if (oldPlat) {
        oldPlat.sessionsThisWeek = Math.max(0, (oldPlat.sessionsThisWeek || 0) - 1);
        oldPlat.minutes = Math.max(0, (oldPlat.minutes || 0) - oldMins);
      }
    } else if (item.sourceType === "flashcard") {
      const oldFc = (state.languages.flashcards || []).find((f) => f.id === item.sourceId);
      if (oldFc) {
        oldFc.reviewsThisWeek = Math.max(0, (oldFc.reviewsThisWeek || 0) - 1);
        oldFc.minutes = Math.max(0, (oldFc.minutes || 0) - oldMins);
      }
    }

    // Apply new platform / flashcard counts
    let resolvedName = sourceName || item.sourceName;
    if (sourceType === "platform") {
      const newPlat = (lang.platforms || []).find((p) => p.id === sourceId);
      if (newPlat) {
        newPlat.sessionsThisWeek = (newPlat.sessionsThisWeek || 0) + 1;
        newPlat.minutes = (newPlat.minutes || 0) + newMins;
        resolvedName = newPlat.name;
      }
    } else if (sourceType === "flashcard") {
      const newFc = (state.languages.flashcards || []).find((f) => f.id === sourceId);
      if (newFc) {
        newFc.reviewsThisWeek = (newFc.reviewsThisWeek || 0) + 1;
        newFc.minutes = (newFc.minutes || 0) + newMins;
        resolvedName = newFc.name;
        completeHabitAuto("flashcards", `Flashcards no ${newFc.name} (${lang.name} · ${newMins} min)`);
      }
    }

    // Update date-keyed minutes delta for this session's actual date (works for today & previous days)
    const dk = item.date || todayKey();
    const delta = newMins - oldMins;
    if (delta !== 0) {
      addMinutesToDateMap(lang.minutesByDate, delta, dk);
      syncWeeklyArrayFromDateMap(lang.weeklyMinutes, lang.minutesByDate);
      if (state.studyMinutesByDate && typeof state.studyMinutesByDate === "object") {
        addMinutesToDateMap(state.studyMinutesByDate, delta, dk);
        syncWeeklyArrayFromDateMap(state.weeklyMinutes, state.studyMinutesByDate);
        state.todayMinutes = +(Number(state.studyMinutesByDate[todayKey()]) || 0).toFixed(4);
      }
    }

    item.minutes = newMins;
    item.sourceType = sourceType;
    item.sourceId = sourceId;
    item.sourceName = resolvedName;
    item.note = String(note || "").trim();

    scheduleSave();
    renderLanguagesView();
    renderHeaderAndDashboard();
    showToast(`Sessão atualizada: ${resolvedName} (${newMins} min)!`);
  }

  let langSessionModalCallback = null;

  function openLangSessionModal(defaultMins = 15, onConfirm = null, editingSession = null) {
    const modal = document.getElementById("lang-session-modal");
    const titleEl = document.getElementById("lang-session-modal-title");
    const minsInp = document.getElementById("lang-session-mins-input");
    const noteInp = document.getElementById("lang-session-note-input");
    const grid = document.getElementById("lang-session-sources-grid");
    if (!modal || !grid) return;

    const lang = getActiveLanguage();
    ensureLanguageTracking(lang);
    langSessionModalCallback = onConfirm;

    const isEdit = !!(editingSession && editingSession.id);
    const exactDefaultMins = Number(isEdit ? editingSession.minutes : defaultMins) || 15;
    const initialDisplayVal = exactDefaultMins < 1 ? exactDefaultMins.toFixed(2) : String(Math.round(exactDefaultMins * 100) / 100);
    if (titleEl) {
      titleEl.textContent = isEdit
        ? `Editar sessão · ${lang.name}`
        : `Onde você praticou ${lang.name}? (${formatMinutesExact(exactDefaultMins, true)})`;
    }
    if (minsInp) {
      minsInp.step = "any";
      minsInp.min = "0.01";
      minsInp.value = initialDisplayVal;
    }
    if (noteInp) noteInp.value = isEdit ? (editingSession.note || "") : "";

    const options = [];
    (lang.platforms || []).forEach((p) => {
      options.push({
        sourceType: "platform",
        sourceId: p.id,
        sourceName: p.name,
        sub: p.note || "Plataforma",
        icon: "school"
      });
    });
    (state.languages.flashcards || []).forEach((fc) => {
      options.push({
        sourceType: "flashcard",
        sourceId: fc.id,
        sourceName: fc.name,
        sub: "Flashcards · +1 revisão",
        icon: "style"
      });
    });
    options.push({
      sourceType: "free",
      sourceId: "speaking",
      sourceName: "Prática Oral / Estudo Livre",
      sub: "Conversação, vídeo, podcast ou texto",
      icon: "record_voice_over"
    });

    grid.innerHTML = options
      .map((opt, i) => {
        const isCurrent = isEdit && opt.sourceType === editingSession.sourceType && opt.sourceId === editingSession.sourceId;
        return `
      <button type="button" data-pick-lang-src="${i}" class="flex items-start gap-2.5 p-3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border ${
        isCurrent
          ? "border-vibrant-rose dark:border-soft-neon-pink ring-1 ring-vibrant-rose/40"
          : "border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose dark:hover:border-soft-neon-pink"
      } text-left transition-colors cursor-pointer">
        <span class="material-symbols-outlined text-[20px] text-vibrant-rose dark:text-soft-neon-pink shrink-0 mt-0.5">${escapeHtml(opt.icon)}</span>
        <span class="min-w-0">
          <span class="block font-label text-label-sm leading-snug">${escapeHtml(opt.sourceName)}${isCurrent ? " ✓" : ""}</span>
          <span class="block font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">${escapeHtml(opt.sub)}</span>
        </span>
      </button>`;
      })
      .join("");

    grid.querySelectorAll("[data-pick-lang-src]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const opt = options[Number(btn.dataset.pickLangSrc)];
        if (!opt) return;
        const typedVal = (minsInp?.value || "").trim();
        const mins = typedVal === initialDisplayVal ? exactDefaultMins : Math.max(1 / 60, parseFloat(typedVal) || exactDefaultMins);
        const note = (noteInp?.value || "").trim();
        modal.hidden = true;
        if (typeof langSessionModalCallback === "function") {
          const cb = langSessionModalCallback;
          langSessionModalCallback = null;
          cb();
        }
        if (isEdit) {
          updateLanguageSession(editingSession.id, {
            mins,
            sourceType: opt.sourceType,
            sourceId: opt.sourceId,
            sourceName: opt.sourceName,
            note
          });
        } else {
          recordLanguageSession({
            mins,
            sourceType: opt.sourceType,
            sourceId: opt.sourceId,
            sourceName: opt.sourceName,
            note
          });
        }
      });
    });

    modal.hidden = false;
  }

  function getPromptsForLanguage(lang) {
    const map = window.REBRAIN_LANGUAGE_PROMPTS_BY_CODE || {};
    return map[lang.whisperCode] || map.default || window.REBRAIN_LANGUAGE_PROMPTS;
  }

  function renderLanguagesView() {
    const activeLang = getActiveLanguage();
    ensureLanguageTracking(activeLang);
    const profiles = state.languages.profiles || [];

    // Meta Semanal de Idiomas + 7-day bars (rolling real last 7 days)
    const langGoal = activeLang.weeklyGoalMinutes || 120;
    const langSeries = syncWeeklyArrayFromDateMap(activeLang.weeklyMinutes, activeLang.minutesByDate || {});
    const langWeekTotal = langSeries.reduce((a, d) => a + d.minutes, 0);
    const langPct = Math.min(100, Math.round((langWeekTotal / langGoal) * 100));
    const langWeekFmt = formatMinutesExact(langWeekTotal, true);

    const langGoalHeading = document.getElementById("lang-goal-heading");
    if (langGoalHeading) langGoalHeading.textContent = `Meta Semanal · ${activeLang.name}`;
    const langGoalInp = document.getElementById("lang-goal-input");
    if (langGoalInp && document.activeElement !== langGoalInp) langGoalInp.value = String(langGoal);
    const langWeekEl = document.getElementById("lang-view-week-mins");
    if (langWeekEl) langWeekEl.textContent = langWeekFmt;
    const langPctEl = document.getElementById("lang-view-goal-pct");
    if (langPctEl) langPctEl.textContent = `${langPct}% da meta`;
    const langBarEl = document.getElementById("lang-view-bar");
    if (langBarEl) langBarEl.style.width = `${langPct}%`;
    const langSwTitle = document.getElementById("lang-sw-title");
    if (langSwTitle) langSwTitle.textContent = `Cronômetro de ${activeLang.name}`;
    const langWeekSub = document.getElementById("lang-view-week-sub");
    if (langWeekSub) langWeekSub.textContent = `${langWeekFmt} / ${langGoal} min praticados em ${activeLang.name} esta semana.`;

    const langBarsEl = document.getElementById("lang-view-bars");
    if (langBarsEl) {
      langBarsEl.innerHTML = renderSevenDayBarsHtml(langSeries, { minMax: 30, showValues: true });
    }

    // Language selector tabs
    const tabsBar = document.getElementById("language-tabs-bar");
    if (tabsBar) {
      tabsBar.innerHTML = profiles
        .map((lang) => {
          const isCur = lang.id === activeLang.id;
          return `<div class="inline-flex items-center rounded-full border transition-colors ${
            isCur
              ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent"
              : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose/60"
          }">
            <button type="button" data-select-lang="${lang.id}" class="px-3.5 py-1.5 font-label text-label-sm cursor-pointer">${escapeHtml(lang.name)} · ${escapeHtml(lang.level)}</button>
            ${
              profiles.length > 1 && lang.id !== "en" && lang.id !== "fr"
                ? `<button type="button" data-del-lang="${lang.id}" title="Remover idioma" class="pr-2.5 text-xs opacity-75 hover:opacity-100 cursor-pointer">×</button>`
                : ""
            }
          </div>`;
        })
        .join("");

      tabsBar.querySelectorAll("[data-select-lang]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.languages.activeLanguageId = btn.dataset.selectLang;
          const promptEl = document.getElementById("lang-speaking-prompt");
          if (promptEl) promptEl.textContent = "";
          scheduleSave();
          renderLanguagesView();
          renderHeaderAndDashboard();
        });
      });

      tabsBar.querySelectorAll("[data-del-lang]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.languages.profiles = state.languages.profiles.filter((p) => p.id !== btn.dataset.delLang);
          if (state.languages.activeLanguageId === btn.dataset.delLang) {
            state.languages.activeLanguageId = state.languages.profiles[0]?.id || "en";
          }
          scheduleSave();
          renderLanguagesView();
          renderHeaderAndDashboard();
        });
      });
    }

    // Active language platforms (customizable: add or remove!)
    const pHeading = document.getElementById("lang-platforms-heading");
    if (pHeading) pHeading.textContent = `Locais de Prática · ${activeLang.name}`;

    const pGrid = document.getElementById("language-platforms-grid");
    const platList = activeLang.platforms || [];
    pGrid.innerHTML = platList.length
      ? platList
          .map(
            (p) => `
      <article class="p-gutter-md rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-3">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <h3 class="font-headline text-headline-md truncate">${escapeHtml(p.name)}</h3>
            <p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(p.note || "Local de prática")}</p>
          </div>
          <div class="flex items-center gap-0.5 shrink-0">
            ${
              p.url
                ? `<a href="${escapeHtml(p.url)}" target="_blank" rel="noopener" class="p-1.5 rounded-md text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container" title="Abrir ${escapeHtml(p.name)}">
                    <span class="material-symbols-outlined text-[18px]">open_in_new</span>
                  </a>`
                : ""
            }
            <button type="button" data-del-platform="${escapeHtml(p.id)}" title="Remover ${escapeHtml(p.name)}" class="p-1.5 rounded-md text-light-on-surface-variant hover:text-error hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer">
              <span class="material-symbols-outlined text-[16px]">delete</span>
            </button>
          </div>
        </div>
        <div class="flex items-center justify-between pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
          <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${p.sessionsThisWeek || 0} sessões · ${p.minutes || 0} min</span>
          <button type="button" data-log-platform="${escapeHtml(p.id)}" class="px-3 py-1 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm hover:opacity-90 cursor-pointer">+15 min</button>
        </div>
      </article>`
          )
          .join("")
      : `<p class="md:col-span-3 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-4 text-center">Nenhum local de prática cadastrado para ${escapeHtml(activeLang.name)}. Clique em <strong>+ Adicionar local</strong> acima.</p>`;

    pGrid.querySelectorAll("[data-log-platform]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const plat = (activeLang.platforms || []).find((x) => x.id === btn.dataset.logPlatform);
        if (plat) {
          recordLanguageSession({
            mins: 15,
            sourceType: "platform",
            sourceId: plat.id,
            sourceName: plat.name
          });
        }
      });
    });

    pGrid.querySelectorAll("[data-del-platform]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = (activeLang.platforms || []).find((x) => x.id === btn.dataset.delPlatform);
        if (!target) return;
        activeLang.platforms = (activeLang.platforms || []).filter((x) => x.id !== btn.dataset.delPlatform);
        scheduleSave();
        renderLanguagesView();
        renderHeaderAndDashboard();
        if (gcalEventsCache.length) renderGcalEventsList();
        showToast(`Local "${target.name}" removido de ${activeLang.name}.`);
      });
    });

    // Flashcards section (MemHack & AnkiWeb)
    const flashcards = state.languages.flashcards || [];
    const totalReviews = flashcards.reduce((acc, f) => acc + (f.reviewsThisWeek || 0), 0);
    const fcBadge = document.getElementById("flashcards-summary-badge");
    if (fcBadge) fcBadge.textContent = `${totalReviews} revisão(ões) esta semana`;

    const fcGrid = document.getElementById("flashcards-grid");
    if (fcGrid) {
      fcGrid.innerHTML = flashcards.length
        ? flashcards
            .map(
              (fc) => `
        <div class="p-gutter-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-3">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-start gap-2.5 min-w-0">
              <span class="w-9 h-9 rounded-md bg-light-primary-container dark:bg-dark-primary-container text-vibrant-rose dark:text-soft-neon-pink flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-[20px]">style</span>
              </span>
              <div class="min-w-0">
                <h3 class="font-title text-title-md truncate">${escapeHtml(fc.name)}</h3>
                <p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(fc.note || "Baralho de flashcards")}</p>
              </div>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              ${
                fc.url
                  ? `<a href="${escapeHtml(fc.url)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-vibrant-rose">
                      <span>Abrir</span>
                      <span class="material-symbols-outlined text-[15px]">open_in_new</span>
                    </a>`
                  : ""
              }
              <button type="button" data-del-flashcard="${escapeHtml(fc.id)}" title="Remover ${escapeHtml(fc.name)}" class="p-1.5 rounded-md text-light-on-surface-variant hover:text-error hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer">
                <span class="material-symbols-outlined text-[16px]">delete</span>
              </button>
            </div>
          </div>
          <div class="flex items-center justify-between pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${fc.reviewsThisWeek || 0} revisões · ${fc.minutes || 0} min</span>
            <button type="button" data-log-flashcard="${escapeHtml(fc.id)}" class="px-3 py-1 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm hover:opacity-90 cursor-pointer">+1 revisão (10m)</button>
          </div>
        </div>`
            )
            .join("")
        : `<p class="md:col-span-2 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-3 text-center">Nenhum app de flashcards cadastrado. Clique em <strong>+ Adicionar flashcard</strong> acima.</p>`;

      fcGrid.querySelectorAll("[data-log-flashcard]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const fc = state.languages.flashcards.find((x) => x.id === btn.dataset.logFlashcard);
          if (fc) {
            recordLanguageSession({
              mins: 10,
              sourceType: "flashcard",
              sourceId: fc.id,
              sourceName: fc.name
            });
          }
        });
      });

      fcGrid.querySelectorAll("[data-del-flashcard]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const target = (state.languages.flashcards || []).find((x) => x.id === btn.dataset.delFlashcard);
          if (!target) return;
          state.languages.flashcards = (state.languages.flashcards || []).filter((x) => x.id !== btn.dataset.delFlashcard);
          scheduleSave();
          renderLanguagesView();
          renderHeaderAndDashboard();
          if (gcalEventsCache.length) renderGcalEventsList();
          showToast(`Flashcard "${target.name}" removido.`);
        });
      });
    }

    // Session History for active language
    const histHeading = document.getElementById("lang-history-heading");
    if (histHeading) histHeading.textContent = `Histórico de Sessões · ${activeLang.name}`;
    const histList = activeLang.sessionHistory || [];
    const histBadge = document.getElementById("lang-history-badge");
    if (histBadge) {
      histBadge.textContent = `${histList.length} ${histList.length === 1 ? "sessão" : "sessões"}`;
    }
    const histEl = document.getElementById("lang-session-history-list");
    if (histEl) {
      const today = todayKey();
      histEl.innerHTML = histList.length
        ? histList
            .map((s) => {
              const dateLabel = s.date === today ? "Hoje" : (s.date || "").split("-").reverse().join("/");
              const icon = s.sourceType === "flashcard" ? "style" : s.sourceType === "platform" ? "school" : "record_voice_over";
              return `<div class="px-3 py-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-3">
                <div class="flex items-start gap-2.5 min-w-0">
                  <span class="w-8 h-8 rounded-md bg-light-primary-container dark:bg-dark-primary-container text-vibrant-rose dark:text-soft-neon-pink flex items-center justify-center shrink-0">
                    <span class="material-symbols-outlined text-[17px]">${icon}</span>
                  </span>
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="font-title text-title-md leading-snug">${escapeHtml(s.sourceName || "Sessão")}</span>
                      <span class="font-mono text-[11px] px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">${Number(s.minutes) || 0} min</span>
                      <span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(dateLabel)}${s.time ? ` · ${escapeHtml(s.time)}` : ""}</span>
                    </div>
                    ${s.note ? `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">${escapeHtml(s.note)}</p>` : ""}
                  </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" data-edit-lang-session="${escapeHtml(s.id)}" title="Editar sessão" class="p-1 rounded-md text-light-on-surface-variant hover:text-light-primary dark:hover:text-soft-neon-pink cursor-pointer">
                    <span class="material-symbols-outlined text-[16px]">edit</span>
                  </button>
                  <button type="button" data-del-lang-session="${escapeHtml(s.id)}" title="Remover sessão do histórico" class="p-1 rounded-md text-light-on-surface-variant hover:text-error cursor-pointer">
                    <span class="material-symbols-outlined text-[16px]">delete</span>
                  </button>
                </div>
              </div>`;
            })
            .join("")
        : `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-4 text-center">Nenhuma sessão registrada neste histórico ainda. Ao salvar o cronômetro (ou clicar em +15 min), escolha a plataforma para salvar aqui.</p>`;

      histEl.querySelectorAll("[data-edit-lang-session]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sess = (activeLang.sessionHistory || []).find((x) => x.id === btn.dataset.editLangSession);
          if (sess) openLangSessionModal(sess.minutes, null, sess);
        });
      });

      histEl.querySelectorAll("[data-del-lang-session]").forEach((btn) => {
        btn.addEventListener("click", () => deleteLanguageSession(btn.dataset.delLangSession));
      });
    }

    // Level & Sliders for active language
    document.getElementById("lang-skills-heading").textContent = `Progresso em ${activeLang.name}`;
    document.getElementById("lang-level-select").value = activeLang.level || "A1";
    const sEl = document.getElementById("lang-skills-sliders");
    sEl.innerHTML = Object.entries(activeLang.skills || {})
      .map(
        ([k, v]) => `
      <label class="flex flex-col gap-1">
        <div class="flex justify-between font-label text-label-sm">
          <span>${escapeHtml(k)}</span>
          <span class="font-mono text-light-primary dark:text-soft-neon-pink">${v}%</span>
        </div>
        <input type="range" min="0" max="100" value="${v}" data-skill-name="${escapeHtml(k)}" class="lang-skill-slider accent-vibrant-rose">
      </label>`
      )
      .join("");

    sEl.querySelectorAll(".lang-skill-slider").forEach((inp) => {
      inp.addEventListener("input", () => {
        activeLang.skills[inp.dataset.skillName] = Number(inp.value);
        scheduleSave();
        renderHeaderAndDashboard();
        inp.previousElementSibling.lastElementChild.textContent = `${inp.value}%`;
      });
    });

    // CEFR Level Test links per active language
    const CEFR_TESTS = {
      en: [
        { name: "EF SET (Grátis · Certificado CEFR)", url: "https://www.efset.org/" },
        { name: "Cambridge English Test", url: "https://www.cambridgeenglish.org/test-your-english/" }
      ],
      fr: [
        { name: "TV5MONDE · Teste TCF", url: "https://apprendre.tv5monde.com/fr/tcf" },
        { name: "RFI Savoirs · Nivelamento", url: "https://francaisfacile.rfi.fr/fr/tester-son-niveau/" }
      ],
      es: [
        { name: "Instituto Cervantes · Teste de Nível", url: "https://ave.cervantes.es/prueba_nivel/registro/test_de_clasificacion.php?origen=webAVE" }
      ],
      default: [
        { name: "EF SET (Teste CEFR)", url: "https://www.efset.org/" }
      ]
    };
    const testsEl = document.getElementById("lang-level-tests");
    if (testsEl) {
      const list = CEFR_TESTS[activeLang.whisperCode] || CEFR_TESTS.default;
      testsEl.innerHTML = list
        .map(
          (t) =>
            `<a href="${escapeHtml(t.url)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose font-label text-[12px]">
              <span>${escapeHtml(t.name)}</span>
              <span class="material-symbols-outlined text-[14px]">open_in_new</span>
            </a>`
        )
        .join("");
    }

    // Oral practice language selector (synced with active language)
    const oralLangSel = document.getElementById("oral-lang-select");
    if (oralLangSel) {
      oralLangSel.innerHTML = profiles
        .map(
          (p) =>
            `<option value="${p.id}" ${p.id === activeLang.id ? "selected" : ""}>${escapeHtml(p.name)} (${escapeHtml(p.level)})</option>`
        )
        .join("");
    }

    // Speaking prompt for active language
    document.getElementById("lang-speaking-heading").textContent = "Prática Oral";
    document.getElementById("lang-practice-speak-label").textContent = "Modo Timer (1m)";
    document.getElementById("new-lang-notebook-label").textContent = `Novo Caderno de ${activeLang.name}`;

    const promptEl = document.getElementById("lang-speaking-prompt");
    const prompts = getPromptsForLanguage(activeLang);
    if (!promptEl.textContent || !prompts.includes(promptEl.textContent)) {
      promptEl.textContent = prompts[0];
    }

    // Recent language notebooks
    const langNbs = state.notebooks.filter((n) => n.type === "idioma");
    const grid = document.getElementById("lang-notebooks-grid");
    grid.innerHTML = langNbs.length
      ? langNbs
          .slice(0, 6)
          .map(
            (nb) => `
        <button type="button" data-open-lang-nb="${nb.id}" class="text-left p-3.5 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose transition-colors cursor-pointer">
          <div class="flex items-center justify-between gap-1 mb-1">
            <span class="font-label text-[11px] px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">${escapeHtml(nb.category || "Idioma")}</span>
          </div>
          <p class="font-title text-title-md line-clamp-1">${escapeHtml(nb.title)}</p>
          <p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2 mt-1">${escapeHtml(nb.notes || "Sem anotações ainda.")}</p>
        </button>`
          )
          .join("")
      : `<p class="text-body-md text-light-on-surface-variant col-span-3">Crie seu primeiro Caderno de ${escapeHtml(activeLang.name)} para salvar expressões, links e áudios das suas aulas.</p>`;

    grid.querySelectorAll("[data-open-lang-nb]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeNotebookId = btn.dataset.openLangNb;
        navigateTo("cadernos");
      });
    });
  }

  // ==================== AI ORAL SPEECH EVALUATION (Pronúncia, Entonação, Vocabulário, Acurácia) ====================
  async function toggleOralEvaluationRecording() {
    const btn = document.getElementById("oral-record-eval-btn");
    const iconEl = document.getElementById("oral-record-icon");
    const labelEl = document.getElementById("oral-record-label");
    const statusEl = document.getElementById("oral-eval-status");

    if (oralRecorder && oralRecorder.state === "recording") {
      oralRecorder.stop();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast("Microfone indisponível neste navegador.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      oralChunks = [];
      const mimeType = getSupportedAudioMimeType();
      oralRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      oralRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) oralChunks.push(ev.data);
      };

      oralRecorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        btn.classList.remove("mic-recording");
        iconEl.textContent = "mic";
        labelEl.textContent = "Gravar & Avaliar com IA";
        statusEl.hidden = false;
        statusEl.textContent = "Avaliando pronúncia, entonação, vocabulário e acurácia...";

        const finalMime = oralRecorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(oralChunks, { type: finalMime });
        await submitOralEvaluation(blob);
      };

      oralRecorder.start();
      btn.classList.add("mic-recording");
      iconEl.textContent = "stop";
      labelEl.textContent = "Parar e avaliar";
      statusEl.hidden = false;
      const activeLang = getActiveLanguage();
      statusEl.textContent = `Gravando em ${activeLang.name}... fale naturalmente e clique em "Parar e avaliar".`;
    } catch {
      showToast("Permita o acesso ao microfone para gravar sua fala.");
    }
  }

  async function submitOralEvaluation(blob) {
    const activeLang = getActiveLanguage();
    const promptText = document.getElementById("lang-speaking-prompt")?.textContent || "";
    const statusEl = document.getElementById("oral-eval-status");

    try {
      let data = null;
      let audioUrl = URL.createObjectURL(blob);
      let storagePath = null;

      if (runtimeMode === "vercel") {
        const audioBase64 = await blobToBase64(blob);
        const headers = { "Content-Type": "application/json" };
        if (currentAccessToken) headers["Authorization"] = `Bearer ${currentAccessToken}`;

        // Issue #17: Oral practice evaluation is ephemeral (not persisted in state),
        // so keep audio playback in-memory instead of creating orphan files in rebrain-audio.

        const res = await fetch("/api/evaluate-speech", {
          method: "POST",
          headers,
          body: JSON.stringify({
            audioBase64,
            mimeType: blob.type || "audio/webm",
            languageName: activeLang.name,
            languageCode: activeLang.whisperCode || "auto",
            level: activeLang.level || "B1",
            prompt: promptText
          })
        });
        data = await res.json();
      } else {
        const form = new FormData();
        form.append("audio", blob, "oral.webm");
        form.append("languageName", activeLang.name);
        form.append("languageCode", activeLang.whisperCode || "auto");
        form.append("level", activeLang.level || "B1");
        form.append("prompt", promptText);
        form.append("mimeType", blob.type || "audio/webm");
        const res = await fetch("/api/evaluate-speech", { method: "POST", body: form });
        data = await res.json();
        if (data && data.audioUrl) audioUrl = data.audioUrl;
      }

      if (data && data.ok && data.evaluation) {
        lastOralEval = {
          languageName: activeLang.name,
          prompt: promptText,
          provider: data.provider,
          audioUrl,
          storagePath,
          evaluation: data.evaluation
        };
        statusEl.textContent = `Avaliação concluída via ${data.provider}.`;
        renderOralEvaluation(lastOralEval);
        addXP(35, 3);
        completeHabitAuto("idiomas", `Prática oral avaliada em ${activeLang.name}`);
      } else {
        statusEl.textContent = (data && data.error) || "Não foi possível avaliar a fala.";
        showToast(statusEl.textContent);
      }
    } catch {
      statusEl.textContent = "Não foi possível conectar ao avaliador de fala agora.";
      showToast(statusEl.textContent);
    }
  }

  function renderOralEvaluation(item) {
    const box = document.getElementById("oral-eval-result");
    if (!box || !item) return;
    const ev = item.evaluation;
    const sc = ev.scores || {};
    const fb = ev.feedback || {};

    const metrics = [
      { key: "pronuncia", label: "Pronúncia" },
      { key: "entonacao", label: "Entonação & Ritmo" },
      { key: "vocabulario", label: "Vocabulário" },
      { key: "acuracia", label: "Acurácia Gramatical" },
      { key: "fluencia", label: "Fluência & Clareza" }
    ];

    const barsHtml = metrics
      .map((m) => {
        const val = Math.min(10, Math.max(0, Number(sc[m.key]) || 0));
        return `
        <div class="flex flex-col gap-1">
          <div class="flex items-center justify-between text-label-sm">
            <span class="font-label font-semibold">${m.label}</span>
            <span class="font-mono text-light-primary dark:text-soft-neon-pink">${val}/10</span>
          </div>
          <div class="w-full h-2 rounded-full bg-light-primary-container dark:bg-dark-surface overflow-hidden">
            <div class="h-full rounded-full bg-vibrant-rose dark:bg-soft-neon-pink" style="width:${val * 10}%"></div>
          </div>
          ${fb[m.key] ? `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(fb[m.key])}</p>` : ""}
        </div>`;
      })
      .join("");

    box.hidden = false;
    box.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-headline text-title-md">Avaliação Oral · ${escapeHtml(item.languageName)}</span>
          ${ev.estimatedCefr ? `<span class="px-2.5 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-mono text-[11px]">CEFR estimado: ${escapeHtml(ev.estimatedCefr)}</span>` : ""}
        </div>
        <button id="save-oral-eval-nb-btn" type="button" class="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[12px] hover:opacity-90 cursor-pointer">
          <span class="material-symbols-outlined text-[15px]">bookmark_add</span>
          <span>Salvar no Caderno</span>
        </button>
      </div>

      ${item.audioUrl ? `<audio controls src="${escapeHtml(item.audioUrl)}" class="w-full h-9"></audio>` : ""}

      <div class="grid grid-cols-1 gap-2.5">${barsHtml}</div>

      <div class="p-3 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2 text-body-md">
        <div>
          <span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">O que você falou:</span>
          <p class="mt-0.5">${escapeHtml(ev.transcript || "")}</p>
        </div>
        ${
          ev.naturalVersion
            ? `<div class="pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
                <span class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink">Versão mais natural sugerida:</span>
                <p class="mt-0.5">${escapeHtml(ev.naturalVersion)}</p>
              </div>`
            : ""
        }
      </div>

      ${
        Array.isArray(ev.nextTips) && ev.nextTips.length
          ? `<div class="text-label-sm">
              <span class="font-label font-semibold">Dicas para a próxima gravação:</span>
              <ul class="list-disc pl-5 mt-1 space-y-0.5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                ${ev.nextTips.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}
              </ul>
            </div>`
          : ""
      }
    `;

    const saveBtn = document.getElementById("save-oral-eval-nb-btn");
    if (saveBtn) {
      saveBtn.addEventListener("click", () => {
        const evMd =
          `### Avaliação Oral (${item.languageName} · CEFR estimado: ${ev.estimatedCefr || "—"})\n` +
          `- **Pronúncia:** ${sc.pronuncia ?? "—"}/10 — ${fb.pronuncia || ""}\n` +
          `- **Entonação:** ${sc.entonacao ?? "—"}/10 — ${fb.entonacao || ""}\n` +
          `- **Vocabulário:** ${sc.vocabulario ?? "—"}/10 — ${fb.vocabulario || ""}\n` +
          `- **Acurácia:** ${sc.acuracia ?? "—"}/10 — ${fb.acuracia || ""}\n` +
          `- **Fluência:** ${sc.fluencia ?? "—"}/10 — ${fb.fluencia || ""}\n\n` +
          `### Versão Natural Sugerida\n${ev.naturalVersion || ""}\n\n` +
          `### Dicas\n${(ev.nextTips || []).map((t) => `- ${t}`).join("\n")}`;

        const nb = {
          id: uid(),
          title: `Prática Oral · ${item.languageName} (${new Date().toLocaleDateString("pt-BR")})`,
          category: item.languageName,
          type: "idioma",
          status: "em-estudo",
          updatedAt: new Date().toISOString(),
          notes: `Tema: ${item.prompt}\n\nTranscrição:\n${ev.transcript || ""}`,
          aiSummary: evMd,
          aiProvider: item.provider,
          links: [],
          recordings: [
            {
              id: uid(),
              createdAt: new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }),
              durationLabel: "Prática oral",
              audioUrl: item.audioUrl || "",
              storagePath: item.storagePath || null,
              transcript: ev.transcript || "",
              model: item.provider
            }
          ]
        };
        state.notebooks.unshift(nb);
        activeNotebookId = nb.id;
        scheduleSave();
        completeHabitAuto("caderno", `Avaliação oral salva (${item.languageName})`);
        showToast("Avaliação oral salva no seu Caderno!");
        navigateTo("cadernos");
      });
    }
  }

  function extractFocusYouTubeId(raw) {
    const s = (raw || "").trim();
    if (!s) return "2igRYwRW69k";
    if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
    try {
      const u = new URL(s);
      if (u.hostname.includes("youtu.be")) {
        const id = u.pathname.replace("/", "").slice(0, 11);
        if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
      }
      const v = u.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
      if (m) return m[1];
    } catch {
      const m = s.match(/([a-zA-Z0-9_-]{11})/);
      if (m) return m[1];
    }
    return "2igRYwRW69k";
  }

  function renderFocusBgOptions() {
    if (!state.focusPrefs || typeof state.focusPrefs !== "object") {
      state.focusPrefs = createDefaultState().focusPrefs;
    }
    if (!Array.isArray(state.focusPrefs.videos) || !state.focusPrefs.videos.length) {
      state.focusPrefs.videos = createDefaultState().focusPrefs.videos;
    }
    const fp = state.focusPrefs;
    const videos = fp.videos;

    const buildOptionsHtml = (optClass = "") => {
      const cls = optClass ? ` class="${optClass}"` : "";
      const base = [
        `<option value="brain"${cls}>🌸 Cérebro Floral (tema)</option>`,
        `<option value="minimal"${cls}>✨ Minimalista (Flip Clock)</option>`
      ];
      const vids = videos.map(
        (v) => `<option value="video:${escapeHtml(v.id)}"${cls}>🎬 ${escapeHtml(v.name || "Vídeo YouTube")}</option>`
      );
      return base.concat(vids).join("");
    };

    const cfgBg = document.getElementById("cfg-focus-bg");
    const quickBg = document.getElementById("focus-quick-bg");
    if (cfgBg) {
      cfgBg.innerHTML = buildOptionsHtml();
      cfgBg.value = fp.bgMode || "brain";
      if (!cfgBg.value) cfgBg.value = "brain";
    }
    if (quickBg) {
      quickBg.innerHTML = buildOptionsHtml("text-zinc-900");
      quickBg.value = fp.bgMode || "brain";
      if (!quickBg.value) quickBg.value = "brain";
    }

    const listEl = document.getElementById("cfg-focus-videos-list");
    if (listEl) {
      listEl.innerHTML = videos
        .map((v) => {
          const ytId = extractFocusYouTubeId(v.url);
          const thumb = `https://i.ytimg.com/vi/${ytId}/mqdefault.jpg`;
          const isActive = fp.bgMode === `video:${v.id}`;
          return `<div class="rounded-lg overflow-hidden border transition-colors ${
            isActive
              ? "border-vibrant-rose bg-light-primary-container/40 dark:bg-dark-primary-container/40"
              : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container"
          } flex flex-col">
            <div class="relative aspect-video bg-black/20 overflow-hidden">
              <img src="${thumb}" alt="${escapeHtml(v.name)}" loading="lazy" class="w-full h-full object-cover">
              ${
                videos.length > 1
                  ? `<button type="button" data-del-focus-video="${v.id}" title="Remover vídeo" class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer hover:bg-error">
                      <span class="material-symbols-outlined text-[14px]">close</span>
                    </button>`
                  : ""
              }
            </div>
            <div class="p-2.5 flex items-center justify-between gap-2">
              <p class="font-title text-label-lg truncate">${escapeHtml(v.name || "Vídeo YouTube")}</p>
              <button type="button" data-use-focus-video="${v.id}" class="shrink-0 px-2.5 py-1 rounded-full font-label text-[11px] cursor-pointer ${
                isActive
                  ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
                  : "bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose"
              }">${isActive ? "Ativo ✓" : "Usar fundo"}</button>
            </div>
          </div>`;
        })
        .join("");

      listEl.querySelectorAll("[data-use-focus-video]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.focusPrefs.bgMode = `video:${btn.dataset.useFocusVideo}`;
          scheduleSave();
          renderFocusBgOptions();
          showToast("Vídeo selecionado como fundo do cronômetro!");
        });
      });

      listEl.querySelectorAll("[data-del-focus-video]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.delFocusVideo;
          state.focusPrefs.videos = state.focusPrefs.videos.filter((x) => x.id !== id);
          if (state.focusPrefs.bgMode === `video:${id}`) {
            state.focusPrefs.bgMode = "brain";
          }
          scheduleSave();
          renderFocusBgOptions();
          showToast("Vídeo removido da biblioteca.");
        });
      });
    }
  }

  const YEARLY_GOAL_METRICS = [
    { id: "livros_lidos", label: "Auto · Livros concluídos", unit: "livro(s)" },
    { id: "exercicios_dias", label: "Auto · Treinos registrados", unit: "treino(s)" },
    { id: "idiomas_horas", label: "Auto · Horas de idiomas", unit: "h" },
    { id: "jogos_partidas", label: "Auto · Partidas de jogos", unit: "partida(s)" },
    { id: "cadernos_dominados", label: "Auto · Cadernos dominados", unit: "caderno(s)" },
    { id: "diario_entradas", label: "Auto · Entradas no Diário", unit: "dia(s)" },
    { id: "biblia_registros", label: "Auto · Leituras da Bíblia", unit: "leitura(s)" },
    { id: "habitos_dias", label: "Auto · Dias com hábitos", unit: "dia(s)" },
    { id: "manual", label: "Manual · Acompanhar livremente", unit: "" }
  ];

  function renderProfileAvatarUI() {
    const url = (state.profile && state.profile.avatarUrl) || "";
    const img = document.getElementById("profile-avatar-img");
    const ph = document.getElementById("profile-avatar-placeholder");
    const rmBtn = document.getElementById("profile-avatar-remove-btn");
    const sideAv = document.getElementById("sidebar-user-avatar");
    if (img) {
      if (url) {
        img.src = url;
        img.hidden = false;
      } else {
        img.hidden = true;
      }
    }
    if (ph) ph.hidden = !!url;
    if (rmBtn) rmBtn.hidden = !url;
    if (sideAv) {
      if (url) {
        sideAv.src = url;
        sideAv.hidden = false;
      } else {
        sideAv.hidden = true;
      }
    }
  }

  function updateProfileVitalsBadges() {
    const birthVal = document.getElementById("cfg-birth-date")?.value || (state.profile && state.profile.birthDate) || "";
    const ageBadge = document.getElementById("cfg-age-badge");
    if (ageBadge) {
      if (birthVal && /^\d{4}-\d{2}-\d{2}$/.test(birthVal)) {
        const [y, m, d] = birthVal.split("-").map(Number);
        const now = new Date();
        let age = now.getFullYear() - y;
        const hadBday = now.getMonth() + 1 > m || (now.getMonth() + 1 === m && now.getDate() >= d);
        if (!hadBday) age--;
        const isTodayBday = now.getMonth() + 1 === m && now.getDate() === d;
        ageBadge.textContent = age >= 0 && age < 130 ? (isTodayBday ? `🎉 ${age} anos hoje!` : `${age} anos`) : "";
      } else {
        ageBadge.textContent = "";
      }
    }
    const hVal = Number(document.getElementById("cfg-height-cm")?.value || (state.profile && state.profile.heightCm) || 0);
    const wVal = Number(document.getElementById("cfg-weight-kg")?.value || (state.profile && state.profile.weightKg) || 0);
    const bmiBadge = document.getElementById("cfg-bmi-badge");
    if (bmiBadge) {
      if (hVal >= 80 && wVal >= 20) {
        const hm = hVal / 100;
        const bmi = (wVal / (hm * hm)).toFixed(1);
        bmiBadge.textContent = `IMC ${bmi}`;
      } else {
        bmiBadge.textContent = "";
      }
    }
  }

  function updateAutoGoalsPreview() {
    const keys = ["estudos", "idiomas", "leitura", "jogos", "exercicios"];
    let dailySum = 0;
    keys.forEach((k) => {
      const inp = document.getElementById(`cfg-goal-daily-${k}`);
      const wkEl = document.getElementById(`cfg-goal-weekly-${k}`);
      const val = Math.max(0, Number(inp ? inp.value : (state.dailyGoals && state.dailyGoals[k]) || 0) || 0);
      dailySum += val;
      if (wkEl) wkEl.textContent = `Semanal: ${val * 7} min`;
    });
    const dBadge = document.getElementById("cfg-auto-daily-total");
    const wBadge = document.getElementById("cfg-auto-weekly-total");
    if (dBadge) dBadge.textContent = `Diária: ${dailySum} min/dia`;
    if (wBadge) wBadge.textContent = `Semanal: ${dailySum * 7} min/sem`;
  }

  let emotionViewYear = new Date().getFullYear();
  let emotionViewMonth = new Date().getMonth();

  function renderEmotionBoard() {
    const barsEl = document.getElementById("profile-emotion-bars");
    const tlEl = document.getElementById("profile-emotion-timeline");
    const topEl = document.getElementById("profile-emotion-top-badge");
    const monthLbl = document.getElementById("emotion-month-label");
    if (!barsEl || !tlEl) return;

    const allMoods = getAllJournalMoods();
    const entries = (state.journal && state.journal.entries) || {};
    const prefix = `${emotionViewYear}-${String(emotionViewMonth + 1).padStart(2, "0")}-`;
    const first = new Date(emotionViewYear, emotionViewMonth, 1);
    const daysInMonth = new Date(emotionViewYear, emotionViewMonth + 1, 0).getDate();
    const startDow = first.getDay();

    if (monthLbl) {
      monthLbl.textContent = first.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    }

    const counts = {};
    allMoods.forEach((m) => (counts[m.id] = 0));
    let totalMarks = 0;

    Object.entries(entries).forEach(([dk, e]) => {
      if (!dk.startsWith(prefix)) return;
      getEntryMoodIds(e).forEach((mid) => {
        if (counts[mid] === undefined) counts[mid] = 0;
        counts[mid]++;
        totalMarks++;
      });
    });

    if (topEl) {
      if (!totalMarks) {
        topEl.textContent = "Sem emoções neste mês";
      } else {
        const topMood = [...allMoods].sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0))[0];
        const pct = Math.round(((counts[topMood.id] || 0) / totalMarks) * 100);
        topEl.textContent = `Predominante: ${topMood.emoji} ${topMood.label} (${pct}%)`;
      }
    }

    barsEl.innerHTML = allMoods
      .map((m) => {
        const c = counts[m.id] || 0;
        const pct = totalMarks ? Math.round((c / totalMarks) * 100) : 0;
        return `<div class="p-3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-1">
            <span class="font-label text-label-sm truncate">${escapeHtml(m.emoji || "💫")} ${escapeHtml(m.label)}</span>
            <span class="font-mono text-[11px] text-light-primary dark:text-soft-neon-pink font-semibold">${pct}%</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-light-primary-container/60 dark:bg-dark-surface overflow-hidden">
            <div class="h-full rounded-full bg-vibrant-rose dark:bg-soft-neon-pink transition-all" style="width:${pct}%"></div>
          </div>
          <span class="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${c} registro(s)</span>
        </div>`;
      })
      .join("");

    const cells = [];
    for (let i = 0; i < startDow; i++) {
      cells.push(`<div></div>`);
    }
    const today = todayKey();
    for (let d = 1; d <= daysInMonth; d++) {
      const dk = `${prefix}${String(d).padStart(2, "0")}`;
      const e = entries[dk];
      const mObjs = getEntryMoodIds(e)
        .map((id) => allMoods.find((x) => x.id === id))
        .filter(Boolean);
      const emojisStr = mObjs.length ? mObjs.slice(0, 3).map((m) => m.emoji).join("") : "·";
      const tipNames = mObjs.length ? mObjs.map((m) => m.label).join(", ") : "Sem registro";
      const label = dk.split("-").reverse().join("/");
      const isToday = dk === today;
      cells.push(`<button type="button" data-emo-day="${dk}" title="${label} · ${escapeHtml(tipNames)}" class="p-1.5 min-h-[46px] rounded-lg border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
        mObjs.length
          ? "bg-light-primary-container/55 dark:bg-dark-primary-container/55 border-vibrant-rose/45"
          : isToday
          ? "bg-light-surface-container dark:bg-dark-surface-container border-vibrant-rose/50"
          : "bg-light-surface-container/60 dark:bg-dark-surface-container/60 border-light-outline-variant/70 dark:border-dark-outline-variant/70 opacity-70 hover:opacity-100"
      }">
        <span class="text-sm leading-none tracking-tight">${emojisStr}</span>
        <span class="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${d}</span>
      </button>`);
    }
    tlEl.innerHTML = cells.join("");

    tlEl.querySelectorAll("[data-emo-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeJournalDate = btn.dataset.emoDay;
        navigateTo("diario");
      });
    });
  }

  function detectMatchingHabitForGoal(titleText) {
    const norm = String(titleText || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (norm.length < 3) return null;
    const items = (state.habits && state.habits.items) || [];
    const byAuto = (k) => items.find((h) => h.autoKey === k);

    const keywordRules = [
      { keys: ["livro", "leitura", "ler ", "paginas", "biblioteca"], habit: byAuto("leitura"), metric: "livros_lidos" },
      { keys: ["exercic", "trein", "academia", "correr", "corrida", "musculacao", "pilates", "yoga", "caminhad"], habit: byAuto("exercicio"), metric: "exercicios_dias" },
      { keys: ["ingles", "frances", "idioma", "espanhol", "fluenc", "duolingo", "vocabulario"], habit: byAuto("idiomas"), metric: "idiomas_horas" },
      { keys: ["flashcard", "anki", "memhack"], habit: byAuto("flashcards") },
      { keys: ["biblia", "devocional", "evangelho", "salmo", "oracao"], habit: byAuto("biblia"), metric: "biblia_registros" },
      { keys: ["skincare", "pele", "protetor"], habit: byAuto("skincare_am") },
      { keys: ["diario", "escrever", "reflexao", "journal"], habit: byAuto("diario"), metric: "diario_entradas" },
      { keys: ["jogo", "sudoku", "logica", "cognitiv"], habit: byAuto("jogos"), metric: "jogos_partidas" },
      { keys: ["digitacao", "digitar", "teclado", "ppm"], habit: byAuto("digitacao") },
      { keys: ["caderno", "resumo", "anotacao"], habit: byAuto("caderno"), metric: "cadernos_dominados" },
      { keys: ["canto", "tarot", "hobby", "hobbies"], habit: byAuto("hobby") },
      { keys: ["tema", "oratoria", "estudar", "estudo"], habit: byAuto("temas") }
    ];
    for (const r of keywordRules) {
      if (r.keys.some((k) => norm.includes(k)) && r.habit) {
        return { habit: r.habit, suggestedMetric: r.metric || null };
      }
    }
    // Check user-created habit names directly
    for (const h of items) {
      const hNorm = String(h.name || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      if (hNorm.length >= 3 && (norm.includes(hNorm) || hNorm.split(/\s+/).some((w) => w.length >= 4 && norm.includes(w)))) {
        return { habit: h, suggestedMetric: null };
      }
    }
    return null;
  }

  function populateYearlyGoalSourceOptions(selectEl, selectedVal = "manual") {
    if (!selectEl) return;
    const habits = (state.habits && state.habits.items) || [];
    const habitOpts = habits
      .map((h) => `<option value="habit:${h.id}" ${selectedVal === `habit:${h.id}` ? "selected" : ""}>Hábito · ${escapeHtml(h.name)}</option>`)
      .join("");
    const metricOpts = YEARLY_GOAL_METRICS.map(
      (m) => `<option value="${m.id}" ${selectedVal === m.id ? "selected" : ""}>${escapeHtml(m.label)}</option>`
    ).join("");
    selectEl.innerHTML = `
      <optgroup label="Vincular a um Hábito (dias concluídos)">
        ${habitOpts}
        <option value="__new_habit__">+ Criar novo hábito e vincular</option>
      </optgroup>
      <optgroup label="Métricas Automáticas / Manual">
        ${metricOpts}
      </optgroup>`;
  }

  function getYearlyGoalAutoValue(metric) {
    if (String(metric || "").startsWith("habit:")) {
      const hid = metric.slice(6);
      const yrPrefix = `${new Date().getFullYear()}-`;
      const comps = (state.habits && state.habits.completions) || {};
      return Object.entries(comps).filter(([dk, arr]) => dk.startsWith(yrPrefix) && Array.isArray(arr) && arr.includes(hid)).length;
    }
    if (metric === "livros_lidos") {
      return ((state.reading && state.reading.books) || []).filter((b) => b.status === "concluido").length;
    }
    if (metric === "exercicios_dias") {
      return ((state.workouts && state.workouts.entries) || []).length;
    }
    if (metric === "idiomas_horas") {
      const profs = (state.languages && state.languages.profiles) || [];
      let totalMins = 0;
      profs.forEach((p) => {
        const histMins = (p.sessionsHistory || []).reduce((s, x) => s + (Number(x.minutes) || 0), 0);
        const platMins = (p.platforms || []).reduce((s, x) => s + (Number(x.minutes) || 0), 0);
        totalMins += Math.max(histMins, platMins);
      });
      return Math.round((totalMins / 60) * 10) / 10;
    }
    if (metric === "jogos_partidas") {
      return ((state.gameStats && state.gameStats.history) || []).length;
    }
    if (metric === "cadernos_dominados") {
      return (state.notebooks || []).filter((n) => n.status === "dominado").length;
    }
    if (metric === "diario_entradas") {
      return Object.keys((state.journal && state.journal.entries) || {}).length;
    }
    if (metric === "biblia_registros") {
      return ((state.bible && state.bible.entries) || []).length;
    }
    if (metric === "habitos_dias") {
      const comps = (state.habits && state.habits.completions) || {};
      return Object.values(comps).filter((arr) => Array.isArray(arr) && arr.length > 0).length;
    }
    return 0;
  }

  function renderYearlyGoals() {
    if (!state.yearlyGoals) state.yearlyGoals = createDefaultState().yearlyGoals;
    if (!Array.isArray(state.yearlyGoals.current)) state.yearlyGoals.current = [];
    const yr = new Date().getFullYear();
    const nextYr = yr + 1;

    const head = document.getElementById("profile-year-goals-heading");
    const sumEl = document.getElementById("profile-year-goals-summary");
    const grid = document.getElementById("profile-year-goals-grid");
    const nextHead = document.getElementById("profile-next-year-heading");
    const nextCnt = document.getElementById("profile-next-year-count");
    const nextList = document.getElementById("profile-next-year-list");

    const srcSel = document.getElementById("yg-new-source");
    if (srcSel) populateYearlyGoalSourceOptions(srcSel, srcSel.value || "manual");

    if (head) head.textContent = `Metas de Conclusão de ${yr}`;
    if (nextHead) nextHead.textContent = `Metas para ${nextYr}`;

    const goals = state.yearlyGoals.current;
    const habits = (state.habits && state.habits.items) || [];
    let doneCount = 0;

    if (grid) {
      grid.innerHTML = goals.length
        ? goals
            .map((g, idx) => {
              const metricKey = g.metric || "manual";
              const isHabitLink = metricKey.startsWith("habit:");
              const linkedHabit = isHabitLink ? habits.find((h) => h.id === metricKey.slice(6)) : null;
              const isAuto = metricKey !== "manual";
              const metInfo = isHabitLink
                ? { label: linkedHabit ? `Hábito · ${linkedHabit.name}` : "Hábito vinculado", unit: "dia(s)" }
                : YEARLY_GOAL_METRICS.find((m) => m.id === metricKey) || YEARLY_GOAL_METRICS[YEARLY_GOAL_METRICS.length - 1];
              const curVal = isAuto ? getYearlyGoalAutoValue(metricKey) : Number(g.currentValue) || 0;
              const targetVal = Math.max(1, Number(g.target) || 1);
              const pct = Math.min(100, Math.round((curVal / targetVal) * 100));
              const isDone = g.done || (isAuto && curVal >= targetVal);
              if (isDone) doneCount++;

              const habitOptsHtml = habits
                .map((h) => `<option value="habit:${h.id}" ${metricKey === `habit:${h.id}` ? "selected" : ""}>Hábito · ${escapeHtml(h.name)}</option>`)
                .join("");
              const metricOptsHtml = YEARLY_GOAL_METRICS.map(
                (m) => `<option value="${m.id}" ${metricKey === m.id ? "selected" : ""}>${escapeHtml(m.label)}</option>`
              ).join("");

              return `<div class="p-gutter-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container border ${
                isDone ? "border-vibrant-rose/60" : "border-light-outline-variant dark:border-dark-outline-variant"
              } flex flex-col justify-between gap-3">
                <div class="flex flex-col gap-2">
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-mono text-[11px] px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">Meta ${idx + 1}</span>
                    <div class="flex items-center gap-1.5">
                      <button type="button" data-yg-toggle="${g.id}" class="inline-flex items-center gap-1 font-label text-[11px] cursor-pointer ${
                        isDone ? "text-light-primary dark:text-soft-neon-pink font-semibold" : "text-light-on-surface-variant hover:text-light-primary"
                      }">
                        <span class="material-symbols-outlined text-[16px]">${isDone ? "check_circle" : "radio_button_unchecked"}</span>
                        <span>${isDone ? "Concluída!" : "Concluir"}</span>
                      </button>
                      <button type="button" data-yg-del="${g.id}" title="Remover meta" class="p-0.5 text-light-on-surface-variant hover:text-error cursor-pointer">
                        <span class="material-symbols-outlined text-[16px]">close</span>
                      </button>
                    </div>
                  </div>
                  <input type="text" data-yg-title="${g.id}" value="${escapeHtml(g.title || "")}" placeholder="Escreva sua meta para ${yr}..." class="w-full rounded-md border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-body-md px-2.5 py-1.5 font-medium">
                  <select data-yg-metric="${g.id}" class="w-full rounded-md border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-[12px] px-2.5 py-1.5">
                    <optgroup label="Hábito Dependente (dias concluídos)">${habitOptsHtml}</optgroup>
                    <optgroup label="Métricas Automáticas / Manual">${metricOptsHtml}</optgroup>
                  </select>
                  ${
                    linkedHabit
                      ? `<span class="inline-flex items-center gap-1 font-body text-[11px] text-light-primary dark:text-soft-neon-pink">
                           <span class="material-symbols-outlined text-[14px]">link</span>
                           <span>Dependente do hábito: <strong>${escapeHtml(linkedHabit.name)}</strong></span>
                         </span>`
                      : ""
                  }
                  <div class="grid grid-cols-2 gap-2">
                    ${
                      isAuto
                        ? `<div class="flex flex-col gap-0.5 px-2.5 py-1.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                             <span class="font-label text-[10px] text-light-on-surface-variant">Progresso (auto)</span>
                             <span class="font-mono text-body-md font-bold text-light-primary dark:text-soft-neon-pink">${curVal} ${escapeHtml(metInfo.unit)}</span>
                           </div>`
                        : `<label class="flex flex-col gap-0.5">
                             <span class="font-label text-[10px] text-light-on-surface-variant">Atual</span>
                             <input type="number" min="0" step="1" data-yg-cur="${g.id}" value="${curVal}" class="w-full rounded-md border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-mono text-body-md px-2 py-1 text-center">
                           </label>`
                    }
                    <label class="flex flex-col gap-0.5">
                      <span class="font-label text-[10px] text-light-on-surface-variant">Alvo ${metInfo.unit ? `(${escapeHtml(metInfo.unit)})` : ""}</span>
                      <input type="number" min="1" step="1" data-yg-target="${g.id}" value="${targetVal}" class="w-full rounded-md border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-mono text-body-md px-2 py-1 text-center">
                    </label>
                  </div>
                </div>
                <div class="flex flex-col gap-1">
                  <div class="flex items-center justify-between font-mono text-[11px]">
                    <span class="text-light-on-surface-variant dark:text-dark-on-surface-variant">${curVal} / ${targetVal} ${escapeHtml(metInfo.unit)}</span>
                    <span class="font-semibold text-light-primary dark:text-soft-neon-pink">${isDone ? "100%" : `${pct}%`}</span>
                  </div>
                  <div class="w-full h-2 rounded-full bg-light-primary-container/60 dark:bg-dark-surface overflow-hidden">
                    <div class="h-full rounded-full bg-vibrant-rose dark:bg-soft-neon-pink transition-all" style="width:${isDone ? 100 : pct}%"></div>
                  </div>
                </div>
              </div>`;
            })
            .join("")
        : `<p class="lg:col-span-3 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-2">Nenhuma meta do ano cadastrada ainda. Clique em <strong>+ Adicionar meta</strong> acima para começar!</p>`;

      grid.querySelectorAll("[data-yg-title]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const g = state.yearlyGoals.current.find((x) => x.id === inp.dataset.ygTitle);
          if (g) {
            g.title = inp.value.trim();
            scheduleSave();
          }
        });
      });
      grid.querySelectorAll("[data-yg-metric]").forEach((sel) => {
        sel.addEventListener("change", () => {
          const g = state.yearlyGoals.current.find((x) => x.id === sel.dataset.ygMetric);
          if (g) {
            g.metric = sel.value;
            scheduleSave();
            renderYearlyGoals();
          }
        });
      });
      grid.querySelectorAll("[data-yg-target]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const g = state.yearlyGoals.current.find((x) => x.id === inp.dataset.ygTarget);
          if (g) {
            g.target = Math.max(1, Number(inp.value) || 1);
            scheduleSave();
            renderYearlyGoals();
          }
        });
      });
      grid.querySelectorAll("[data-yg-cur]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const g = state.yearlyGoals.current.find((x) => x.id === inp.dataset.ygCur);
          if (g) {
            g.currentValue = Math.max(0, Number(inp.value) || 0);
            if (g.currentValue >= (g.target || 1)) g.done = true;
            scheduleSave();
            renderYearlyGoals();
          }
        });
      });
      grid.querySelectorAll("[data-yg-toggle]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const g = state.yearlyGoals.current.find((x) => x.id === btn.dataset.ygToggle);
          if (g) {
            g.done = !g.done;
            scheduleSave();
            renderYearlyGoals();
            if (g.done) showToast(`Meta "${g.title || "do ano"}" concluída! 🎉`);
          }
        });
      });
      grid.querySelectorAll("[data-yg-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.yearlyGoals.current = state.yearlyGoals.current.filter((x) => x.id !== btn.dataset.ygDel);
          scheduleSave();
          renderYearlyGoals();
          showToast("Meta removida.");
        });
      });
    }

    if (sumEl) sumEl.textContent = `${doneCount} / ${goals.length} concluída(s)`;

    const nextArr = state.yearlyGoals.nextYear || [];
    if (nextCnt) nextCnt.textContent = `${nextArr.length} meta(s)`;
    if (nextList) {
      nextList.innerHTML = nextArr.length
        ? nextArr
            .map(
              (item) => `<div class="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                <label class="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
                  <input type="checkbox" data-nyg-check="${item.id}" ${item.done ? "checked" : ""} class="rounded-sm text-vibrant-rose focus:ring-vibrant-rose">
                  <span class="font-body text-body-md truncate ${item.done ? "line-through opacity-60" : ""}">${escapeHtml(item.title)}</span>
                </label>
                <button type="button" data-nyg-del="${item.id}" title="Remover meta" class="p-1 text-light-on-surface-variant hover:text-error cursor-pointer shrink-0">
                  <span class="material-symbols-outlined text-[16px]">close</span>
                </button>
              </div>`
            )
            .join("")
        : `<p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-1">Nenhuma meta futura cadastrada ainda. Escreva acima o que deseja realizar em ${nextYr}!</p>`;

      nextList.querySelectorAll("[data-nyg-check]").forEach((cb) => {
        cb.addEventListener("change", () => {
          const it = state.yearlyGoals.nextYear.find((x) => x.id === cb.dataset.nygCheck);
          if (it) {
            it.done = cb.checked;
            scheduleSave();
            renderYearlyGoals();
          }
        });
      });
      nextList.querySelectorAll("[data-nyg-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.yearlyGoals.nextYear = state.yearlyGoals.nextYear.filter((x) => x.id !== btn.dataset.nygDel);
          scheduleSave();
          renderYearlyGoals();
        });
      });
    }
  }

  function renderProfileGoalsForm() {
    if (!state.profile) state.profile = createDefaultState().profile;
    if (!state.dailyGoals) state.dailyGoals = createDefaultState().dailyGoals;

    const nameEl = document.getElementById("cfg-user-name");
    const birthEl = document.getElementById("cfg-birth-date");
    const heightEl = document.getElementById("cfg-height-cm");
    const weightEl = document.getElementById("cfg-weight-kg");
    const emailEl = document.getElementById("cfg-profile-email");

    if (nameEl && document.activeElement !== nameEl) nameEl.value = state.userName || "";
    if (birthEl && document.activeElement !== birthEl) birthEl.value = state.profile.birthDate || "";
    if (heightEl && document.activeElement !== heightEl) heightEl.value = state.profile.heightCm || "";
    if (weightEl && document.activeElement !== weightEl) weightEl.value = state.profile.weightKg || "";
    if (emailEl && document.activeElement !== emailEl) {
      emailEl.value = (currentUser && currentUser.email) || state.profile.email || "";
      emailEl.readOnly = !!(currentUser && currentUser.email);
    }

    ["estudos", "idiomas", "leitura", "jogos", "exercicios"].forEach((k) => {
      const inp = document.getElementById(`cfg-goal-daily-${k}`);
      if (inp && document.activeElement !== inp) inp.value = String(state.dailyGoals[k] ?? 0);
    });

    renderProfileAvatarUI();
    updateProfileVitalsBadges();
    updateAutoGoalsPreview();
    renderEmotionBoard();
    renderYearlyGoals();

    const fp = state.focusPrefs || createDefaultState().focusPrefs;
    renderFocusBgOptions();
    const fSnd = document.getElementById("cfg-focus-sound");
    const fVol = document.getElementById("cfg-focus-volume");
    const fVolLbl = document.getElementById("cfg-focus-vol-label");
    if (fSnd) fSnd.value = fp.soundMode || "none";
    if (fVol) fVol.value = String(fp.volume ?? 45);
    if (fVolLbl) fVolLbl.textContent = `${fp.volume ?? 45}%`;
  }

  // ==================== TYPING TRAINER (TEMAS ROTATIVOS + QUOTES + TEXTOS PRÓPRIOS) ====================
  let typingState = { lessonIdx: 0, dailyIdx: 0, variantOffset: 0, startTime: null, finished: false };

  function getAllTypingLessons() {
    const builtIn = (window.REBRAIN_TYPING_LESSONS || []).map((l) => ({ ...l, isCustom: false }));
    const custom = ((state.typing && state.typing.customLessons) || []).map((l) => ({ ...l, isCustom: true }));
    return [...builtIn, ...custom];
  }

  function getDailyTypingLessonIndex() {
    const list = window.REBRAIN_TYPING_LESSONS || [];
    if (!list.length) return 0;
    const dNum = Number(todayKey().replace(/-/g, "")) || 1;
    return dNum % list.length;
  }

  function getActiveTypingPassage(lesson) {
    if (!lesson) return { text: "", meta: "", diaryText: "" };
    const dNum = Number(todayKey().replace(/-/g, "")) || 1;
    if (lesson.isQuotePool) {
      const quotes = window.REBRAIN_QUOTES || [];
      if (!quotes.length) return { text: "A disciplina é a ponte entre metas e realizações.", meta: "Citação", diaryText: "" };
      const idx = (dNum + (typingState.variantOffset || 0)) % quotes.length;
      const q = quotes[idx < 0 ? idx + quotes.length : idx];
      return {
        text: q.text,
        meta: `Citação (${idx + 1}/${quotes.length}) · ${q.author}`,
        diaryText: `"${q.text}" — ${q.author}`
      };
    }
    if (Array.isArray(lesson.texts) && lesson.texts.length) {
      const idx = (dNum + (typingState.variantOffset || 0)) % lesson.texts.length;
      const txt = lesson.texts[idx < 0 ? idx + lesson.texts.length : idx];
      return {
        text: txt,
        meta: `${lesson.title} · Texto ${idx + 1}/${lesson.texts.length} (atualiza todo dia)`,
        diaryText: `"${txt}" (${lesson.title})`
      };
    }
    return {
      text: lesson.text || "",
      meta: `Meu texto salvo · ${lesson.title}`,
      diaryText: `${lesson.title}: ${lesson.text || ""}`
    };
  }

  function refreshTypingLessonSelect() {
    const sel = document.getElementById("typing-lesson-select");
    const delBtn = document.getElementById("typing-delete-custom-btn");
    if (!sel) return;
    const lessons = getAllTypingLessons();
    if (typingState.lessonIdx >= lessons.length) typingState.lessonIdx = 0;
    sel.innerHTML = lessons
      .map((l, i) => {
        const prefix = i === typingState.dailyIdx ? "★ Hoje · " : l.isCustom ? "✎ Meu · " : "";
        return `<option value="${i}">${prefix}${escapeHtml(l.title)}</option>`;
      })
      .join("");
    sel.value = String(typingState.lessonIdx);
    const cur = lessons[typingState.lessonIdx];
    if (delBtn) delBtn.hidden = !(cur && cur.isCustom);
  }

  function initTypingTrainer() {
    const sel = document.getElementById("typing-lesson-select");
    const nextBtn = document.getElementById("typing-next-btn");
    const toggleCustomBtn = document.getElementById("typing-toggle-custom-btn");
    const customForm = document.getElementById("typing-custom-form");
    const customCancel = document.getElementById("typing-custom-cancel");
    const delCustomBtn = document.getElementById("typing-delete-custom-btn");
    const saveDiaryBtn = document.getElementById("typing-save-diary-btn");

    typingState.dailyIdx = getDailyTypingLessonIndex();
    typingState.lessonIdx = typingState.dailyIdx;
    typingState.variantOffset = 0;
    refreshTypingLessonSelect();

    sel.addEventListener("change", () => {
      typingState.lessonIdx = Number(sel.value);
      typingState.variantOffset = 0;
      refreshTypingLessonSelect();
      resetTyping();
    });

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        const lessons = getAllTypingLessons();
        const cur = lessons[typingState.lessonIdx];
        if (cur && (cur.isQuotePool || (Array.isArray(cur.texts) && cur.texts.length > 1))) {
          typingState.variantOffset = (typingState.variantOffset || 0) + 1;
        } else if (lessons.length > 1) {
          typingState.lessonIdx = (typingState.lessonIdx + 1) % lessons.length;
          typingState.variantOffset = 0;
          refreshTypingLessonSelect();
        }
        resetTyping();
        const inp = document.getElementById("typing-input");
        if (inp) inp.focus();
      });
    }

    if (saveDiaryBtn) {
      saveDiaryBtn.addEventListener("click", () => {
        const lessons = getAllTypingLessons();
        const cur = lessons[typingState.lessonIdx] || lessons[0];
        const passage = getActiveTypingPassage(cur);
        if (!passage.text) return;
        const today = todayKey();
        if (!state.journal || !state.journal.entries) state.journal = { entries: {}, customMoods: [] };
        const entry = state.journal.entries[today] || { title: "", body: "", highlight: "", mood: "", moods: [] };
        const line = `✨ ${passage.diaryText || passage.text}`;
        entry.body = entry.body ? `${entry.body}\n\n${line}` : line;
        if (!entry.highlight) entry.highlight = passage.diaryText || passage.text;
        entry.updatedAt = new Date().toISOString();
        state.journal.entries[today] = entry;
        scheduleSave();
        renderJournal();
        showToast("Frase guardada no seu Diário de hoje ✓");
      });
    }

    if (toggleCustomBtn && customForm) {
      toggleCustomBtn.addEventListener("click", () => {
        customForm.hidden = !customForm.hidden;
        if (!customForm.hidden) document.getElementById("typing-custom-title")?.focus();
      });
    }
    if (customCancel && customForm) {
      customCancel.addEventListener("click", () => {
        customForm.hidden = true;
      });
    }
    if (customForm) {
      customForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const titleEl = document.getElementById("typing-custom-title");
        const textEl = document.getElementById("typing-custom-text");
        const saveNbCb = document.getElementById("typing-custom-save-notebook");
        const title = (titleEl?.value || "").trim();
        const text = (textEl?.value || "").replace(/\s+/g, " ").trim();
        if (!title || text.length < 15) {
          showToast("Escreva um título e um texto com pelo menos 15 caracteres.");
          return;
        }
        if (!state.typing) state.typing = createDefaultState().typing;
        if (!Array.isArray(state.typing.customLessons)) state.typing.customLessons = [];
        state.typing.customLessons.push({ id: "ct_" + uid(), title, text });

        if (saveNbCb && saveNbCb.checked) {
          const nb = {
            id: "nb_" + uid(),
            title,
            category: "Digitação",
            type: "tema",
            status: "em-estudo",
            notes: `## ${title}\n\n${text}`,
            aiEnhanced: "",
            aiProvider: "",
            links: [],
            images: [],
            recordings: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          state.notebooks.unshift(nb);
          renderNotebooksView();
          renderHeaderAndDashboard();
        }

        const all = getAllTypingLessons();
        typingState.lessonIdx = all.length - 1;
        typingState.variantOffset = 0;
        titleEl.value = "";
        textEl.value = "";
        customForm.hidden = true;
        scheduleSave();
        refreshTypingLessonSelect();
        resetTyping();
        showToast(
          saveNbCb && saveNbCb.checked
            ? `Texto "${title}" salvo na Digitação e também nos seus Cadernos!`
            : `Texto "${title}" salvo e pronto para treinar!`
        );
      });
    }
    if (delCustomBtn) {
      delCustomBtn.addEventListener("click", () => {
        const lessons = getAllTypingLessons();
        const cur = lessons[typingState.lessonIdx];
        if (!cur || !cur.isCustom) return;
        state.typing.customLessons = (state.typing.customLessons || []).filter((x) => x.id !== cur.id);
        typingState.lessonIdx = typingState.dailyIdx;
        typingState.variantOffset = 0;
        scheduleSave();
        refreshTypingLessonSelect();
        resetTyping();
        showToast("Texto personalizado removido.");
      });
    }

    document.getElementById("typing-reset-btn").addEventListener("click", resetTyping);
    document.getElementById("typing-input").addEventListener("input", onTypingInput);
    resetTyping();
  }

  function resetTyping() {
    typingState.startTime = null;
    typingState.finished = false;
    typingState.totalKeystrokes = 0;
    typingState.errorKeystrokes = 0;
    typingState.prevLen = 0;
    document.getElementById("typing-input").value = "";
    document.getElementById("typing-wpm").textContent = "0";
    document.getElementById("typing-acc").textContent = "100%";
    const realAccEl = document.getElementById("typing-real-acc");
    if (realAccEl) {
      realAccEl.textContent = "100%";
      realAccEl.classList.remove("text-warning", "text-error");
    }
    const lessons = getAllTypingLessons();
    const cur = lessons[typingState.lessonIdx];
    const passage = getActiveTypingPassage(cur);
    const metaEl = document.getElementById("typing-source-meta");
    if (metaEl) metaEl.textContent = passage.meta;
    const badge = document.getElementById("typing-daily-badge");
    if (badge) {
      const doneToday = (state.typing.sessions || []).some((s) => s.date === todayKey());
      badge.textContent =
        typingState.lessonIdx === typingState.dailyIdx
          ? doneToday
            ? "Tema do dia · Feito ✓"
            : "Tema do dia"
          : cur && cur.isCustom
          ? "Meu texto"
          : cur && cur.isQuotePool
          ? "Quotes"
          : "Tema escolhido";
    }
    renderTypingDisplay("");
    renderTypingHistory();
  }

  function renderTypingDisplay(typed) {
    const lessons = getAllTypingLessons();
    const lesson = lessons[typingState.lessonIdx] || lessons[0];
    if (!lesson) return;
    const target = getActiveTypingPassage(lesson).text;
    const html = target
      .split("")
      .map((ch, idx) => {
        if (idx < typed.length) {
          const cls = typed[idx] === ch ? "typing-char-correct" : "typing-char-wrong";
          return `<span class="${cls}">${escapeHtml(ch)}</span>`;
        }
        if (idx === typed.length) {
          return `<span class="typing-char-current">${escapeHtml(ch)}</span>`;
        }
        return `<span class="opacity-60">${escapeHtml(ch)}</span>`;
      })
      .join("");
    document.getElementById("typing-display").innerHTML = html;
  }

  function onTypingInput(e) {
    const val = e.target.value;
    const lessons = getAllTypingLessons();
    const lesson = lessons[typingState.lessonIdx] || lessons[0];
    if (!lesson) return;
    const target = getActiveTypingPassage(lesson).text;
    if (!typingState.startTime && val.length > 0) {
      typingState.startTime = Date.now();
    }

    // Track real keystrokes & errors (even if user backspaces and corrects!)
    const prevLen = typingState.prevLen || 0;
    if (val.length > prevLen) {
      for (let i = prevLen; i < val.length; i++) {
        typingState.totalKeystrokes = (typingState.totalKeystrokes || 0) + 1;
        if (val[i] !== target[i]) {
          typingState.errorKeystrokes = (typingState.errorKeystrokes || 0) + 1;
        }
      }
    }
    typingState.prevLen = val.length;

    renderTypingDisplay(val);

    let correct = 0;
    for (let i = 0; i < val.length; i++) {
      if (val[i] === target[i]) correct++;
    }
    const acc = val.length ? Math.round((correct / val.length) * 100) : 100;
    const totalKeys = typingState.totalKeystrokes || val.length;
    const errKeys = typingState.errorKeystrokes || 0;
    const realAcc = totalKeys ? Math.max(0, Math.round(((totalKeys - errKeys) / totalKeys) * 100)) : 100;
    const elapsedMin = typingState.startTime ? Math.max(0.05, (Date.now() - typingState.startTime) / 60000) : 1;
    const wpm = Math.round((correct / 5) / elapsedMin);

    document.getElementById("typing-wpm").textContent = String(wpm);
    document.getElementById("typing-acc").textContent = `${acc}%`;
    const realAccEl = document.getElementById("typing-real-acc");
    if (realAccEl) {
      realAccEl.textContent = errKeys > 0 ? `${realAcc}% (${errKeys} ${errKeys === 1 ? "erro" : "erros"})` : `${realAcc}%`;
      realAccEl.classList.toggle("text-warning", realAcc < 95 && realAcc >= 80);
      realAccEl.classList.toggle("text-error", realAcc < 80);
    }

    if (val.length >= target.length && !typingState.finished) {
      typingState.finished = true;
      state.typing.bestWpm = Math.max(state.typing.bestWpm || 0, wpm);
      state.typing.lastAccuracy = acc;
      state.typing.sessions.unshift({
        wpm,
        acc,
        realAcc,
        errors: errKeys,
        date: todayKey(),
        time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        lessonTitle: lesson.title
      });
      state.typing.sessions = state.typing.sessions.slice(0, 40);
      addXP(25, 3, `Digitação (${wpm} PPM · Real ${realAcc}%)`);
      playSoftChime("done");
      showToast(`Treino concluído! ${wpm} PPM · Final ${acc}% · Real ${realAcc}% (${errKeys} erros).`);
      completeHabitAuto("digitacao", `Treino integrado (${wpm} PPM · Real ${realAcc}%)`);
      const badge = document.getElementById("typing-daily-badge");
      if (badge && typingState.lessonIdx === typingState.dailyIdx) badge.textContent = "Texto do dia · Feito ✓";
      renderTypingHistory();
    }
  }

  function renderTypingHistory() {
    const el = document.getElementById("typing-history");
    const sumEl = document.getElementById("typing-records-summary");
    const logEl = document.getElementById("typing-sessions-log");
    const list = state.typing.sessions || [];
    const today = todayKey();

    if (el) {
      el.innerHTML = list.length
        ? `<span>Últimos treinos:</span> ` +
          list
            .slice(0, 5)
            .map((s) => {
              const realPart = typeof s.realAcc === "number" ? ` · Real ${s.realAcc}%` : "";
              return `<span class="px-2.5 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[11px]">${s.wpm} PPM · ${s.acc}%${realPart}</span>`;
            })
            .join("")
        : `<span>Dica: mantenha postura relaxada e priorize a precisão antes da velocidade.</span>`;
    }

    if (sumEl) {
      const best = Math.max(Number(state.typing.bestWpm) || 0, ...list.map((s) => Number(s.wpm) || 0), 0);
      const avgReal = list.length
        ? Math.round(list.reduce((a, s) => a + (Number(typeof s.realAcc === "number" ? s.realAcc : s.acc) || 0), 0) / list.length)
        : 0;
      sumEl.innerHTML = `
        <span class="font-mono text-[11px] px-2.5 py-1 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">🏆 Recorde: ${best ? `${best} PPM` : "—"}</span>
        <span class="font-mono text-[11px] px-2.5 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">Precisão real média: ${avgReal ? `${avgReal}%` : "—"}</span>
        <span class="font-mono text-[11px] px-2.5 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">${list.length} treino(s)</span>`;
    }

    if (logEl) {
      logEl.innerHTML = list.length
        ? list
            .slice(0, 20)
            .map((s) => {
              const dLabel = s.date === today ? "Hoje" : (s.date || "").split("-").reverse().slice(0, 2).join("/");
              const realBadge =
                typeof s.realAcc === "number"
                  ? `<span class="font-mono text-[11px] px-2 py-0.5 rounded-full bg-light-primary-container/60 dark:bg-dark-primary-container/60 text-light-on-primary-container dark:text-dark-on-primary-container">Real: ${s.realAcc}%${s.errors ? ` (${s.errors} err)` : ""}</span>`
                  : "";
              return `<div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-[12px]">
                <div class="flex flex-wrap items-center gap-2 min-w-0">
                  <span class="font-mono font-semibold text-light-primary dark:text-soft-neon-pink">${s.wpm} PPM</span>
                  <span class="font-mono text-[11px] px-2 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">Final: ${s.acc}%</span>
                  ${realBadge}
                  <span class="text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">${escapeHtml(s.lessonTitle || "Treino integrado")}</span>
                </div>
                <span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">${escapeHtml(dLabel)}${s.time ? ` · ${escapeHtml(s.time)}` : ""}</span>
              </div>`;
            })
            .join("")
        : `<p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-1">Complete o texto acima para inaugurar seu registro diário de velocidade e precisão.</p>`;
    }
  }

  // ==================== JOGOS COGNITIVOS (LIMITE DIÁRIO + CRONÔMETRO + RANKING) ====================
  const NATIVE_GAME_META = {
    "sudoku-nativo": { gameId: "sudoku", name: "Sudoku", icon: "grid_on", xp: 45 },
    "conexoes": { gameId: "conexo", name: "Conexões", icon: "category", xp: 35 },
    "palavra": { gameId: "letroso", name: "Palavra Secreta", icon: "spellcheck", xp: 35 },
    "cacapalavras": { gameId: "rachacuca", name: "Caça-Palavras", icon: "manage_search", xp: 30 },
    "ordena": { gameId: "ordeno", name: "Ordena", icon: "swap_vert", xp: 30 },
    "cruzadinha": { gameId: "coquetel", name: "Cruzadinha", icon: "border_all", xp: 40 },
    "expresso": { gameId: "expresso", name: "Expresso Verbal", icon: "speed", xp: 30 },
    "contexto": { gameId: "contexto", name: "Contexto", icon: "hub", xp: 35 },
    "razzle": { gameId: "razzle", name: "Razzle Soma", icon: "extension", xp: 35 },
    "stroop": { gameId: "stroop", name: "Atenção Seletiva", icon: "palette", xp: 30 },
    "memoria": { gameId: "memoria", name: "Memória Visual", icon: "grid_view", xp: 30 }
  };

  const gameTimers = {}; // { [gameId]: { elapsedSec } }
  let gameTickInterval = null;
  let selectedGameDate = todayKey();
  let gameSidePanelBound = false;
  let activeRankingDiff = "all";
  let activeSideDiff = "all";

  function ensureGameStats() {
    if (!state.gameStats || typeof state.gameStats !== "object") state.gameStats = { daily: {}, history: [] };
    if (!state.gameStats.daily || typeof state.gameStats.daily !== "object") state.gameStats.daily = {};
    if (!Array.isArray(state.gameStats.history)) state.gameStats.history = [];
    return state.gameStats;
  }

  function fmtGameSec(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function fmtCountdownToTomorrow() {
    const now = new Date();
    const next = new Date(now);
    next.setHours(24, 0, 0, 0);
    const diff = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
    const h = Math.floor(diff / 3600);
    const m = Math.floor((diff % 3600) / 60);
    const s = diff % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function getGameRecordForDate(gameId, dateKey) {
    const gs = ensureGameStats();
    const d = dateKey || todayKey();
    return (gs.daily[d] && gs.daily[d][gameId]) || null;
  }

  function getTodayGameRecord(gameId) {
    return getGameRecordForDate(gameId, todayKey());
  }

  function getGameAggregateStats(gameId, diffFilter = "all") {
    const gs = ensureGameStats();
    let matches = gs.history.filter((m) => m.gameId === gameId);
    if (diffFilter && diffFilter !== "all") {
      matches = matches.filter((m) => (m.difficulty || "Médio") === diffFilter);
    }
    const wins = matches.filter((m) => m.won !== false);
    const winTimes = wins.map((m) => Number(m.timeSec) || 0).filter((t) => t > 0);
    const bestTimeSec = winTimes.length ? Math.min(...winTimes) : null;
    const avgTimeSec = winTimes.length ? Math.round(winTimes.reduce((a, b) => a + b, 0) / winTimes.length) : null;
    return {
      plays: matches.length,
      wins: wins.length,
      bestTimeSec,
      avgTimeSec,
      todayRec: getTodayGameRecord(gameId)
    };
  }

  function captureGameSnapshotAndSolution(gameId) {
    try {
      if (gameId === "ordeno" && ordenaState && ordenaState.current && ordenaState.current.length) {
        const sorted = [...ordenaState.current].sort((a, b) => a.value - b.value);
        const rowsHtml = ordenaState.current
          .map((item, i) => {
            const ok = sorted[i] && sorted[i].label === item.label;
            return `<div class="flex items-center justify-between gap-2 px-3 py-2 rounded-md border ${
              ok ? "border-emerald-500/50 bg-emerald-500/10" : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface"
            }">
              <span class="font-title text-body-md"><strong class="font-mono text-light-primary dark:text-soft-neon-pink mr-1.5">${i + 1}º</strong>${escapeHtml(item.label)}</span>
              ${item.hint ? `<span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(item.hint)}</span>` : ""}
            </div>`;
          })
          .join("");
        const solutionReveal = `${ordenaState.title}: ` + sorted.map((x, i) => `${i + 1}º ${x.label}${x.hint ? ` (${x.hint})` : ""}`).join(" → ");
        return {
          snapshotHtml: `<div class="flex flex-col gap-2"><p class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(ordenaState.title)}</p>${rowsHtml}</div>`,
          solutionReveal
        };
      }
      if (gameId === "contexto" && ctxState && ctxState.puzzle) {
        const sorted = [...(ctxState.guesses || [])].sort((a, b) => a.rank - b.rank).slice(0, 12);
        const listHtml = sorted.length
          ? sorted
              .map(
                (g) => `<div class="flex items-center justify-between gap-2 px-3 py-1.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-[12px]">
                  <span class="font-title">${escapeHtml(g.word)}${g.isHint ? " (dica)" : ""}</span>
                  <span class="font-mono font-semibold text-light-primary dark:text-soft-neon-pink">#${g.rank}</span>
                </div>`
              )
              .join("")
          : `<p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Nenhum palpite enviado antes de encerrar.</p>`;
        const topClues = (ctxState.puzzle.close || []).slice(0, 5).join(", ");
        return {
          snapshotHtml: `<div class="flex flex-col gap-1.5"><p class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Melhores palpites (${(ctxState.guesses || []).length} tentativas):</p>${listHtml}</div>`,
          solutionReveal: `Palavra secreta: ${ctxState.puzzle.secret}${topClues ? ` · Palavras próximas: ${topClues}` : ""}`
        };
      }
      if (gameId === "letroso" && palavraState && palavraState.answerDisplay) {
        const rowsHtml = (palavraState.rows || [])
          .map((r) => {
            const letters = Array.isArray(r.letters) ? r.letters : String(r.guess || "").split("");
            const statuses = Array.isArray(r.statuses) ? r.statuses : Array.isArray(r.states) ? r.states : [];
            return `<div class="flex justify-center gap-1.5">${letters
              .map((ch, idx) => {
                const st = statuses[idx] || "absent";
                const cls =
                  st === "correct"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : st === "present"
                    ? "bg-amber-500 text-white border-amber-500"
                    : "bg-zinc-500/80 text-white border-zinc-500/80";
                return `<span class="w-9 h-9 rounded-md flex items-center justify-center font-headline font-bold text-sm border ${cls}">${escapeHtml(ch)}</span>`;
              })
              .join("")}</div>`;
          })
          .join("");
        return {
          snapshotHtml: rowsHtml
            ? `<div class="flex flex-col gap-1.5 items-center py-1">${rowsHtml}</div>`
            : `<p class="font-body text-label-sm text-center">Nenhuma tentativa registrada.</p>`,
          solutionReveal: `Palavra secreta: ${palavraState.answerDisplay}`
        };
      }
      if (gameId === "conexo" && conexoesState && conexoesState.groups && conexoesState.groups.length) {
        const solvedIndices = Array.isArray(conexoesState.solvedGroups) ? conexoesState.solvedGroups : [];
        const solvedSet = new Set(solvedIndices);
        const solvedHtml = solvedIndices
          .map((gRef) => {
            const g = typeof gRef === "object" && gRef ? gRef : conexoesState.groups[gRef];
            if (!g) return "";
            const words = Array.isArray(g.words) ? g.words : [];
            return `<div class="p-2.5 rounded-md bg-light-primary-container/60 dark:bg-dark-primary-container/60 border border-vibrant-rose/30">
              <p class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink">${escapeHtml(g.theme || "Grupo")}</p>
              <p class="font-mono text-[12px] mt-0.5">${words.map((w) => escapeHtml(w)).join(" · ")}</p>
            </div>`;
          })
          .filter(Boolean)
          .join("");
        const rem = (conexoesState.cards || [])
          .filter((c) => c && !c.solved && !solvedSet.has(c.groupIdx))
          .map((c) => c.word);
        const remHtml = rem.length
          ? `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">Restantes: ${escapeHtml(rem.join(", "))}</p>`
          : "";
        return {
          snapshotHtml: `<div class="flex flex-col gap-2">${solvedHtml || `<p class="font-body text-label-sm">Nenhum grupo concluído.</p>`}${remHtml}</div>`,
          solutionReveal: conexoesState.groups.map((g) => `${g.theme}: ${(g.words || []).join(", ")}`).join(" | ")
        };
      }
      if (gameId === "coquetel" && cwState && cwState.puzzle) {
        const p = cwState.puzzle;
        const cells = [];
        for (let r = 0; r < p.rows; r++) {
          for (let c = 0; c < p.cols; c++) {
            const k = `${r},${c}`;
            const exp = cwState.answers[k];
            const val = cwState.values[k] || "";
            if (!exp) {
              cells.push(`<div class="aspect-square rounded bg-light-surface/40 dark:bg-dark-surface/30"></div>`);
            } else {
              const ok = val === exp;
              cells.push(`<div class="aspect-square rounded border flex items-center justify-center font-mono font-bold text-xs ${
                ok
                  ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-700 dark:text-emerald-300"
                  : "bg-light-surface dark:bg-dark-surface border-light-outline-variant dark:border-dark-outline-variant"
              }">${escapeHtml(val || "·")}</div>`);
            }
          }
        }
        return {
          snapshotHtml: `<div class="flex flex-col items-center gap-2"><p class="font-label text-label-sm">${escapeHtml(p.title)}</p><div class="grid gap-1 w-full max-w-[260px]" style="grid-template-columns:repeat(${p.cols},minmax(0,1fr))">${cells.join("")}</div></div>`,
          solutionReveal: `${p.title} — ` + p.words.map((w) => `${w.num}. ${w.answer || w.word || ""}`).join(" · ")
        };
      }
      if (gameId === "expresso" && expressoState && expressoState.queue && expressoState.queue.length) {
        const done = expressoState.queue.slice(0, expressoState.score || 0);
        const doneHtml = done.length
          ? done
              .map(
                (q) => `<div class="flex items-center justify-between gap-2 px-3 py-1.5 rounded-md bg-light-surface dark:bg-dark-surface border border-emerald-500/40 text-[12px]">
                  <span class="font-mono font-bold text-emerald-700 dark:text-emerald-300">✓ ${escapeHtml(q.word)}</span>
                  <span class="text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(q.hint)}</span>
                </div>`
              )
              .join("")
          : `<p class="font-body text-label-sm">Nenhuma palavra concluída nesta rodada.</p>`;
        return {
          snapshotHtml: `<div class="flex flex-col gap-1.5">${doneHtml}</div>`,
          solutionReveal: expressoState.queue.map((q) => `${q.word} (${q.hint})`).join(" · ")
        };
      }
      if (gameId === "rachacuca" && wsState && wsState.board) {
        const b = wsState.board;
        const placed = b.placed || [];
        const themeName = b.themeName || "Caça-Palavras";
        const pills = placed
          .map((p) => {
            const ok = wsState.foundWords && wsState.foundWords.has(p.word);
            return `<span class="px-2.5 py-0.5 rounded-full font-mono text-[11px] border ${
              ok
                ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent line-through opacity-90"
                : "bg-light-surface dark:bg-dark-surface border-light-outline-variant dark:border-dark-outline-variant opacity-70"
            }">${escapeHtml(p.display || p.word)}</span>`;
          })
          .join("");
        let gridHtml = "";
        if (Array.isArray(b.grid) && b.size) {
          const cells = [];
          const textSize = b.size >= 12 ? "text-[10px]" : "text-xs";
          for (let r = 0; r < b.size; r++) {
            for (let c = 0; c < b.size; c++) {
              const isFound = wsState.foundCells && wsState.foundCells.has(`${r},${c}`);
              cells.push(`<div class="aspect-square rounded border font-mono ${textSize} font-bold flex items-center justify-center ${
                isFound
                  ? "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border-vibrant-rose/60"
                  : "bg-light-surface dark:bg-dark-surface border-light-outline-variant/70 dark:border-dark-outline-variant/70 opacity-65"
              }">${escapeHtml(b.grid[r][c])}</div>`);
            }
          }
          gridHtml = `<div class="grid gap-1 max-w-[360px] w-full mx-auto" style="grid-template-columns:repeat(${b.size},minmax(0,1fr))">${cells.join("")}</div>`;
        }
        return {
          snapshotHtml: `<div class="flex flex-col gap-3 items-center"><p class="font-label text-label-sm">Tema: <strong>${escapeHtml(themeName)}</strong></p><div class="flex flex-wrap justify-center gap-1.5">${pills}</div>${gridHtml}</div>`,
          solutionReveal: `Palavras (${themeName}): ${placed.map((p) => p.display || p.word).join(", ")}`
        };
      }
      if (gameId === "sudoku" && sudokuData && Array.isArray(sudokuValues) && sudokuValues.length === 81) {
        const cells = sudokuValues
          .map((v, i) => {
            const fixed = sudokuData.puzzle && sudokuData.puzzle[i] > 0;
            const ok = v && sudokuData.solution && v === sudokuData.solution[i];
            return `<div class="aspect-square flex items-center justify-center font-mono text-[11px] border border-light-outline-variant/60 dark:border-dark-outline-variant/60 ${
              fixed
                ? "font-bold bg-light-surface-container dark:bg-dark-surface-container"
                : ok
                ? "text-light-primary dark:text-soft-neon-pink font-semibold bg-light-surface dark:bg-dark-surface"
                : "bg-light-surface dark:bg-dark-surface text-light-on-surface-variant"
            }">${v || ""}</div>`;
          })
          .join("");
        const solRows = [];
        if (sudokuData.solution) {
          for (let r = 0; r < 9; r++) solRows.push(sudokuData.solution.slice(r * 9, r * 9 + 9).join(" "));
        }
        return {
          snapshotHtml: `<div class="grid grid-cols-9 max-w-[270px] mx-auto border border-vibrant-rose/50 rounded overflow-hidden">${cells}</div>`,
          solutionReveal: solRows.length ? `Solução (linhas 1–9): ${solRows.join(" / ")}` : ""
        };
      }
      if (gameId === "razzle" && razzleState && razzleState.puzzle) {
        const p = razzleState.puzzle;
        const cells = [];
        for (let r = 0; r < p.size; r++) {
          for (let c = 0; c < p.size; c++) {
            const v = (razzleState.values[r] && razzleState.values[r][c]) || 0;
            cells.push(`<div class="aspect-square rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex items-center justify-center font-mono font-bold text-sm">${v || "·"}</div>`);
          }
          cells.push(`<div class="aspect-square rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center font-mono text-xs font-bold">${p.rowSums[r]}</div>`);
        }
        for (let c = 0; c < p.size; c++) {
          cells.push(`<div class="aspect-square rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center font-mono text-xs font-bold">${p.colSums[c]}</div>`);
        }
        cells.push(`<div class="aspect-square flex items-center justify-center font-mono text-xs opacity-60">Σ</div>`);
        return {
          snapshotHtml: `<div class="grid gap-1 max-w-[240px] mx-auto" style="grid-template-columns:repeat(${p.size + 1},minmax(0,1fr))">${cells.join("")}</div>`,
          solutionReveal: `Solução: ` + p.solution.map((row) => row.join(" ")).join(" | ")
        };
      }
      if (gameId === "stroop") {
        return {
          snapshotHtml: `<p class="font-mono text-body-md text-center py-2">Atenção Seletiva · ${stroopState.score || 0}/${stroopState.round || 12} acertos</p>`,
          solutionReveal: "Treino de atenção seletiva (cor da tinta vs palavra escrita)."
        };
      }
      if (gameId === "memoria") {
        return {
          snapshotHtml: `<p class="font-mono text-body-md text-center py-2">Memória Visual · Chegou ao nível ${memState.level || 1}</p>`,
          solutionReveal: "Sequência visual de até 5 níveis."
        };
      }
    } catch {
      // ignore snapshot capture errors
    }
    return { snapshotHtml: "", solutionReveal: "" };
  }

  function getActiveGameDifficulty(tab) {
    const selMap = {
      "sudoku-nativo": "sudoku-level-select",
      "conexoes": "conexoes-diff-select",
      "palavra": "palavra-diff-select",
      "cacapalavras": "ws-diff-select",
      "ordena": "ordena-diff-select",
      "cruzadinha": "cw-diff-select",
      "expresso": "expresso-diff-select",
      "contexto": "ctx-diff-select",
      "razzle": "razzle-diff-select"
    };
    const sel = selMap[tab] ? document.getElementById(selMap[tab]) : null;
    return (sel && sel.value) || "medium";
  }

  function giveUpCurrentGame() {
    const meta = NATIVE_GAME_META[activeGameSubtab];
    if (!meta || getTodayGameRecord(meta.gameId)) return;
    if (!confirm("Encerrar o desafio de hoje sem concluir? A resposta secreta será salva e revelada amanhã no calendário deste jogo.")) {
      return;
    }
    finishNativeGame({
      gameId: meta.gameId,
      gameName: meta.name,
      difficulty: getActiveGameDifficulty(activeGameSubtab),
      won: false,
      scoreLabel: "Não concluído (desistiu)",
      xp: 10
    });
  }

  function resetGameTimer(gameId) {
    gameTimers[gameId] = { elapsedSec: 0 };
    updateGameLiveBarUI();
  }

  function getGameElapsedSec(gameId) {
    return Math.max(1, (gameTimers[gameId] && gameTimers[gameId].elapsedSec) || 1);
  }

  function startGameGlobalTicker() {
    if (gameTickInterval) return;
    gameTickInterval = setInterval(() => {
      if (activeView !== "jogos") return;
      const meta = NATIVE_GAME_META[activeGameSubtab];
      if (!meta) return;
      const todayRec = getTodayGameRecord(meta.gameId);
      if (todayRec) {
        const cd = document.getElementById("game-side-countdown");
        if (cd) cd.textContent = fmtCountdownToTomorrow();
      } else if (selectedGameDate === todayKey()) {
        if (!gameTimers[meta.gameId]) gameTimers[meta.gameId] = { elapsedSec: 0 };
        gameTimers[meta.gameId].elapsedSec++;
        const timerEl = document.getElementById("game-live-timer");
        if (timerEl) timerEl.textContent = fmtGameSec(gameTimers[meta.gameId].elapsedSec);
      }
    }, 1000);
  }

  function updateGameLiveBarUI() {
    const bar = document.getElementById("game-live-bar");
    const timerEl = document.getElementById("game-live-timer");
    const recEl = document.getElementById("game-live-record");
    if (!bar) return;
    const meta = NATIVE_GAME_META[activeGameSubtab];
    if (!meta || getTodayGameRecord(meta.gameId) || selectedGameDate !== todayKey()) {
      bar.hidden = true;
      return;
    }
    if (!gameTimers[meta.gameId]) gameTimers[meta.gameId] = { elapsedSec: 0 };
    bar.hidden = false;
    if (timerEl) timerEl.textContent = fmtGameSec(gameTimers[meta.gameId].elapsedSec);
    const agg = getGameAggregateStats(meta.gameId);
    if (recEl) {
      recEl.textContent = agg.bestTimeSec
        ? `🏆 Recorde: ${fmtGameSec(agg.bestTimeSec)} · ${agg.wins} acerto(s)`
        : `Sem recorde ainda · ${agg.plays} partida(s)`;
    }
  }

  function finishNativeGame({ gameId, gameName, difficulty = "medium", won = true, scoreLabel = "Concluído", xp = 35 }) {
    if (getTodayGameRecord(gameId)) return;
    const gs = ensureGameStats();
    const today = todayKey();
    const timeSec = getGameElapsedSec(gameId);
    const diffLabel = difficulty === "easy" ? "Fácil" : difficulty === "hard" ? "Difícil" : difficulty === "medium" ? "Médio" : difficulty;
    const { snapshotHtml, solutionReveal } = captureGameSnapshotAndSolution(gameId);

    const rec = {
      id: "gm_" + uid(),
      date: today,
      time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
      gameId,
      gameName,
      difficulty: diffLabel,
      won: !!won,
      scoreLabel,
      timeSec,
      snapshotHtml,
      solutionReveal
    };

    gs.daily[today] = gs.daily[today] || {};
    gs.daily[today][gameId] = rec;
    // Keep history lightweight (full snapshot lives in gs.daily[date][gameId])
    const histEntry = {
      id: rec.id,
      date: rec.date,
      time: rec.time,
      gameId: rec.gameId,
      gameName: rec.gameName,
      difficulty: rec.difficulty,
      won: rec.won,
      scoreLabel: rec.scoreLabel,
      timeSec: rec.timeSec
    };
    gs.history.unshift(histEntry);
    gs.history = gs.history.slice(0, 200);

    // Mark in gamesCompletedByDate + count in Sessions + Time + Habits
    state.gamesCompletedByDate[today] = state.gamesCompletedByDate[today] || [];
    if (!state.gamesCompletedByDate[today].includes(gameId)) {
      state.gamesCompletedByDate[today].push(gameId);
    }
    state.sessionsCompleted = (state.sessionsCompleted || 0) + 1;
    const minsCredit = Math.max(1, Math.round(timeSec / 60));
    const earnedXp = won ? xp : Math.max(10, Math.round(xp * 0.4));
    addXP(earnedXp, minsCredit);
    completeHabitAuto("jogos", `${gameName} (${scoreLabel} · ${fmtGameSec(timeSec)})`);
    playSoftChime("done");

    scheduleSave();
    renderGamesHub();
    renderGamesRanking();
    renderHeaderAndDashboard();
    renderRoutine();
    showToast(
      won
        ? `${gameName} concluído em ${fmtGameSec(timeSec)}! +${earnedXp} XP · Seu jogo ficou salvo na tela.`
        : `${gameName} encerrado. A resposta secreta estará liberada amanhã no calendário!`
    );
    selectedGameDate = today;
    setGameSubtab(activeGameSubtab);
  }

  function bindGameSidePanelEvents() {
    if (gameSidePanelBound) return;
    gameSidePanelBound = true;
    const giveUpBtn = document.getElementById("game-giveup-btn");
    const todayBtn = document.getElementById("game-side-today-btn");
    const snapTodayBtn = document.getElementById("game-snap-back-today-btn");
    const hubBtn = document.getElementById("game-side-hub-btn");
    if (giveUpBtn) giveUpBtn.addEventListener("click", giveUpCurrentGame);
    if (todayBtn) {
      todayBtn.addEventListener("click", () => {
        selectedGameDate = todayKey();
        renderActiveNativeGameView();
      });
    }
    if (snapTodayBtn) {
      snapTodayBtn.addEventListener("click", () => {
        selectedGameDate = todayKey();
        renderActiveNativeGameView();
      });
    }
    if (hubBtn) hubBtn.addEventListener("click", () => setGameSubtab("hub"));

    document.querySelectorAll(".rank-diff-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeRankingDiff = btn.dataset.rankDiff || "all";
        renderGamesRanking();
      });
    });
    document.querySelectorAll(".side-diff-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSideDiff = btn.dataset.sideDiff || "all";
        const meta = NATIVE_GAME_META[activeGameSubtab];
        if (meta) renderGameSidePanel(meta);
      });
    });
  }

  function renderGameSidePanel(meta) {
    const calGrid = document.getElementById("game-side-calendar-grid");
    const statsTitle = document.getElementById("game-side-stats-title");
    const statusPill = document.getElementById("game-side-status-pill");
    const resNote = document.getElementById("game-side-result-note");
    const timeEl = document.getElementById("game-side-time");
    const bestEl = document.getElementById("game-side-best");
    const winsEl = document.getElementById("game-side-wins");
    const cdWrap = document.getElementById("game-side-countdown-wrap");
    const cdEl = document.getElementById("game-side-countdown");
    if (!calGrid || !meta) return;

    document.querySelectorAll(".side-diff-btn").forEach((btn) => {
      const act = (btn.dataset.sideDiff || "all") === activeSideDiff;
      btn.classList.toggle("bg-light-primary-container", act);
      btn.classList.toggle("dark:bg-dark-primary-container", act);
      btn.classList.toggle("text-light-on-primary-container", act);
      btn.classList.toggle("dark:text-dark-on-primary-container", act);
    });

    const today = todayKey();
    const gs = ensureGameStats();
    const agg = getGameAggregateStats(meta.gameId, activeSideDiff);

    // Build 28-day weekday-aligned calendar ending on this week's Saturday
    const now = new Date();
    now.setHours(12, 0, 0, 0);
    const endSat = new Date(now);
    endSat.setDate(now.getDate() + (6 - now.getDay()));
    const cells = [];
    for (let i = 27; i >= 0; i--) {
      const d = new Date(endSat);
      d.setDate(endSat.getDate() - i);
      const dk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const isFuture = dk > today;
      const isToday = dk === today;
      const isSelected = dk === selectedGameDate;
      const rec = (gs.daily[dk] && gs.daily[dk][meta.gameId]) || null;

      let bgCls = "bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant";
      if (isFuture) {
        bgCls = "bg-transparent text-light-on-surface-variant/30 dark:text-dark-on-surface-variant/30 cursor-not-allowed";
      } else if (rec && rec.won !== false) {
        bgCls = "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-semibold";
      } else if (rec && rec.won === false) {
        bgCls = "bg-amber-400/35 dark:bg-amber-500/35 text-light-on-surface dark:text-dark-on-surface font-semibold";
      }
      const ringCls = isSelected
        ? "ring-2 ring-vibrant-rose dark:ring-soft-neon-pink"
        : isToday
        ? "border border-vibrant-rose/60"
        : "border border-transparent";
      const titleTip = isFuture
        ? "Dia futuro"
        : rec
        ? `${dk.split("-").reverse().join("/")} · ${rec.won ? "Acerto" : "Não concluído"} (${fmtGameSec(rec.timeSec)})`
        : `${dk.split("-").reverse().join("/")} · Sem partida`;

      cells.push(`<button type="button" data-gcal-day="${dk}" ${isFuture ? "disabled" : ""} title="${escapeHtml(titleTip)}" class="aspect-square rounded-md text-[11px] font-mono flex flex-col items-center justify-center transition-all ${bgCls} ${ringCls} ${isFuture ? "" : "hover:opacity-90 cursor-pointer"}">
        <span>${d.getDate()}</span>
      </button>`);
    }
    calGrid.innerHTML = cells.join("");

    calGrid.querySelectorAll("[data-gcal-day]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedGameDate = btn.dataset.gcalDay;
        renderActiveNativeGameView();
      });
    });

    // Update bottom Statistics card for selected date
    const selRec = getGameRecordForDate(meta.gameId, selectedGameDate);
    const isTodaySel = selectedGameDate === today;
    const prettyDate = isTodaySel ? "Hoje" : selectedGameDate.split("-").reverse().join("/");

    if (statsTitle) statsTitle.textContent = isTodaySel ? "Estatísticas de Hoje" : `Estatísticas · ${prettyDate}`;
    if (statusPill) {
      statusPill.textContent = selRec
        ? selRec.won !== false
          ? "Concluído ✓"
          : "Não concluído"
        : isTodaySel
        ? "Em andamento"
        : "Sem registro";
    }
    if (resNote) {
      if (selRec) {
        resNote.textContent = `${selRec.difficulty ? `${selRec.difficulty} · ` : ""}${selRec.scoreLabel || ""}${selRec.time ? ` às ${selRec.time}` : ""}`;
      } else if (isTodaySel) {
        resNote.textContent = "Jogue o desafio de hoje — seu tabuleiro e tempo ficarão salvos aqui.";
      } else {
        resNote.textContent = `Nenhuma partida de ${meta.name} registrada em ${prettyDate}.`;
      }
    }
    if (timeEl) timeEl.textContent = selRec ? fmtGameSec(selRec.timeSec) : "—";
    if (bestEl) bestEl.textContent = agg.bestTimeSec ? fmtGameSec(agg.bestTimeSec) : "—";
    if (winsEl) winsEl.textContent = `${agg.wins}/${agg.plays}`;
    if (cdWrap) cdWrap.hidden = !agg.todayRec;
    if (cdEl && agg.todayRec) cdEl.textContent = fmtCountdownToTomorrow();
  }

  function renderActiveNativeGameView() {
    const meta = NATIVE_GAME_META[activeGameSubtab];
    const playLayout = document.getElementById("game-play-layout");
    const snapViewer = document.getElementById("game-snapshot-viewer");
    if (!meta || !playLayout) return;

    const today = todayKey();
    const isTodaySel = selectedGameDate === today;
    const rec = getGameRecordForDate(meta.gameId, selectedGameDate);
    const activeEl = document.getElementById(`game-subview-${activeGameSubtab}`);

    // Show live interactive board ONLY when viewing today AND today is not finished yet
    const showLiveBoard = isTodaySel && !rec;
    if (activeEl) activeEl.hidden = !showLiveBoard;

    if (snapViewer) {
      if (showLiveBoard) {
        snapViewer.hidden = true;
      } else {
        snapViewer.hidden = false;
        const badge = document.getElementById("game-snap-badge");
        const title = document.getElementById("game-snap-title");
        const metaEl = document.getElementById("game-snap-meta");
        const backBtn = document.getElementById("game-snap-back-today-btn");
        const ansBox = document.getElementById("game-snap-answer-box");
        const ansIcon = document.getElementById("game-snap-answer-icon");
        const ansHead = document.getElementById("game-snap-answer-heading");
        const ansText = document.getElementById("game-snap-answer-text");
        const boardBox = document.getElementById("game-snap-board");

        const prettyDate = isTodaySel ? "Hoje" : selectedGameDate.split("-").reverse().join("/");
        if (backBtn) backBtn.hidden = isTodaySel;

        if (!rec) {
          if (badge) badge.textContent = prettyDate;
          if (title) title.textContent = `${meta.name} · Sem partida neste dia`;
          if (metaEl) metaEl.textContent = "Escolha outro dia destacado no calendário ao lado ou volte para Hoje.";
          if (ansBox) ansBox.hidden = true;
          if (boardBox) {
            boardBox.innerHTML = `<p class="font-body text-body-md text-center text-light-on-surface-variant dark:text-dark-on-surface-variant py-6">Nenhum registro salvo para ${escapeHtml(prettyDate)}.</p>`;
          }
        } else {
          if (badge) {
            badge.textContent =
              rec.won !== false
                ? `${prettyDate} · Desafio concluído ✓`
                : `${prettyDate} · Não concluído`;
          }
          if (title) title.textContent = `${meta.name}${rec.difficulty ? ` · ${rec.difficulty}` : ""}`;
          if (metaEl) metaEl.textContent = `${rec.scoreLabel || ""} · Tempo: ${fmtGameSec(rec.timeSec)}${rec.time ? ` · às ${rec.time}` : ""}`;

          // Answer reveal rule: if didn't win, lock today & automatically reveal starting tomorrow!
          if (ansBox) {
            if (rec.won === false) {
              ansBox.hidden = false;
              const isPastDay = selectedGameDate < today;
              if (isPastDay) {
                if (ansIcon) ansIcon.textContent = "lock_open";
                if (ansHead) ansHead.textContent = "Resposta secreta revelada";
                if (ansText) ansText.textContent = rec.solutionReveal || "Sem resposta detalhada salva para esta partida.";
              } else {
                if (ansIcon) ansIcon.textContent = "lock";
                if (ansHead) ansHead.textContent = "Resposta secreta bloqueada hoje";
                if (ansText) ansText.textContent = "Volte neste dia pelo calendário a partir de amanhã às 00:00 para ver a resposta completa!";
              }
            } else if (rec.solutionReveal && !rec.snapshotHtml) {
              ansBox.hidden = false;
              if (ansIcon) ansIcon.textContent = "check_circle";
              if (ansHead) ansHead.textContent = "Resposta da partida";
              if (ansText) ansText.textContent = rec.solutionReveal;
            } else {
              ansBox.hidden = true;
            }
          }

          if (boardBox) {
            boardBox.innerHTML =
              rec.snapshotHtml ||
              `<div class="text-center py-4 flex flex-col items-center gap-1">
                <span class="font-title text-title-md">${rec.won !== false ? "✓ Vitória registrada" : "Partida encerrada"}</span>
                <p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(rec.scoreLabel || "")} · ⏱ ${fmtGameSec(rec.timeSec)}</p>
              </div>`;
          }
        }
      }
    }

    renderGameSidePanel(meta);
    updateGameLiveBarUI();
  }

  function renderGamesRanking() {
    bindGameSidePanelEvents();
    const sumEl = document.getElementById("games-ranking-summary");
    const tblEl = document.getElementById("games-ranking-table");
    const histEl = document.getElementById("games-ranking-history");
    if (!tblEl) return;

    document.querySelectorAll(".rank-diff-btn").forEach((btn) => {
      const act = (btn.dataset.rankDiff || "all") === activeRankingDiff;
      btn.classList.toggle("bg-light-primary-container", act);
      btn.classList.toggle("dark:bg-dark-primary-container", act);
      btn.classList.toggle("text-light-on-primary-container", act);
      btn.classList.toggle("dark:text-dark-on-primary-container", act);
    });

    const gs = ensureGameStats();
    const filteredHist = activeRankingDiff === "all"
      ? gs.history
      : gs.history.filter((m) => (m.difficulty || "Médio") === activeRankingDiff);
    const totalPlays = filteredHist.length;
    const totalWins = filteredHist.filter((m) => m.won !== false).length;
    if (sumEl) {
      sumEl.textContent = totalPlays
        ? `${totalPlays} partida(s) · ${totalWins} acerto(s)${activeRankingDiff !== "all" ? ` (${activeRankingDiff})` : ""}`
        : activeRankingDiff !== "all"
        ? `0 partidas (${activeRankingDiff})`
        : "0 partidas registradas";
    }

    const metaList = Object.entries(NATIVE_GAME_META).map(([subtab, m]) => ({
      subtab,
      ...m,
      stats: getGameAggregateStats(m.gameId, activeRankingDiff)
    }));

    metaList.sort((a, b) => {
      if (b.stats.wins !== a.stats.wins) return b.stats.wins - a.stats.wins;
      const btA = a.stats.bestTimeSec ?? 999999;
      const btB = b.stats.bestTimeSec ?? 999999;
      return btA - btB;
    });

    tblEl.innerHTML = metaList
      .map((g, idx) => {
        const s = g.stats;
        const medal = idx === 0 && s.wins > 0 ? "🥇" : idx === 1 && s.wins > 0 ? "🥈" : idx === 2 && s.wins > 0 ? "🥉" : "";
        return `<div class="p-3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
          <div class="flex items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1.5 font-title text-title-md">
              <span class="material-symbols-outlined text-[18px] text-vibrant-rose dark:text-soft-neon-pink">${g.icon}</span>
              <span>${escapeHtml(g.name)} ${medal}</span>
            </span>
            ${
              s.todayRec
                ? `<button type="button" data-rank-play="${g.subtab}" class="font-mono text-[10px] px-2 py-0.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary cursor-pointer hover:opacity-90">${s.todayRec.won !== false ? "✓" : "✕"} ${fmtGameSec(s.todayRec.timeSec)}</button>`
                : `<button type="button" data-rank-play="${g.subtab}" class="font-label text-[11px] text-light-primary dark:text-soft-neon-pink hover:underline cursor-pointer">Jogar hoje →</button>`
            }
          </div>
          <div class="grid grid-cols-3 gap-1 text-center pt-1 border-t border-light-outline-variant/70 dark:border-dark-outline-variant/70">
            <div>
              <span class="block font-label text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Acertos</span>
              <span class="font-mono text-[12px] font-semibold">${s.wins}/${s.plays}</span>
            </div>
            <div>
              <span class="block font-label text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Recorde</span>
              <span class="font-mono text-[12px] font-semibold text-light-primary dark:text-soft-neon-pink">${s.bestTimeSec ? fmtGameSec(s.bestTimeSec) : "—"}</span>
            </div>
            <div>
              <span class="block font-label text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Média</span>
              <span class="font-mono text-[12px]">${s.avgTimeSec ? fmtGameSec(s.avgTimeSec) : "—"}</span>
            </div>
          </div>
        </div>`;
      })
      .join("");

    tblEl.querySelectorAll("[data-rank-play]").forEach((btn) => {
      btn.addEventListener("click", () => setGameSubtab(btn.dataset.rankPlay));
    });

    if (histEl) {
      const today = todayKey();
      histEl.innerHTML = filteredHist.length
        ? filteredHist
            .slice(0, 12)
            .map((m) => {
              const dLabel = m.date === today ? "Hoje" : (m.date || "").split("-").reverse().slice(0, 2).join("/");
              return `<div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-[12px]">
                <div class="flex flex-wrap items-center gap-2 min-w-0">
                  <span class="font-semibold">${m.won ? "✓" : "✕"} ${escapeHtml(m.gameName)}</span>
                  ${m.difficulty ? `<span class="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">${escapeHtml(m.difficulty)}</span>` : ""}
                  <span class="text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(m.scoreLabel || "")}</span>
                </div>
                <div class="flex items-center gap-2 font-mono text-[11px] shrink-0">
                  <span class="text-light-primary dark:text-soft-neon-pink font-semibold">⏱ ${fmtGameSec(m.timeSec)}</span>
                  <span class="text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(dLabel)}${m.time ? ` · ${escapeHtml(m.time)}` : ""}</span>
                </div>
              </div>`;
            })
            .join("")
        : `<p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-2">Nenhuma partida registrada neste filtro ainda.</p>`;
    }
  }

  function setGameSubtab(tab) {
    activeGameSubtab = tab;
    selectedGameDate = todayKey();
    bindGameSidePanelEvents();

    const subtabsBar = document.getElementById("games-subtabs-bar");
    const hubEl = document.getElementById("game-subview-hub");
    const murdokuEl = document.getElementById("game-subview-murdoku");
    const playLayout = document.getElementById("game-play-layout");
    const nativeTabs = Object.keys(NATIVE_GAME_META);
    const meta = NATIVE_GAME_META[tab];

    if (subtabsBar) subtabsBar.hidden = tab === "hub";
    if (hubEl) hubEl.hidden = tab !== "hub";
    if (murdokuEl) murdokuEl.hidden = tab !== "murdoku";
    if (playLayout) playLayout.hidden = !meta;

    nativeTabs.forEach((t) => {
      const el = document.getElementById(`game-subview-${t}`);
      if (el) el.hidden = t !== tab;
    });

    if (meta) {
      renderActiveNativeGameView();
    }

    document.querySelectorAll(".game-subtab-btn").forEach((btn) => {
      const t = btn.dataset.gameSubtab;
      const act = t === tab;
      btn.classList.toggle("bg-light-primary-container", act);
      btn.classList.toggle("dark:bg-dark-primary-container", act);
      btn.classList.toggle("text-light-on-primary-container", act);
      btn.classList.toggle("dark:text-dark-on-primary-container", act);
      const m = NATIVE_GAME_META[t];
      if (m) {
        const baseLbl = btn.dataset.baseLabel || btn.textContent.replace(/\s*✓$/, "");
        btn.dataset.baseLabel = baseLbl;
        btn.textContent = getTodayGameRecord(m.gameId) ? `${baseLbl} ✓` : baseLbl;
      } else if (t === "murdoku") {
        const baseLbl = btn.dataset.baseLabel || btn.textContent.replace(/\s*✓$/, "");
        btn.dataset.baseLabel = baseLbl;
        const doneMurdoku = (state.gamesCompletedByDate[todayKey()] || []).includes("murdoku");
        btn.textContent = doneMurdoku ? `${baseLbl} ✓` : baseLbl;
      }
    });

    if (tab === "murdoku") {
      const ifr = document.getElementById("murdoku-iframe");
      if (ifr && !ifr.src) {
        ifr.src = "https://murdoku.com/play/?lang=pt";
      }
      syncMurdokuDoneUI();
    }
    if (tab === "hub") {
      renderGamesRanking();
    }
    startGameGlobalTicker();
    updateGameLiveBarUI();
  }

  function syncMurdokuDoneUI() {
    const done = (state.gamesCompletedByDate[todayKey()] || []).includes("murdoku");
    const btn = document.getElementById("murdoku-done-btn");
    if (btn) {
      btn.textContent = done ? "✓ Concluído hoje" : "Concluí hoje (+45 XP)";
      btn.setAttribute("aria-pressed", done ? "true" : "false");
      btn.title = done ? "Murdoku concluído hoje! Clique para desmarcar." : "Marcar Murdoku como concluído hoje (+45 XP)";
      btn.className = done
        ? "px-4 py-1.5 rounded-md bg-emerald-600 text-white font-label text-label-sm cursor-pointer transition-colors hover:bg-emerald-700 inline-flex items-center gap-1"
        : "px-4 py-1.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm cursor-pointer transition-colors hover:opacity-90";
    }
    const tabBtn = document.querySelector('.game-subtab-btn[data-game-subtab="murdoku"]');
    if (tabBtn) {
      const baseLbl = tabBtn.dataset.baseLabel || tabBtn.textContent.replace(/\s*✓$/, "");
      tabBtn.dataset.baseLabel = baseLbl;
      tabBtn.textContent = done ? `${baseLbl} ✓` : baseLbl;
    }
  }

  function toggleGameDoneToday(gameId, xp = 35) {
    const key = todayKey();
    state.gamesCompletedByDate[key] = state.gamesCompletedByDate[key] || [];
    const arr = state.gamesCompletedByDate[key];
    const idx = arr.indexOf(gameId);
    const gName = window.REBRAIN_GAMES.find((x) => x.id === gameId)?.name || gameId;
    if (idx >= 0) {
      arr.splice(idx, 1);
      showToast(`${gName} desmarcado para hoje.`);
    } else {
      arr.push(gameId);
      state.sessionsCompleted = (state.sessionsCompleted || 0) + 1;
      addXP(xp, 5, `Jogo concluído: ${gName}`);
      showToast(`${gName} concluído! +${xp} XP cognitivos ✓`);
      completeHabitAuto("jogos", `Jogo concluído: ${gName}`);
    }
    scheduleSave();
    syncMurdokuDoneUI();
    renderGamesHub();
    renderGamesRanking();
    renderHeaderAndDashboard();
    renderRoutine();
  }

  function renderGamesHub() {
    const doneToday = state.gamesCompletedByDate[todayKey()] || [];
    document.getElementById("games-daily-counter").textContent = `${doneToday.length} jogo(s) concluído(s) hoje`;
    syncMurdokuDoneUI();
    renderGamesRanking();

    // Sidebar compact pills for external games
    const sidePills = document.getElementById("sidebar-external-game-pills");
    if (sidePills) {
      sidePills.innerHTML = window.REBRAIN_GAMES.filter((g) => !g.embeddable && !g.hasNative && g.url)
        .map(
          (g) =>
            `<button type="button" data-quick-open-url="${escapeHtml(g.url)}" class="px-2 py-0.5 rounded-full text-[11px] font-label bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-vibrant-rose hover:text-light-primary cursor-pointer">${escapeHtml(
              g.name
            )}</button>`
        )
        .join("");

      sidePills.querySelectorAll("[data-quick-open-url]").forEach((btn) => {
        btn.addEventListener("click", () => {
          window.open(btn.dataset.quickOpenUrl, "_blank", "width=1120,height=820");
        });
      });
    }

    const grid = document.getElementById("games-hub-grid");
    grid.innerHTML = window.REBRAIN_GAMES.map((g) => {
      const todayRec = getTodayGameRecord(g.id);
      const isDone = doneToday.includes(g.id) || !!todayRec;
      return `
      <article class="p-gutter-md rounded-lg bg-light-surface dark:bg-dark-surface border ${
        isDone ? "border-vibrant-rose/60" : "border-light-outline-variant dark:border-dark-outline-variant"
      } flex flex-col justify-between gap-3">
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-[11px]">
              <span class="material-symbols-outlined text-[14px]">${g.icon}</span>
              ${escapeHtml(g.pillar)}
            </span>
            <span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${todayRec ? `⏱ ${fmtGameSec(todayRec.timeSec)}` : `+${g.xp} XP`}</span>
          </div>
          <h3 class="font-headline text-headline-md">${escapeHtml(g.name)}</h3>
          <p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(g.description)}</p>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
          ${
            g.embeddable
              ? `<button type="button" data-open-embed="murdoku" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-md ${
                  isDone
                    ? "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
                    : "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
                } font-label text-label-sm cursor-pointer">${isDone ? "Ver partida" : "Jogar aqui"}</button>`
              : g.hasNative
              ? `<div class="flex gap-1.5">
                   <button type="button" data-open-embed="${escapeHtml(g.nativeTab || "sudoku-nativo")}" class="px-3 py-1.5 rounded-md ${
                     todayRec
                       ? "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
                       : "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
                   } font-label text-label-sm cursor-pointer">${todayRec ? "Ver partida" : "Jogar aqui"}</button>
                   ${
                     g.url
                       ? `<button type="button" data-open-ext="${escapeHtml(g.url)}" data-ext-game-id="${g.id}" class="px-2.5 py-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-vibrant-rose cursor-pointer">Site ↗</button>`
                       : ""
                   }
                 </div>`
              : `<button type="button" data-open-ext="${escapeHtml(g.url)}" data-ext-game-id="${g.id}" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose font-label text-label-sm cursor-pointer">Abrir janela ↗</button>`
          }
          <button type="button" data-toggle-done="${g.id}" data-game-xp="${g.xp}" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md font-label text-label-sm cursor-pointer ${
            isDone
              ? "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
              : "text-light-on-surface-variant hover:text-light-primary"
          }">
            <span class="material-symbols-outlined text-[16px]">${isDone ? "check_circle" : "radio_button_unchecked"}</span>
            <span>${todayRec ? `Feito · ${fmtGameSec(todayRec.timeSec)}` : isDone ? "Feito hoje" : "Marcar feito"}</span>
          </button>
        </div>
      </article>`;
    }).join("");

    grid.querySelectorAll("[data-open-embed]").forEach((btn) => {
      btn.addEventListener("click", () => setGameSubtab(btn.dataset.openEmbed));
    });
    grid.querySelectorAll("[data-open-ext]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const gId = btn.dataset.extGameId;
        const gObj = window.REBRAIN_GAMES.find((x) => x.id === gId);
        window.open(btn.dataset.openExt, "_blank", "width=1120,height=820");
        if (gObj && !doneToday.includes(gObj.id)) {
          const banner = document.getElementById("games-return-banner");
          const txt = document.getElementById("games-return-text");
          const confirmBtn = document.getElementById("games-return-confirm-btn");
          const dismissBtn = document.getElementById("games-return-dismiss-btn");
          if (banner && txt && confirmBtn) {
            txt.innerHTML = `Você abriu <strong>${escapeHtml(gObj.name)}</strong> — quando terminar a partida, confirme aqui (+${gObj.xp} XP e marca seu hábito):`;
            banner.hidden = false;
            confirmBtn.onclick = () => {
              banner.hidden = true;
              if (!(state.gamesCompletedByDate[todayKey()] || []).includes(gObj.id)) {
                toggleGameDoneToday(gObj.id, gObj.xp);
              }
            };
            if (dismissBtn) dismissBtn.onclick = () => (banner.hidden = true);
          }
        }
      });
    });
    grid.querySelectorAll("[data-toggle-done]").forEach((btn) => {
      btn.addEventListener("click", () => toggleGameDoneToday(btn.dataset.toggleDone, Number(btn.dataset.gameXp)));
    });
  }

  // ==================== NATIVE SUDOKU (NOTAS + TECLADO 1–9 + CONCLUÍDOS EM CINZA + GERADOR) ====================
  let sudokuDiff = "easy";
  let sudokuData = null;
  let sudokuValues = [];
  let sudokuNotes = [];
  let sudokuSelectedIdx = -1;
  let sudokuActiveNum = 0;
  let sudokuNotesMode = false;

  function initSudoku() {
    const sel = document.getElementById("sudoku-level-select");
    const newBtn = document.getElementById("sudoku-new-btn");
    const resetBtn = document.getElementById("sudoku-reset-btn");
    const hintBtn = document.getElementById("sudoku-hint-btn");
    const notesBtn = document.getElementById("sudoku-notes-btn");
    const eraseBtn = document.getElementById("sudoku-erase-btn");

    if (sel) {
      sel.addEventListener("change", () => {
        sudokuDiff = sel.value || "easy";
        loadSudoku(true);
      });
    }
    if (newBtn) newBtn.addEventListener("click", () => loadSudoku(true));
    if (resetBtn) resetBtn.addEventListener("click", () => loadSudoku(false));
    if (hintBtn) hintBtn.addEventListener("click", giveSudokuHint);
    if (notesBtn) {
      notesBtn.addEventListener("click", () => {
        sudokuNotesMode = !sudokuNotesMode;
        syncSudokuNotesBtn();
      });
    }
    if (eraseBtn) {
      eraseBtn.addEventListener("click", () => applySudokuDigit(0));
    }

    document.addEventListener("keydown", (e) => {
      if (activeView !== "jogos" || activeGameSubtab !== "sudoku-nativo") return;
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (/^[1-9]$/.test(e.key)) {
        e.preventDefault();
        applySudokuDigit(Number(e.key));
      } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
        e.preventDefault();
        applySudokuDigit(0);
      } else if (e.key.toLowerCase() === "n") {
        sudokuNotesMode = !sudokuNotesMode;
        syncSudokuNotesBtn();
      } else if (sudokuSelectedIdx >= 0 && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        let r = Math.floor(sudokuSelectedIdx / 9);
        let c = sudokuSelectedIdx % 9;
        if (e.key === "ArrowUp") r = (r + 8) % 9;
        if (e.key === "ArrowDown") r = (r + 1) % 9;
        if (e.key === "ArrowLeft") c = (c + 8) % 9;
        if (e.key === "ArrowRight") c = (c + 1) % 9;
        sudokuSelectedIdx = r * 9 + c;
        if (sudokuValues[sudokuSelectedIdx]) sudokuActiveNum = sudokuValues[sudokuSelectedIdx];
        renderSudokuBoard();
      }
    });

    loadSudoku(true);
  }

  function syncSudokuNotesBtn() {
    const btn = document.getElementById("sudoku-notes-btn");
    const lbl = document.getElementById("sudoku-notes-label");
    if (lbl) lbl.textContent = sudokuNotesMode ? "Anotar (Notas: ON)" : "Anotar (Notas: OFF)";
    if (btn) {
      btn.setAttribute("aria-pressed", sudokuNotesMode ? "true" : "false");
      btn.className = `inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border font-label text-label-sm cursor-pointer transition-colors ${
        sudokuNotesMode
          ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent"
          : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container"
      }`;
    }
  }

  function loadSudoku(generateNew = true) {
    if (generateNew || !sudokuData) {
      sudokuData =
        typeof window.generateSudokuPuzzle === "function"
          ? window.generateSudokuPuzzle(sudokuDiff)
          : window.REBRAIN_SUDOKU_PUZZLES[0];
      resetGameTimer("sudoku");
    }
    sudokuValues = [...sudokuData.puzzle];
    sudokuNotes = Array.from({ length: 81 }, () => new Set());
    sudokuSelectedIdx = sudokuValues.findIndex((v) => v === 0);
    sudokuActiveNum = 0;
    const fb = document.getElementById("sudoku-feedback");
    if (fb) fb.textContent = "Preencha de 1 a 9 sem repetir na linha, coluna ou bloco 3×3.";
    syncSudokuNotesBtn();
    renderSudokuBoard();
  }

  function clearRelatedSudokuNotes(idx, num) {
    const r0 = Math.floor(idx / 9);
    const c0 = idx % 9;
    const bR = Math.floor(r0 / 3) * 3;
    const bC = Math.floor(c0 / 3) * 3;
    for (let i = 0; i < 81; i++) {
      const r = Math.floor(i / 9);
      const c = i % 9;
      if (r === r0 || c === c0 || (r >= bR && r < bR + 3 && c >= bC && c < bC + 3)) {
        sudokuNotes[i].delete(num);
      }
    }
  }

  function applySudokuDigit(num) {
    if (!sudokuData) return;
    if (num > 0) sudokuActiveNum = num;

    if (sudokuSelectedIdx < 0 || sudokuSelectedIdx >= 81) {
      renderSudokuBoard();
      return;
    }
    const fixed = sudokuData.puzzle[sudokuSelectedIdx] !== 0;
    if (fixed) {
      renderSudokuBoard();
      return;
    }

    if (num === 0) {
      sudokuValues[sudokuSelectedIdx] = 0;
      sudokuNotes[sudokuSelectedIdx].clear();
      renderSudokuBoard();
      return;
    }

    if (sudokuNotesMode) {
      if (sudokuValues[sudokuSelectedIdx] !== 0) {
        sudokuValues[sudokuSelectedIdx] = 0;
      }
      if (sudokuNotes[sudokuSelectedIdx].has(num)) {
        sudokuNotes[sudokuSelectedIdx].delete(num);
      } else {
        sudokuNotes[sudokuSelectedIdx].add(num);
      }
      renderSudokuBoard();
      return;
    }

    sudokuValues[sudokuSelectedIdx] = num;
    sudokuNotes[sudokuSelectedIdx].clear();
    if (num === sudokuData.solution[sudokuSelectedIdx]) {
      clearRelatedSudokuNotes(sudokuSelectedIdx, num);
    }
    renderSudokuBoard();

    if (sudokuValues.every((v, i) => v === sudokuData.solution[i])) {
      const fb = document.getElementById("sudoku-feedback");
      if (fb) fb.textContent = "Parabéns! Sudoku resolvido com perfeição 🎉";
      finishNativeGame({
        gameId: "sudoku",
        gameName: "Sudoku",
        difficulty: sudokuDiff,
        won: true,
        scoreLabel: "Grade 9×9 completa",
        xp: 45
      });
    }
  }

  function renderSudokuBoard() {
    if (!sudokuData) return;
    const board = document.getElementById("sudoku-board");
    const numpad = document.getElementById("sudoku-numpad");
    if (!board) return;

    const selR = sudokuSelectedIdx >= 0 ? Math.floor(sudokuSelectedIdx / 9) : -1;
    const selC = sudokuSelectedIdx >= 0 ? sudokuSelectedIdx % 9 : -1;
    const selBR = selR >= 0 ? Math.floor(selR / 3) : -1;
    const selBC = selC >= 0 ? Math.floor(selC / 3) : -1;

    board.innerHTML = sudokuValues
      .map((val, idx) => {
        const r = Math.floor(idx / 9);
        const c = idx % 9;
        const fixed = sudokuData.puzzle[idx] !== 0;
        const borderR = c === 2 || c === 5 ? "sudoku-border-right" : "";
        const borderB = r === 2 || r === 5 ? "sudoku-border-bottom" : "";
        const wrong = val !== 0 && val !== sudokuData.solution[idx];
        const isSel = idx === sudokuSelectedIdx;
        const isSameNum = sudokuActiveNum > 0 && val === sudokuActiveNum;
        const isPeer =
          !isSel &&
          sudokuSelectedIdx >= 0 &&
          (r === selR || c === selC || (Math.floor(r / 3) === selBR && Math.floor(c / 3) === selBC));

        let bgCls = fixed
          ? "bg-light-primary-container/35 dark:bg-dark-primary-container/35"
          : "bg-light-surface dark:bg-dark-surface";
        if (isPeer) bgCls = "bg-light-primary-container/50 dark:bg-dark-primary-container/45";
        if (isSameNum) bgCls = "bg-vibrant-rose/25 dark:bg-soft-neon-pink/25";
        if (wrong) bgCls = "bg-error/15";
        if (isSel) bgCls = "bg-vibrant-rose/30 dark:bg-soft-neon-pink/30 ring-2 ring-inset ring-vibrant-rose dark:ring-soft-neon-pink";

        const txtCls = wrong
          ? "text-error font-bold"
          : fixed
          ? "text-light-on-surface dark:text-dark-on-surface font-bold"
          : "text-light-primary dark:text-soft-neon-pink font-semibold";

        let innerHtml = "";
        if (val !== 0) {
          innerHtml = `<span class="font-mono text-base sm:text-lg leading-none ${txtCls}">${val}</span>`;
        } else if (sudokuNotes[idx] && sudokuNotes[idx].size > 0) {
          innerHtml = `<div class="grid grid-cols-3 grid-rows-3 w-full h-full p-0.5 leading-none">${[1, 2, 3, 4, 5, 6, 7, 8, 9]
            .map((n) => {
              const has = sudokuNotes[idx].has(n);
              const hi = has && sudokuActiveNum === n ? "text-light-primary dark:text-soft-neon-pink font-bold" : "text-light-on-surface-variant dark:text-dark-on-surface-variant";
              return `<span class="flex items-center justify-center font-mono text-[8px] sm:text-[9px] ${hi}">${has ? n : ""}</span>`;
            })
            .join("")}</div>`;
        }

        return `<button type="button" data-s-idx="${idx}" class="sudoku-cell aspect-square w-full flex items-center justify-center border border-light-outline-variant dark:border-dark-outline-variant p-0 cursor-pointer transition-colors ${borderR} ${borderB} ${bgCls}">${innerHtml}</button>`;
      })
      .join("");

    board.querySelectorAll("[data-s-idx]").forEach((cell) => {
      cell.addEventListener("click", () => {
        const idx = Number(cell.dataset.sIdx);
        sudokuSelectedIdx = idx;
        if (sudokuValues[idx]) sudokuActiveNum = sudokuValues[idx];
        renderSudokuBoard();
      });
    });

    // Number tracker pad 1–9 below the board (greys out digits completed in all 9 blocks!)
    if (numpad) {
      const counts = Array(10).fill(0);
      sudokuValues.forEach((v, i) => {
        if (v >= 1 && v <= 9 && v === sudokuData.solution[i]) {
          counts[v]++;
        }
      });

      numpad.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9]
        .map((n) => {
          const doneAll = counts[n] >= 9;
          const remaining = Math.max(0, 9 - counts[n]);
          const isActive = !doneAll && sudokuActiveNum === n;
          return `<button type="button" data-s-num="${n}" title="${
            doneAll ? `Número ${n} já completado em todos os 9 blocos` : `Usar número ${n} (faltam ${remaining})`
          }" class="flex flex-col items-center justify-center py-1.5 rounded-lg border transition-all cursor-pointer ${
            doneAll
              ? "bg-zinc-200/80 dark:bg-zinc-800/80 border-zinc-300 dark:border-zinc-700 text-zinc-400 dark:text-zinc-600 opacity-60"
              : isActive
              ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent shadow-sm scale-[1.04]"
              : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose text-light-on-surface dark:text-dark-on-surface"
          }">
            <span class="font-mono text-base font-bold leading-none">${n}</span>
            <span class="font-mono text-[9px] mt-0.5 leading-none opacity-75">${doneAll ? "✓" : remaining}</span>
          </button>`;
        })
        .join("");

      numpad.querySelectorAll("[data-s-num]").forEach((btn) => {
        btn.addEventListener("click", () => applySudokuDigit(Number(btn.dataset.sNum)));
      });
    }
  }

  function giveSudokuHint() {
    if (!sudokuData) return;
    let targetIdx =
      sudokuSelectedIdx >= 0 && sudokuValues[sudokuSelectedIdx] !== sudokuData.solution[sudokuSelectedIdx]
        ? sudokuSelectedIdx
        : sudokuValues.findIndex((v, i) => v !== sudokuData.solution[i]);
    if (targetIdx >= 0) {
      const val = sudokuData.solution[targetIdx];
      sudokuSelectedIdx = targetIdx;
      sudokuValues[targetIdx] = val;
      sudokuNotes[targetIdx].clear();
      clearRelatedSudokuNotes(targetIdx, val);
      sudokuActiveNum = val;
      renderSudokuBoard();
    }
  }

  // ==================== NATIVE STROOP ====================
  const STROOP_COLORS = [
    { name: "Rosa", hex: "#DB2777" },
    { name: "Azul", hex: "#2563EB" },
    { name: "Verde", hex: "#16A34A" },
    { name: "Âmbar", hex: "#D97706" }
  ];
  let stroopState = { active: false, round: 0, score: 0, currentColor: null };

  function initStroop() {
    const btns = document.getElementById("stroop-buttons");
    btns.innerHTML = STROOP_COLORS.map(
      (c) => `<button type="button" data-stroop-pick="${c.name}" class="py-2.5 px-3 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container font-label text-label-sm hover:border-vibrant-rose cursor-pointer">${c.name}</button>`
    ).join("");
    btns.querySelectorAll("[data-stroop-pick]").forEach((b) => {
      b.addEventListener("click", () => {
        if (!stroopState.active) return;
        if (b.dataset.stroopPick === stroopState.currentColor.name) stroopState.score++;
        stroopState.round++;
        nextStroopRound();
      });
    });
    document.getElementById("stroop-start-btn").addEventListener("click", () => {
      resetGameTimer("stroop");
      stroopState = { active: true, round: 0, score: 0, currentColor: null };
      nextStroopRound();
    });
  }

  function nextStroopRound() {
    document.getElementById("stroop-progress").textContent = `${stroopState.round} / 12`;
    document.getElementById("stroop-score").textContent = `Acertos: ${stroopState.score}`;
    const wordEl = document.getElementById("stroop-word");
    if (stroopState.round >= 12) {
      stroopState.active = false;
      wordEl.style.color = "";
      const pct = Math.round((stroopState.score / 12) * 100);
      wordEl.textContent = `${pct}% precisão`;
      finishNativeGame({
        gameId: "stroop",
        gameName: "Atenção Seletiva",
        difficulty: "12 rodadas",
        won: stroopState.score >= 8,
        scoreLabel: `${stroopState.score}/12 acertos (${pct}%)`,
        xp: 30
      });
      return;
    }
    const wordObj = STROOP_COLORS[Math.floor(Math.random() * STROOP_COLORS.length)];
    const colorObj = STROOP_COLORS[Math.floor(Math.random() * STROOP_COLORS.length)];
    stroopState.currentColor = colorObj;
    wordEl.textContent = wordObj.name.toUpperCase();
    wordEl.style.color = colorObj.hex;
  }

  // ==================== NATIVE VISUAL MEMORY ====================
  let memState = { level: 1, pattern: [], picks: [], accepting: false };

  function initMemoryGame() {
    const grid = document.getElementById("mem-grid");
    grid.innerHTML = Array.from({ length: 16 })
      .map(
        (_, i) =>
          `<button type="button" data-mem-cell="${i}" class="rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant transition-colors cursor-pointer"></button>`
      )
      .join("");
    grid.querySelectorAll("[data-mem-cell]").forEach((cell) => {
      cell.addEventListener("click", () => onMemClick(Number(cell.dataset.memCell), cell));
    });
    document.getElementById("mem-start-btn").addEventListener("click", () => {
      resetGameTimer("memoria");
      memState.level = 1;
      startMemRound();
    });
  }

  function startMemRound() {
    memState.accepting = false;
    memState.picks = [];
    const count = Math.min(9, 2 + memState.level);
    const chosen = new Set();
    while (chosen.size < count) chosen.add(Math.floor(Math.random() * 16));
    memState.pattern = [...chosen];
    document.getElementById("mem-level").textContent = `Nível ${memState.level} / 5`;
    document.getElementById("mem-status").textContent = "Observe...";
    const cells = document.querySelectorAll("[data-mem-cell]");
    cells.forEach((c, i) => {
      c.classList.remove("bg-vibrant-rose", "dark:bg-soft-neon-pink", "bg-error/50");
      if (chosen.has(i)) c.classList.add("bg-vibrant-rose", "dark:bg-soft-neon-pink");
    });
    setTimeout(() => {
      cells.forEach((c) => c.classList.remove("bg-vibrant-rose", "dark:bg-soft-neon-pink"));
      memState.accepting = true;
      document.getElementById("mem-status").textContent = "Sua vez!";
    }, 1450);
  }

  function onMemClick(idx, cell) {
    if (!memState.accepting || memState.picks.includes(idx)) return;
    if (memState.pattern.includes(idx)) {
      memState.picks.push(idx);
      cell.classList.add("bg-vibrant-rose", "dark:bg-soft-neon-pink");
      if (memState.picks.length === memState.pattern.length) {
        memState.accepting = false;
        document.getElementById("mem-status").textContent = "Perfeito!";
        if (memState.level >= 5) {
          finishNativeGame({
            gameId: "memoria",
            gameName: "Memória Visual",
            difficulty: "5 níveis",
            won: true,
            scoreLabel: "5/5 níveis concluídos",
            xp: 35
          });
          return;
        }
        memState.level++;
        setTimeout(startMemRound, 850);
      }
    } else {
      memState.accepting = false;
      cell.classList.add("bg-error/50");
      const reached = Math.max(0, memState.level - 1);
      document.getElementById("mem-status").textContent = `Você chegou ao Nível ${memState.level}.`;
      setTimeout(() => {
        finishNativeGame({
          gameId: "memoria",
          gameName: "Memória Visual",
          difficulty: "5 níveis",
          won: reached >= 3,
          scoreLabel: `${reached}/5 níveis superados`,
          xp: 30
        });
      }, 600);
    }
  }

  // ==================== NATIVE GAME: CONEXÕES (estilo Conexo, 3 dificuldades) ====================
  let conexoesState = { groups: [], cards: [], selected: [], solvedGroups: [], difficulty: "medium", mistakes: 0, maxMistakes: null, over: false };

  function initConexoes() {
    const diffSel = document.getElementById("conexoes-diff-select");
    const newBtn = document.getElementById("conexoes-new-btn");
    const clearBtn = document.getElementById("conexoes-clear-btn");
    const submitBtn = document.getElementById("conexoes-submit-btn");
    if (!document.getElementById("conexoes-grid")) return;

    const loadBoard = () => {
      if (typeof window.generateConexoesBoard !== "function") return;
      const diff = (diffSel && diffSel.value) || "medium";
      const b = window.generateConexoesBoard(diff);
      conexoesState = {
        groups: b.groups,
        cards: b.cards,
        selected: [],
        solvedGroups: [],
        difficulty: diff,
        mistakes: 0,
        maxMistakes: b.maxMistakes,
        over: false
      };
      renderConexoes();
    };

    const renderConexoes = () => {
      const solvedEl = document.getElementById("conexoes-solved-list");
      const gridEl = document.getElementById("conexoes-grid");
      const statusEl = document.getElementById("conexoes-status");
      if (!solvedEl || !gridEl) return;

      const palette = [
        "bg-emerald-500/15 border-emerald-500/40 text-emerald-900 dark:text-emerald-200",
        "bg-sky-500/15 border-sky-500/40 text-sky-900 dark:text-sky-200",
        "bg-amber-500/15 border-amber-500/40 text-amber-900 dark:text-amber-200",
        "bg-purple-500/15 border-purple-500/40 text-purple-900 dark:text-purple-200"
      ];

      solvedEl.innerHTML = conexoesState.solvedGroups
        .map((gIdx, order) => {
          const g = conexoesState.groups[gIdx];
          return `<div class="p-3 rounded-lg border ${palette[order % 4]} text-center">
            <p class="font-label text-label-sm font-semibold uppercase tracking-wide">${escapeHtml(g.theme)}</p>
            <p class="font-mono text-[12px] mt-0.5">${g.words.map((w) => escapeHtml(w)).join(" · ")}</p>
          </div>`;
        })
        .join("");

      const remaining = conexoesState.cards.filter((c) => !conexoesState.solvedGroups.includes(c.groupIdx));
      gridEl.innerHTML = remaining
        .map((c) => {
          const sel = conexoesState.selected.includes(c.word);
          return `<button type="button" data-cx-word="${escapeHtml(c.word)}" class="px-2 py-3.5 rounded-lg border font-label text-label-sm text-center transition-all cursor-pointer select-none ${
            sel
              ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent shadow-sm scale-[1.02]"
              : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose"
          }">${escapeHtml(c.word)}</button>`;
        })
        .join("");

      gridEl.querySelectorAll("[data-cx-word]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (conexoesState.over) return;
          const w = btn.dataset.cxWord;
          const idx = conexoesState.selected.indexOf(w);
          if (idx >= 0) {
            conexoesState.selected.splice(idx, 1);
          } else if (conexoesState.selected.length < 4) {
            conexoesState.selected.push(w);
          }
          renderConexoes();
        });
      });

      if (statusEl) {
        const totalG = conexoesState.groups.length;
        const mistakesTxt = conexoesState.maxMistakes ? ` · Erros: ${conexoesState.mistakes}/${conexoesState.maxMistakes}` : "";
        statusEl.textContent =
          conexoesState.solvedGroups.length === totalG
            ? `Todos os ${totalG} grupos encontrados! 🎉`
            : conexoesState.over
            ? `Fim das tentativas! Clique em Novo jogo para tentar outro.`
            : `Selecione 4 palavras (${conexoesState.selected.length}/4)${mistakesTxt}`;
      }
    };

    if (diffSel) diffSel.addEventListener("change", loadBoard);
    if (newBtn) newBtn.addEventListener("click", loadBoard);
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        conexoesState.selected = [];
        renderConexoes();
      });
    }
    if (submitBtn) {
      submitBtn.addEventListener("click", () => {
        if (conexoesState.over) return;
        if (conexoesState.selected.length !== 4) {
          showToast("Selecione exatamente 4 palavras.");
          return;
        }
        const pickedCards = conexoesState.selected.map((w) => conexoesState.cards.find((c) => c.word === w));
        const gIdx = pickedCards[0]?.groupIdx;
        const allSame = pickedCards.every((c) => c && c.groupIdx === gIdx);
        if (allSame) {
          conexoesState.solvedGroups.push(gIdx);
          conexoesState.selected = [];
          renderConexoes();
          showToast(`Grupo encontrado: ${conexoesState.groups[gIdx].theme}!`);
          if (conexoesState.solvedGroups.length === conexoesState.groups.length) {
            conexoesState.over = true;
            finishNativeGame({
              gameId: "conexo",
              gameName: "Conexões",
              difficulty: conexoesState.difficulty,
              won: true,
              scoreLabel: `${conexoesState.groups.length}/${conexoesState.groups.length} grupos`,
              xp: 35
            });
          }
        } else {
          conexoesState.mistakes++;
          const counts = {};
          pickedCards.forEach((c) => {
            if (c) counts[c.groupIdx] = (counts[c.groupIdx] || 0) + 1;
          });
          const almost = Object.values(counts).some((v) => v === 3);
          if (conexoesState.maxMistakes && conexoesState.mistakes >= conexoesState.maxMistakes) {
            conexoesState.over = true;
            conexoesState.selected = [];
            finishNativeGame({
              gameId: "conexo",
              gameName: "Conexões",
              difficulty: conexoesState.difficulty,
              won: false,
              scoreLabel: `${conexoesState.solvedGroups.length}/${conexoesState.groups.length} grupos (limite de erros)`,
              xp: 35
            });
            return;
          } else {
            showToast(almost ? "Quase lá! 3 palavras pertencem ao mesmo grupo." : "Essas 4 não formam um grupo. Tente outra combinação!");
          }
          renderConexoes();
        }
      });
    }

    loadBoard();
  }

  // ==================== NATIVE GAME: PALAVRA SECRETA (Fácil 4, Médio 5, Difícil 6 letras) ====================
  let palavraState = { answerDisplay: "", answerNorm: "", wordLen: 5, rows: [], current: ["", "", "", "", ""], cursor: 0, over: false, keyColors: {} };

  function initPalavra() {
    if (!document.getElementById("palavra-board")) return;
    const diffSel = document.getElementById("palavra-diff-select");
    const norm = (s) => String(s || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    const loadWord = () => {
      const diff = (diffSel && diffSel.value) || "medium";
      const bank = (window.REBRAIN_PALAVRA_BY_DIFF && window.REBRAIN_PALAVRA_BY_DIFF[diff]) || window.REBRAIN_PALAVRA_WORDS || ["MENTE"];
      const gsDaily = (state.gameStats && state.gameStats.daily) || {};
      const recentDaily = Object.keys(gsDaily)
        .sort()
        .reverse()
        .slice(0, 25)
        .map((dk) => gsDaily[dk] && gsDaily[dk].letroso)
        .filter(Boolean);
      const recentHist = ((state.gameStats && state.gameStats.history) || [])
        .filter((h) => h && h.gameId === "letroso")
        .slice(0, 25);
      const recentUsed = new Set(
        [...recentDaily, ...recentHist]
          .map((h) => {
            const m = String(h.solutionReveal || h.scoreLabel || "").match(/Palavra secreta:\s*([A-ZÀ-Ü]+)/i) || String(h.scoreLabel || "").match(/^([A-ZÀ-Ü]+)/i);
            return m ? norm(m[1]) : "";
          })
          .filter(Boolean)
      );
      const freshPool = bank.filter((w) => !recentUsed.has(norm(w)));
      const pool = freshPool.length ? freshPool : bank;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const ansNorm = norm(pick);
      palavraState = {
        answerDisplay: pick,
        answerNorm: ansNorm,
        wordLen: ansNorm.length,
        rows: [],
        current: Array(ansNorm.length).fill(""),
        cursor: 0,
        over: false,
        keyColors: {}
      };
      const titleEl = document.getElementById("palavra-title");
      if (titleEl) titleEl.textContent = `Palavra Secreta (${ansNorm.length} letras)`;
      const fb = document.getElementById("palavra-feedback");
      if (fb) fb.textContent = "";
      renderPalavra();
    };

    const scoreGuess = (guess, target) => {
      const len = target.length;
      const res = Array(len).fill("absent");
      const targetArr = target.split("");
      const guessArr = guess.split("");
      for (let i = 0; i < len; i++) {
        if (guessArr[i] === targetArr[i]) {
          res[i] = "correct";
          targetArr[i] = null;
          guessArr[i] = null;
        }
      }
      for (let i = 0; i < len; i++) {
        if (!guessArr[i]) continue;
        const idx = targetArr.indexOf(guessArr[i]);
        if (idx >= 0) {
          res[i] = "present";
          targetArr[idx] = null;
        }
      }
      return res;
    };

    const palavraWordCache = new Map();
    const buildLocalKnownWords = () => {
      const set = new Set();
      const addW = (w) => {
        const n = norm(w).replace(/[^A-Z]/g, "");
        if (n.length >= 3) set.add(n);
      };
      if (window.REBRAIN_PALAVRA_BY_DIFF) {
        Object.values(window.REBRAIN_PALAVRA_BY_DIFF).forEach((arr) => (arr || []).forEach(addW));
      }
      if (window.REBRAIN_EXPRESSO_BY_DIFF) {
        Object.values(window.REBRAIN_EXPRESSO_BY_DIFF).forEach((arr) => (arr || []).forEach((x) => addW(x.word)));
      }
      if (window.REBRAIN_CROSSWORDS_BY_DIFF) {
        Object.values(window.REBRAIN_CROSSWORDS_BY_DIFF).forEach((arr) =>
          (arr || []).forEach((p) => (p.words || []).forEach((w) => addW(w.answer)))
        );
      }
      if (window.REBRAIN_CONTEXTO_PUZZLES) {
        window.REBRAIN_CONTEXTO_PUZZLES.forEach((p) => {
          addW(p.secret);
          (p.close || []).forEach(addW);
          (p.medium || []).forEach(addW);
          (p.far || []).forEach(addW);
        });
      }
      return set;
    };
    const localKnownWords = buildLocalKnownWords();
    let palavraChecking = false;

    const verifyPortugueseWord = async (guessNorm) => {
      if (!guessNorm) return false;
      if (guessNorm === palavraState.answerNorm || localKnownWords.has(guessNorm)) return true;
      if (!/[AEIOU]/.test(guessNorm) || /(.)\1{3}/.test(guessNorm)) return false;
      if (palavraWordCache.has(guessNorm)) return palavraWordCache.get(guessNorm);
      try {
        const res = await fetch(`/api/check-word?word=${encodeURIComponent(guessNorm)}`);
        if (!res.ok) return true; // offline fallback
        const data = await res.json();
        const isValid = data && typeof data.valid === "boolean" ? data.valid : true;
        palavraWordCache.set(guessNorm, isValid);
        return isValid;
      } catch {
        return true; // offline fallback
      }
    };

    const shakeCurrentPalavraRow = () => {
      const board = document.getElementById("palavra-board");
      if (!board) return;
      const rowEl = board.children[palavraState.rows.length];
      if (!rowEl) return;
      rowEl.classList.remove("palavra-row-shake");
      void rowEl.offsetWidth;
      rowEl.classList.add("palavra-row-shake");
    };

    const handleKey = async (key) => {
      if (palavraState.over || palavraChecking) return;
      const fb = document.getElementById("palavra-feedback");
      const len = palavraState.wordLen || 5;
      if (!Array.isArray(palavraState.current) || palavraState.current.length !== len) {
        palavraState.current = Array(len).fill("");
      }
      let cur = Math.max(0, Math.min(len - 1, Number(palavraState.cursor) || 0));

      if (key === "LEFT") {
        palavraState.cursor = Math.max(0, cur - 1);
        renderPalavra();
        return;
      }
      if (key === "RIGHT") {
        palavraState.cursor = Math.min(len - 1, cur + 1);
        renderPalavra();
        return;
      }
      if (key === "BACKSPACE") {
        if (palavraState.current[cur]) {
          palavraState.current[cur] = "";
        } else if (cur > 0) {
          cur--;
          palavraState.current[cur] = "";
        }
        palavraState.cursor = cur;
        renderPalavra();
        return;
      }
      if (key === "ENTER") {
        if (palavraState.current.some((ch) => !ch)) {
          if (fb) fb.textContent = `Preencha todas as ${len} letras antes de enviar.`;
          shakeCurrentPalavraRow();
          const firstEmpty = palavraState.current.findIndex((ch) => !ch);
          if (firstEmpty >= 0) {
            palavraState.cursor = firstEmpty;
            renderPalavra();
          }
          return;
        }
        const guess = norm(palavraState.current.join(""));
        palavraChecking = true;
        if (fb) fb.textContent = "Verificando palavra...";
        const isRealWord = await verifyPortugueseWord(guess);
        palavraChecking = false;
        if (!isRealWord) {
          if (fb) fb.textContent = `⚠️ "${guess}" não é uma palavra válida em português. Tente outra!`;
          shakeCurrentPalavraRow();
          showToast(`"${guess}" não encontrada no dicionário.`);
          return;
        }
        const statuses = scoreGuess(guess, palavraState.answerNorm);
        palavraState.rows.push({ guess, statuses });
        const rank = { absent: 1, present: 2, correct: 3 };
        guess.split("").forEach((ch, i) => {
          const prev = palavraState.keyColors[ch];
          if (!prev || rank[statuses[i]] > rank[prev]) {
            palavraState.keyColors[ch] = statuses[i];
          }
        });
        palavraState.current = Array(len).fill("");
        palavraState.cursor = 0;

        if (guess === palavraState.answerNorm) {
          palavraState.over = true;
          const tries = palavraState.rows.length;
          if (fb) fb.textContent = `Acertou! A palavra era ${palavraState.answerDisplay} 🎉`;
          renderPalavra();
          setTimeout(() => {
            finishNativeGame({
              gameId: "letroso",
              gameName: "Palavra Secreta",
              difficulty: (diffSel && diffSel.value) || "medium",
              won: true,
              scoreLabel: `${palavraState.answerDisplay} (${tries}/6 tentativas)`,
              xp: 35
            });
          }, 700);
          return;
        } else if (palavraState.rows.length >= 6) {
          palavraState.over = true;
          if (fb) fb.textContent = `Fim das tentativas! A palavra era ${palavraState.answerDisplay}.`;
          renderPalavra();
          setTimeout(() => {
            finishNativeGame({
              gameId: "letroso",
              gameName: "Palavra Secreta",
              difficulty: (diffSel && diffSel.value) || "medium",
              won: false,
              scoreLabel: `Era ${palavraState.answerDisplay} (0/1)`,
              xp: 35
            });
          }, 1100);
          return;
        } else if (fb) {
          fb.textContent = "";
        }
        renderPalavra();
        return;
      }
      if (/^[A-Z]$/.test(key)) {
        palavraState.current[cur] = key;
        // Advance to next empty slot to the right, or next slot, or first empty slot
        let next = -1;
        for (let i = cur + 1; i < len; i++) {
          if (!palavraState.current[i]) {
            next = i;
            break;
          }
        }
        if (next === -1) {
          const anyEmpty = palavraState.current.findIndex((ch) => !ch);
          next = anyEmpty >= 0 ? anyEmpty : Math.min(len - 1, cur + 1);
        }
        palavraState.cursor = next;
        renderPalavra();
      }
    };

    const renderPalavra = () => {
      const board = document.getElementById("palavra-board");
      const kb = document.getElementById("palavra-keyboard");
      if (!board || !kb) return;
      const len = palavraState.wordLen || 5;
      const activeCursor = Math.max(0, Math.min(len - 1, Number(palavraState.cursor) || 0));

      const cellStyle = {
        correct: "bg-emerald-600 text-white border-emerald-600",
        present: "bg-amber-500 text-white border-amber-500",
        absent: "bg-zinc-500/80 text-white border-zinc-500/80"
      };

      let rowsHtml = "";
      for (let r = 0; r < 6; r++) {
        const submitted = palavraState.rows[r];
        const isCurrent = r === palavraState.rows.length && !palavraState.over;
        rowsHtml += `<div class="grid gap-1.5" style="grid-template-columns: repeat(${len}, minmax(0, 1fr));">`;
        for (let c = 0; c < len; c++) {
          let ch = "";
          let cls = "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant";
          if (submitted) {
            ch = submitted.guess[c] || "";
            cls = cellStyle[submitted.statuses[c]] || cls;
          } else if (isCurrent) {
            ch = (Array.isArray(palavraState.current) ? palavraState.current[c] : palavraState.current[c]) || "";
            const isSel = c === activeCursor;
            if (isSel) {
              cls = "bg-light-surface dark:bg-dark-surface border-vibrant-rose dark:border-soft-neon-pink ring-2 ring-vibrant-rose/45 dark:ring-soft-neon-pink/45 shadow-sm";
            } else if (ch) {
              cls = "bg-light-surface dark:bg-dark-surface border-vibrant-rose/60 dark:border-soft-neon-pink/60";
            }
          }
          if (isCurrent) {
            rowsHtml += `<button type="button" data-pcell="${c}" title="Clique para selecionar esta posição" class="aspect-square rounded-md border-2 flex items-center justify-center font-headline text-lg font-bold select-none cursor-pointer transition-all relative ${cls}">${escapeHtml(ch)}${
              c === activeCursor ? `<span class="absolute bottom-1 left-2 right-2 h-0.5 rounded-full bg-vibrant-rose dark:bg-soft-neon-pink"></span>` : ""
            }</button>`;
          } else {
            rowsHtml += `<div class="aspect-square rounded-md border-2 flex items-center justify-center font-headline text-lg font-bold select-none ${cls}">${escapeHtml(ch)}</div>`;
          }
        }
        rowsHtml += `</div>`;
      }
      board.innerHTML = rowsHtml;

      board.querySelectorAll("[data-pcell]").forEach((cellBtn) => {
        cellBtn.addEventListener("click", () => {
          if (palavraState.over) return;
          palavraState.cursor = Number(cellBtn.dataset.pcell) || 0;
          renderPalavra();
        });
      });

      const kbRows = [
        ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
        ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
        ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "BACKSPACE"]
      ];
      kb.innerHTML = kbRows
        .map(
          (row) => `<div class="flex justify-center gap-1">${row
            .map((k) => {
              const st = palavraState.keyColors[k];
              const cls = st
                ? cellStyle[st]
                : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose";
              const lbl = k === "BACKSPACE" ? "⌫" : k === "ENTER" ? "OK" : k;
              const wide = k === "ENTER" || k === "BACKSPACE" ? "px-2.5" : "w-8 sm:w-9";
              return `<button type="button" data-pk="${k}" class="${wide} h-9 rounded-md border font-label text-xs font-semibold cursor-pointer ${cls}">${lbl}</button>`;
            })
            .join("")}</div>`
        )
        .join("");

      kb.querySelectorAll("[data-pk]").forEach((btn) => {
        btn.addEventListener("click", () => handleKey(btn.dataset.pk));
      });
    };

    if (diffSel) diffSel.addEventListener("change", loadWord);
    const newBtn = document.getElementById("palavra-new-btn");
    if (newBtn) newBtn.addEventListener("click", loadWord);

    document.addEventListener("keydown", (e) => {
      if (activeView !== "jogos" || activeGameSubtab !== "palavra") return;
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleKey("LEFT");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleKey("RIGHT");
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleKey("BACKSPACE");
      } else if (e.key === "Enter") {
        e.preventDefault();
        handleKey("ENTER");
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handleKey(e.key.toUpperCase());
      }
    });

    loadWord();
  }

  // ==================== NATIVE GAME: CAÇA-PALAVRAS AUTOMÁTICO (Fácil 8x8, Médio 10x10, Difícil 12x12) ====================
  let wsState = { board: null, startCell: null, foundWords: new Set(), foundCells: new Set(), themeIdx: 0 };

  function initWordSearch() {
    if (!document.getElementById("ws-grid")) return;
    const diffSel = document.getElementById("ws-diff-select");

    const loadBoard = (nextTheme = false) => {
      if (typeof window.generateWordSearch !== "function") return;
      const diff = (diffSel && diffSel.value) || "medium";
      if (nextTheme) wsState.themeIdx = (wsState.themeIdx + 1) % (window.REBRAIN_WORDSEARCH_THEMES?.length || 1);
      else wsState.themeIdx = Math.floor(Math.random() * (window.REBRAIN_WORDSEARCH_THEMES?.length || 1));
      wsState.board = window.generateWordSearch(wsState.themeIdx, diff);
      wsState.startCell = null;
      wsState.foundWords = new Set();
      wsState.foundCells = new Set();
      renderWS();
    };

    const getLineCells = (r1, c1, r2, c2) => {
      const dr = Math.sign(r2 - r1);
      const dc = Math.sign(c2 - c1);
      const distR = Math.abs(r2 - r1);
      const distC = Math.abs(c2 - c1);
      if (distR !== 0 && distC !== 0 && distR !== distC) return null;
      const steps = Math.max(distR, distC);
      const cells = [];
      for (let k = 0; k <= steps; k++) {
        cells.push(`${r1 + dr * k},${c1 + dc * k}`);
      }
      return cells;
    };

    const renderWS = () => {
      const b = wsState.board;
      if (!b) return;
      const titleEl = document.getElementById("ws-theme-title");
      const wordsEl = document.getElementById("ws-words-list");
      const gridEl = document.getElementById("ws-grid");
      const statusEl = document.getElementById("ws-status");

      if (titleEl) titleEl.textContent = `Caça-Palavras · ${b.themeName}`;
      if (wordsEl) {
        wordsEl.innerHTML = b.placed
          .map((p) => {
            const found = wsState.foundWords.has(p.word);
            return `<span class="px-2.5 py-1 rounded-full font-mono text-xs border ${
              found
                ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent line-through opacity-85"
                : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant"
            }">${escapeHtml(p.display)}</span>`;
          })
          .join("");
      }

      if (gridEl) {
        gridEl.style.gridTemplateColumns = `repeat(${b.size}, minmax(0, 1fr))`;
        const textSize = b.size >= 12 ? "text-[11px] sm:text-xs" : "text-sm";
        let html = "";
        for (let r = 0; r < b.size; r++) {
          for (let c = 0; c < b.size; c++) {
            const key = `${r},${c}`;
            const isStart = wsState.startCell && wsState.startCell.r === r && wsState.startCell.c === c;
            const isFound = wsState.foundCells.has(key);
            html += `<button type="button" data-ws-r="${r}" data-ws-c="${c}" class="aspect-square rounded-md border font-mono ${textSize} font-bold flex items-center justify-center transition-colors cursor-pointer ${
              isStart
                ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent scale-105"
                : isFound
                ? "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border-vibrant-rose/50"
                : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose"
            }">${b.grid[r][c]}</button>`;
          }
        }
        gridEl.innerHTML = html;

        gridEl.querySelectorAll("[data-ws-r]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const r = Number(btn.dataset.wsR);
            const c = Number(btn.dataset.wsC);
            if (!wsState.startCell) {
              wsState.startCell = { r, c };
              renderWS();
              return;
            }
            const { r: r1, c: c1 } = wsState.startCell;
            if (r1 === r && c1 === c) {
              wsState.startCell = null;
              renderWS();
              return;
            }
            const line = getLineCells(r1, c1, r, c);
            wsState.startCell = null;
            if (line) {
              const letters = line.map((k) => {
                const [rr, cc] = k.split(",").map(Number);
                return b.grid[rr][cc];
              }).join("");
              const rev = letters.split("").reverse().join("");
              const match = b.placed.find((p) => !wsState.foundWords.has(p.word) && (p.word === letters || p.word === rev));
              if (match) {
                wsState.foundWords.add(match.word);
                line.forEach((k) => wsState.foundCells.add(k));
                showToast(`Palavra encontrada: ${match.display}!`);
                if (wsState.foundWords.size === b.placed.length) {
                  renderWS();
                  setTimeout(() => {
                    finishNativeGame({
                      gameId: "rachacuca",
                      gameName: "Caça-Palavras",
                      difficulty: b.difficulty || "medium",
                      won: true,
                      scoreLabel: `${b.placed.length}/${b.placed.length} palavras · ${b.themeName}`,
                      xp: 30
                    });
                  }, 500);
                  return;
                }
              }
            }
            renderWS();
          });
        });
      }

      if (statusEl) {
        statusEl.textContent =
          wsState.foundWords.size === b.placed.length
            ? "Todas as palavras encontradas! 🎉 Clique em Novo tabuleiro para jogar outro tema."
            : `${wsState.foundWords.size}/${b.placed.length} palavras encontradas${wsState.startCell ? " · Agora clique na última letra da palavra" : ""}`;
      }
    };

    if (diffSel) diffSel.addEventListener("change", () => loadBoard(false));
    const newBtn = document.getElementById("ws-new-btn");
    if (newBtn) newBtn.addEventListener("click", () => loadBoard(true));
    loadBoard(false);
  }

  // ==================== NATIVE GAME: ORDENA (estilo Ordeno — 3 dificuldades) ====================
  let ordenaState = { idx: 0, title: "", current: [], solved: false, checked: false };

  function initOrdena() {
    if (!document.getElementById("ordena-list")) return;
    const diffSel = document.getElementById("ordena-diff-select");
    const newBtn = document.getElementById("ordena-new-btn");
    const checkBtn = document.getElementById("ordena-check-btn");

    const loadChallenge = (next = false) => {
      const bank = window.REBRAIN_ORDENA_CHALLENGES || [];
      if (!bank.length) return;
      if (next) {
        ordenaState.idx = (ordenaState.idx + 1) % bank.length;
      } else {
        const gsDaily = (state.gameStats && state.gameStats.daily) || {};
        const recentTitles = new Set(
          Object.keys(gsDaily)
            .sort()
            .reverse()
            .slice(0, 6)
            .map((dk) => gsDaily[dk] && gsDaily[dk].ordeno && String(gsDaily[dk].ordeno.solutionReveal || "").split(":")[0].trim())
            .filter(Boolean)
        );
        const freshIdxs = bank.map((c, i) => (!recentTitles.has(c.title) ? i : -1)).filter((i) => i >= 0);
        const pool = freshIdxs.length ? freshIdxs : bank.map((_, i) => i);
        const daySeed = Number(todayKey().replace(/-/g, "")) || 1;
        ordenaState.idx = pool[daySeed % pool.length];
      }
      const ch = bank[ordenaState.idx];
      const diff = (diffSel && diffSel.value) || "medium";
      const count = diff === "easy" ? 4 : diff === "hard" ? 6 : 5;
      const subset = ch.items.slice(0, Math.min(count, ch.items.length));
      // Shuffle until not already sorted
      const shuffled = [...subset];
      for (let tries = 0; tries < 10; tries++) {
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        if (!shuffled.every((x, i) => i === 0 || shuffled[i - 1].value <= x.value)) break;
      }
      ordenaState = { idx: ordenaState.idx, title: ch.title, current: shuffled, solved: false, checked: false };
      renderOrdena();
    };

    const renderOrdena = () => {
      const titleEl = document.getElementById("ordena-challenge-title");
      const listEl = document.getElementById("ordena-list");
      const statusEl = document.getElementById("ordena-status");
      if (titleEl) titleEl.textContent = ordenaState.title;
      if (!listEl) return;

      const sortedValues = [...ordenaState.current].sort((a, b) => a.value - b.value);

      listEl.innerHTML = ordenaState.current
        .map((item, i) => {
          const isRightPos = ordenaState.checked && sortedValues[i] && sortedValues[i].label === item.label;
          const borderCls = ordenaState.checked
            ? isRightPos
              ? "border-emerald-500/60 bg-emerald-500/10"
              : "border-warning/60 bg-warning/10"
            : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container";
          return `<div class="p-3 rounded-lg border ${borderCls} flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="w-6 h-6 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-mono text-xs flex items-center justify-center shrink-0">${i + 1}</span>
              <span class="font-title text-title-md truncate">${escapeHtml(item.label)}</span>
              ${ordenaState.solved ? `<span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">(${escapeHtml(item.hint)})</span>` : ""}
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" data-ord-up="${i}" ${i === 0 || ordenaState.solved ? "disabled" : ""} class="p-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-30 hover:border-vibrant-rose cursor-pointer">
                <span class="material-symbols-outlined text-[16px]">arrow_upward</span>
              </button>
              <button type="button" data-ord-down="${i}" ${i === ordenaState.current.length - 1 || ordenaState.solved ? "disabled" : ""} class="p-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant disabled:opacity-30 hover:border-vibrant-rose cursor-pointer">
                <span class="material-symbols-outlined text-[16px]">arrow_downward</span>
              </button>
            </div>
          </div>`;
        })
        .join("");

      listEl.querySelectorAll("[data-ord-up]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.ordUp);
          if (i <= 0 || ordenaState.solved) return;
          [ordenaState.current[i - 1], ordenaState.current[i]] = [ordenaState.current[i], ordenaState.current[i - 1]];
          ordenaState.checked = false;
          renderOrdena();
        });
      });
      listEl.querySelectorAll("[data-ord-down]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.ordDown);
          if (i >= ordenaState.current.length - 1 || ordenaState.solved) return;
          [ordenaState.current[i + 1], ordenaState.current[i]] = [ordenaState.current[i], ordenaState.current[i + 1]];
          ordenaState.checked = false;
          renderOrdena();
        });
      });

      if (statusEl) {
        statusEl.textContent = ordenaState.solved
          ? "Sequência 100% correta! 🎉"
          : ordenaState.checked
          ? "Verde = posição certa · Laranja = ajuste a posição e verifique novamente."
          : "Organize do 1º ao último e clique em verificar.";
      }
    };

    if (diffSel) diffSel.addEventListener("change", () => loadChallenge(false));
    if (newBtn) newBtn.addEventListener("click", () => loadChallenge(true));
    if (checkBtn) {
      checkBtn.addEventListener("click", () => {
        if (ordenaState.solved) return;
        ordenaState.checked = true;
        const ok = ordenaState.current.every((x, i) => i === 0 || ordenaState.current[i - 1].value <= x.value);
        if (ok) {
          ordenaState.solved = true;
          renderOrdena();
          setTimeout(() => {
            finishNativeGame({
              gameId: "ordeno",
              gameName: "Ordena",
              difficulty: (diffSel && diffSel.value) || "medium",
              won: true,
              scoreLabel: `${ordenaState.current.length}/${ordenaState.current.length} itens ordenados`,
              xp: 30
            });
          }, 700);
          return;
        }
        renderOrdena();
      });
    }

    loadChallenge(false);
  }

  // ==================== NATIVE GAME: CRUZADINHA (estilo Palavras Cruzadas — 3 dificuldades) ====================
  let cwState = { puzzle: null, idx: 0, answers: {}, values: {} };

  function initCruzadinha() {
    if (!document.getElementById("cw-grid")) return;
    const diffSel = document.getElementById("cw-diff-select");
    const newBtn = document.getElementById("cw-new-btn");
    const hintBtn = document.getElementById("cw-hint-btn");

    const loadCW = (next = false) => {
      const diff = (diffSel && diffSel.value) || "medium";
      const list = (window.REBRAIN_CROSSWORDS_BY_DIFF && window.REBRAIN_CROSSWORDS_BY_DIFF[diff]) || [];
      if (!list.length) return;
      if (next) {
        cwState.idx = (cwState.idx + 1) % list.length;
      } else {
        const gsDaily = (state.gameStats && state.gameStats.daily) || {};
        const recentCwText = Object.keys(gsDaily)
          .sort()
          .reverse()
          .slice(0, 6)
          .map((dk) => {
            const r = gsDaily[dk] && gsDaily[dk].coquetel;
            return r ? `${r.scoreLabel || ""} ${r.solutionReveal || ""}` : "";
          })
          .join(" | ");
        const freshIdxs = list
          .map((p, i) => (!recentCwText.includes(p.title) ? i : -1))
          .filter((i) => i >= 0);
        const pool = freshIdxs.length ? freshIdxs : list.map((_, i) => i);
        const daySeed = Number(todayKey().replace(/-/g, "")) || 1;
        cwState.idx = pool[daySeed % pool.length];
      }
      const puz = list[cwState.idx];
      const answers = {};
      const nums = {};
      puz.words.forEach((w) => {
        nums[`${w.r},${w.c}`] = w.num;
        for (let i = 0; i < w.answer.length; i++) {
          const r = w.r + (w.dir === "V" ? i : 0);
          const c = w.c + (w.dir === "H" ? i : 0);
          answers[`${r},${c}`] = w.answer[i];
        }
      });
      cwState = { puzzle: puz, idx: cwState.idx, answers, nums, values: {}, solved: false, activeDir: "H", activeCell: `${puz.words[0].r},${puz.words[0].c}` };
      resetGameTimer("coquetel");
      renderCW();
    };

    const getWordsAtCell = (k) => {
      if (!cwState.puzzle || !k) return [];
      const [r, c] = k.split(",").map(Number);
      return cwState.puzzle.words.filter((w) => {
        if (w.dir === "H") return w.r === r && c >= w.c && c < w.c + w.answer.length;
        return w.c === c && r >= w.r && r < w.r + w.answer.length;
      });
    };

    const getActiveWordCells = () => {
      const words = getWordsAtCell(cwState.activeCell);
      const chosen = words.find((w) => w.dir === cwState.activeDir) || words[0];
      if (!chosen) return new Set();
      const set = new Set();
      for (let i = 0; i < chosen.answer.length; i++) {
        const r = chosen.r + (chosen.dir === "V" ? i : 0);
        const c = chosen.c + (chosen.dir === "H" ? i : 0);
        set.add(`${r},${c}`);
      }
      return set;
    };

    const focusCwCell = (k) => {
      if (!k || !cwState.answers[k]) return;
      cwState.activeCell = k;
      const words = getWordsAtCell(k);
      if (words.length === 1) cwState.activeDir = words[0].dir;
      renderCW();
      const el = document.querySelector(`[data-cw-cell="${k}"]`);
      if (el) el.focus();
    };

    const moveCwStep = (k, delta) => {
      const [r, c] = k.split(",").map(Number);
      const dr = cwState.activeDir === "V" ? delta : 0;
      const dc = cwState.activeDir === "H" ? delta : 0;
      const nextK = `${r + dr},${c + dc}`;
      if (cwState.answers[nextK]) {
        focusCwCell(nextK);
        return true;
      }
      // If reached end of a word going forward, jump to the next empty cell in the puzzle
      if (delta > 0) {
        const nextEmpty = Object.keys(cwState.answers).find((kk) => cwState.values[kk] !== cwState.answers[kk]);
        if (nextEmpty && nextEmpty !== k) {
          const wList = getWordsAtCell(nextEmpty);
          if (wList.length) cwState.activeDir = wList[0].dir;
          focusCwCell(nextEmpty);
          return true;
        }
      }
      return false;
    };

    const updateCwStatus = () => {
      const statusEl = document.getElementById("cw-status");
      if (!statusEl || !cwState.answers) return;
      const total = Object.keys(cwState.answers).length;
      const rightCnt = Object.keys(cwState.answers).filter((k) => cwState.values[k] === cwState.answers[k]).length;
      const dirTxt = cwState.activeDir === "H" ? "→ Horizontal" : "↓ Vertical";
      statusEl.textContent = cwState.solved
        ? "Cruzadinha completa! 🎉"
        : `${rightCnt}/${total} letras corretas · Digitando: ${dirTxt}`;
    };

    const renderCW = () => {
      const p = cwState.puzzle;
      if (!p) return;
      const titleEl = document.getElementById("cw-title");
      const gridEl = document.getElementById("cw-grid");
      const cluesEl = document.getElementById("cw-clues");
      if (titleEl) titleEl.textContent = `Cruzadinha · ${p.title}`;

      const activeWordSet = getActiveWordCells();

      if (gridEl) {
        gridEl.style.gridTemplateColumns = `repeat(${p.cols}, minmax(0, 1fr))`;
        let html = "";
        for (let r = 0; r < p.rows; r++) {
          for (let c = 0; c < p.cols; c++) {
            const k = `${r},${c}`;
            if (!cwState.answers[k]) {
              html += `<div class="aspect-square rounded-sm bg-light-outline-variant/25 dark:bg-dark-outline-variant/25"></div>`;
            } else {
              const val = cwState.values[k] || "";
              const wrong = val && val !== cwState.answers[k];
              const right = val && val === cwState.answers[k];
              const isAct = k === cwState.activeCell;
              const inWord = activeWordSet.has(k);
              const numBadge = cwState.nums[k]
                ? `<span class="absolute top-0.5 left-1 font-mono text-[8px] leading-none text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none">${cwState.nums[k]}</span>`
                : "";
              html += `<div class="relative aspect-square">
                ${numBadge}
                <input type="text" maxlength="1" autocomplete="off" data-cw-cell="${k}" value="${escapeHtml(val)}" class="w-full h-full text-center font-mono text-sm sm:text-base font-bold uppercase rounded-sm border p-0 focus:outline-none ${
                  isAct
                    ? "ring-2 ring-vibrant-rose dark:ring-soft-neon-pink border-vibrant-rose bg-vibrant-rose/15"
                    : wrong
                    ? "bg-error/10 border-error text-error"
                    : inWord
                    ? "bg-light-primary-container/60 dark:bg-dark-primary-container/60 border-vibrant-rose/50"
                    : right
                    ? "bg-light-primary-container/35 dark:bg-dark-primary-container/35 border-vibrant-rose/40 text-light-primary dark:text-soft-neon-pink"
                    : "bg-light-surface dark:bg-dark-surface border-light-outline-variant dark:border-dark-outline-variant"
                }">
              </div>`;
            }
          }
        }
        gridEl.innerHTML = html;

        gridEl.querySelectorAll("[data-cw-cell]").forEach((inp) => {
          inp.addEventListener("mousedown", () => {
            const k = inp.dataset.cwCell;
            const words = getWordsAtCell(k);
            if (cwState.activeCell === k && words.length > 1) {
              cwState.activeDir = cwState.activeDir === "H" ? "V" : "H";
            } else if (words.length === 1) {
              cwState.activeDir = words[0].dir;
            }
            cwState.activeCell = k;
            setTimeout(() => {
              renderCW();
              const cur = document.querySelector(`[data-cw-cell="${k}"]`);
              if (cur) cur.focus();
            }, 0);
          });

          inp.addEventListener("keydown", (e) => {
            const k = inp.dataset.cwCell;
            const [r, c] = k.split(",").map(Number);
            if (e.key === "Backspace") {
              e.preventDefault();
              if (cwState.values[k]) {
                cwState.values[k] = "";
                renderCW();
                const cur = document.querySelector(`[data-cw-cell="${k}"]`);
                if (cur) cur.focus();
              } else {
                const moved = moveCwStep(k, -1);
                if (moved && cwState.activeCell) {
                  cwState.values[cwState.activeCell] = "";
                  renderCW();
                  const cur = document.querySelector(`[data-cw-cell="${cwState.activeCell}"]`);
                  if (cur) cur.focus();
                }
              }
              return;
            }
            if (e.key === "ArrowRight") {
              e.preventDefault();
              cwState.activeDir = "H";
              if (cwState.answers[`${r},${c + 1}`]) focusCwCell(`${r},${c + 1}`);
              return;
            }
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              cwState.activeDir = "H";
              if (cwState.answers[`${r},${c - 1}`]) focusCwCell(`${r},${c - 1}`);
              return;
            }
            if (e.key === "ArrowDown") {
              e.preventDefault();
              cwState.activeDir = "V";
              if (cwState.answers[`${r + 1},${c}`]) focusCwCell(`${r + 1},${c}`);
              return;
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              cwState.activeDir = "V";
              if (cwState.answers[`${r - 1},${c}`]) focusCwCell(`${r - 1},${c}`);
              return;
            }
            // Directly handle letter keys so typing over an already filled square also advances smoothly!
            if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
              const clean = e.key
                .toUpperCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^A-Z]/g, "");
              if (clean) {
                e.preventDefault();
                cwState.values[k] = clean;
                const keys = Object.keys(cwState.answers);
                const allRight = keys.every((kk) => cwState.values[kk] === cwState.answers[kk]);
                if (allRight && !cwState.solved) {
                  cwState.solved = true;
                  renderCW();
                  setTimeout(() => {
                    finishNativeGame({
                      gameId: "coquetel",
                      gameName: "Cruzadinha",
                      difficulty: (diffSel && diffSel.value) || "medium",
                      won: true,
                      scoreLabel: `${p.words.length}/${p.words.length} palavras · ${p.title}`,
                      xp: 40
                    });
                  }, 500);
                  return;
                }
                if (!moveCwStep(k, 1)) {
                  renderCW();
                  const cur = document.querySelector(`[data-cw-cell="${k}"]`);
                  if (cur) cur.focus();
                }
              }
            }
          });

          // Mobile virtual keyboard fallback (uses input event)
          inp.addEventListener("input", () => {
            const k = inp.dataset.cwCell;
            const clean = inp.value
              .toUpperCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .replace(/[^A-Z]/g, "")
              .slice(-1);
            cwState.values[k] = clean;
            const keys = Object.keys(cwState.answers);
            const allRight = keys.every((kk) => cwState.values[kk] === cwState.answers[kk]);
            if (allRight && !cwState.solved) {
              cwState.solved = true;
              renderCW();
              setTimeout(() => {
                finishNativeGame({
                  gameId: "coquetel",
                  gameName: "Cruzadinha",
                  difficulty: (diffSel && diffSel.value) || "medium",
                  won: true,
                  scoreLabel: `${p.words.length}/${p.words.length} palavras · ${p.title}`,
                  xp: 40
                });
              }, 500);
              return;
            }
            if (clean) {
              if (!moveCwStep(k, 1)) {
                renderCW();
                const cur = document.querySelector(`[data-cw-cell="${k}"]`);
                if (cur) cur.focus();
              }
            } else {
              updateCwStatus();
            }
          });
        });
      }

      if (cluesEl) {
        const horiz = p.words.filter((w) => w.dir === "H");
        const vert = p.words.filter((w) => w.dir === "V");
        const renderClueBtn = (w) =>
          `<li><button type="button" data-cw-clue="${w.num}:${w.dir}" class="text-left w-full px-2 py-1 rounded-md hover:bg-light-primary-container/50 dark:hover:bg-dark-primary-container/50 transition-colors cursor-pointer"><strong>${w.num}.</strong> ${escapeHtml(w.clue)} <span class="font-mono text-[11px] opacity-60">(${w.answer.length})</span></button></li>`;
        cluesEl.innerHTML = `
          <div>
            <h3 class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink uppercase mb-1">Horizontais (clique para digitar)</h3>
            <ul class="flex flex-col gap-0.5 text-[13px]">${horiz.map(renderClueBtn).join("")}</ul>
          </div>
          <div>
            <h3 class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink uppercase mb-1">Verticais (clique para digitar)</h3>
            <ul class="flex flex-col gap-0.5 text-[13px]">${vert.map(renderClueBtn).join("")}</ul>
          </div>
        `;
        cluesEl.querySelectorAll("[data-cw-clue]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const [numStr, dir] = btn.dataset.cwClue.split(":");
            const w = p.words.find((x) => String(x.num) === numStr && x.dir === dir);
            if (!w) return;
            cwState.activeDir = w.dir;
            let targetK = `${w.r},${w.c}`;
            for (let i = 0; i < w.answer.length; i++) {
              const kk = `${w.r + (w.dir === "V" ? i : 0)},${w.c + (w.dir === "H" ? i : 0)}`;
              if (!cwState.values[kk]) {
                targetK = kk;
                break;
              }
            }
            focusCwCell(targetK);
          });
        });
      }

      updateCwStatus();
    };

    // Global typing shortcut: if user starts typing letters on Cruzadinha without clicking a box first, auto-type into active/first empty cell!
    document.addEventListener("keydown", (e) => {
      if (activeView !== "jogos" || activeGameSubtab !== "cruzadinha" || cwState.solved) return;
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const clean = e.key
          .toUpperCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^A-Z]/g, "");
        if (clean) {
          e.preventDefault();
          const target = cwState.activeCell && cwState.answers[cwState.activeCell]
            ? cwState.activeCell
            : Object.keys(cwState.answers)[0];
          if (target) {
            cwState.values[target] = clean;
            const keys = Object.keys(cwState.answers);
            if (keys.every((kk) => cwState.values[kk] === cwState.answers[kk])) {
              cwState.solved = true;
              renderCW();
              finishNativeGame({
                gameId: "coquetel",
                gameName: "Cruzadinha",
                difficulty: (diffSel && diffSel.value) || "medium",
                won: true,
                scoreLabel: `${cwState.puzzle.words.length}/${cwState.puzzle.words.length} palavras · ${cwState.puzzle.title}`,
                xp: 40
              });
              return;
            }
            if (!moveCwStep(target, 1)) focusCwCell(target);
          }
        }
      }
    });

    if (diffSel) diffSel.addEventListener("change", () => loadCW(false));
    if (newBtn) newBtn.addEventListener("click", () => loadCW(true));
    if (hintBtn) {
      hintBtn.addEventListener("click", () => {
        const missing = Object.keys(cwState.answers).find((k) => cwState.values[k] !== cwState.answers[k]);
        if (missing) {
          cwState.values[missing] = cwState.answers[missing];
          renderCW();
        }
      });
    }
    loadCW(false);
  }

  // ==================== NATIVE GAME: EXPRESSO VERBAL (3 palavras por desafio diário) ====================
  let expressoState = { queue: [], roundIdx: 0, target: null, tiles: [], picked: [], score: 0, over: false };

  function initExpresso() {
    if (!document.getElementById("expresso-letters")) return;
    const diffSel = document.getElementById("expresso-diff-select");
    const clearBtn = document.getElementById("expresso-clear-btn");

    const loadCurrentWord = () => {
      const pick = expressoState.queue[expressoState.roundIdx];
      if (!pick) return;
      const letters = pick.word.split("");
      for (let tries = 0; tries < 6; tries++) {
        for (let i = letters.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [letters[i], letters[j]] = [letters[j], letters[i]];
        }
        if (letters.join("") !== pick.word) break;
      }
      expressoState.target = pick;
      expressoState.tiles = letters.map((ch, idx) => ({ id: idx, ch, used: false }));
      expressoState.picked = [];
      renderExpresso();
    };

    const startMatch = () => {
      const diff = (diffSel && diffSel.value) || "medium";
      const fullBank = [...((window.REBRAIN_EXPRESSO_BY_DIFF && window.REBRAIN_EXPRESSO_BY_DIFF[diff]) || [])];
      const gsDaily = (state.gameStats && state.gameStats.daily) || {};
      const recentDailyExp = Object.keys(gsDaily)
        .sort()
        .reverse()
        .slice(0, 10)
        .map((dk) => gsDaily[dk] && gsDaily[dk].expresso)
        .filter(Boolean);
      const recentText = [
        ...recentDailyExp,
        ...((state.gameStats && state.gameStats.history) || []).filter((h) => h && h.gameId === "expresso").slice(0, 10)
      ]
        .map((h) => `${h.solutionReveal || ""} ${h.snapshotHtml || ""}`.toUpperCase())
        .join(" ");
      const shuffle = (arr) => {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
      };
      const fresh = shuffle(fullBank.filter((item) => !recentText.includes(String(item.word || "").toUpperCase())));
      const older = shuffle(fullBank.filter((item) => recentText.includes(String(item.word || "").toUpperCase())));
      const combined = [...fresh, ...older];
      expressoState = { queue: combined.slice(0, 3), roundIdx: 0, target: null, tiles: [], picked: [], score: 0, over: false };
      resetGameTimer("expresso");
      loadCurrentWord();
    };

    const renderExpresso = () => {
      const hintEl = document.getElementById("expresso-hint");
      const ansEl = document.getElementById("expresso-answer");
      const letEl = document.getElementById("expresso-letters");
      const scoreEl = document.getElementById("expresso-score");
      const roundBadge = document.getElementById("expresso-round-badge");
      if (!expressoState.target || !ansEl || !letEl) return;

      if (hintEl) hintEl.textContent = `Dica: ${expressoState.target.hint}`;
      if (scoreEl) scoreEl.textContent = `${expressoState.score} / 3 acertos`;
      if (roundBadge) roundBadge.textContent = `${Math.min(3, expressoState.roundIdx + 1)} / 3`;

      const len = expressoState.target.word.length;
      ansEl.innerHTML = Array.from({ length: len }, (_, i) => {
        const t = expressoState.picked[i];
        return `<button type="button" data-exp-undo="${i}" class="w-10 h-10 rounded-md border-2 font-headline text-lg font-bold flex items-center justify-center ${
          t
            ? "bg-light-primary-container dark:bg-dark-primary-container border-vibrant-rose text-light-on-primary-container dark:text-dark-on-primary-container cursor-pointer"
            : "bg-light-surface-container dark:bg-dark-surface-container border-dashed border-light-outline-variant dark:border-dark-outline-variant"
        }">${t ? t.ch : ""}</button>`;
      }).join("");

      letEl.innerHTML = expressoState.tiles
        .map(
          (t) => `<button type="button" data-exp-tile="${t.id}" ${t.used ? "disabled" : ""} class="w-11 h-11 rounded-lg border font-headline text-lg font-bold transition-all cursor-pointer ${
            t.used
              ? "opacity-25 bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant"
              : "bg-light-surface dark:bg-dark-surface border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose shadow-sm"
          }">${t.ch}</button>`
        )
        .join("");

      ansEl.querySelectorAll("[data-exp-undo]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (expressoState.over) return;
          const i = Number(btn.dataset.expUndo);
          const item = expressoState.picked[i];
          if (!item) return;
          item.used = false;
          expressoState.picked.splice(i, 1);
          renderExpresso();
        });
      });

      letEl.querySelectorAll("[data-exp-tile]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (expressoState.over) return;
          const id = Number(btn.dataset.expTile);
          const tile = expressoState.tiles.find((x) => x.id === id);
          if (!tile || tile.used) return;
          tile.used = true;
          expressoState.picked.push(tile);
          const built = expressoState.picked.map((x) => x.ch).join("");
          if (built.length === expressoState.target.word.length) {
            if (built === expressoState.target.word) {
              expressoState.score++;
              const solvedWord = expressoState.target.display || expressoState.target.word;
              if (expressoState.score >= 3 || expressoState.roundIdx >= expressoState.queue.length - 1) {
                expressoState.over = true;
                renderExpresso();
                setTimeout(() => {
                  finishNativeGame({
                    gameId: "expresso",
                    gameName: "Expresso Verbal",
                    difficulty: (diffSel && diffSel.value) || "medium",
                    won: true,
                    scoreLabel: `${expressoState.score}/3 palavras`,
                    xp: 30
                  });
                }, 550);
                return;
              } else {
                showToast(`Acertou ${solvedWord}! (${expressoState.score}/3)`);
                expressoState.roundIdx++;
                setTimeout(loadCurrentWord, 600);
              }
            } else {
              showToast("Ainda não é essa palavra — tente outra ordem!");
            }
          }
          renderExpresso();
        });
      });
    };

    if (diffSel) diffSel.addEventListener("change", startMatch);
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        if (expressoState.over) return;
        expressoState.tiles.forEach((t) => (t.used = false));
        expressoState.picked = [];
        renderExpresso();
      });
    }

    const lockBackBtn = document.getElementById("game-lock-back-btn");
    if (lockBackBtn) {
      lockBackBtn.addEventListener("click", () => setGameSubtab("hub"));
    }

    // Physical keyboard support for Expresso Verbal (no need to click each letter!)
    document.addEventListener("keydown", (e) => {
      if (activeView !== "jogos" || activeGameSubtab !== "expresso" || expressoState.over) return;
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Backspace") {
        e.preventDefault();
        const last = expressoState.picked.pop();
        if (last) {
          last.used = false;
          renderExpresso();
        }
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const ch = e.key.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z]/g, "");
        if (!ch) return;
        const tile = expressoState.tiles.find((t) => !t.used && t.ch === ch);
        if (tile) {
          e.preventDefault();
          const tileBtn = document.querySelector(`[data-exp-tile="${tile.id}"]`);
          if (tileBtn) tileBtn.click();
        }
      }
    });

    startMatch();
  }

  // ==================== NATIVE GAME: CONTEXTO SEMÂNTICO (3 dificuldades) ====================
  let ctxState = { puzzle: null, guesses: [], hintsLeft: 2, solved: false };

  function initContexto() {
    if (!document.getElementById("ctx-form")) return;
    const diffSel = document.getElementById("ctx-diff-select");
    const form = document.getElementById("ctx-form");
    const inp = document.getElementById("ctx-input");
    const hintBtn = document.getElementById("ctx-hint-btn");

    const norm = (s) =>
      String(s || "")
        .toUpperCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^A-Z]/g, "");

    const scoreWord = (wordNorm, puz) => {
      const secNorm = norm(puz.secret);
      if (wordNorm === secNorm) return 1;
      const closeIdx = puz.close.findIndex((w) => norm(w) === wordNorm);
      if (closeIdx >= 0) return 2 + closeIdx * 4; // 2..78 (muito quente)
      const medIdx = puz.medium.findIndex((w) => norm(w) === wordNorm);
      if (medIdx >= 0) return 95 + medIdx * 12; // 95..323 (quente)
      const farIdx = puz.far.findIndex((w) => norm(w) === wordNorm);
      if (farIdx >= 0) return 420 + farIdx * 35; // 420..910 (morno)

      // Smart stem/prefix proximity check against secret & close words
      if (wordNorm.length >= 4 && (secNorm.startsWith(wordNorm.slice(0, 4)) || wordNorm.startsWith(secNorm.slice(0, 4)))) {
        return 14;
      }
      for (let i = 0; i < puz.close.length; i++) {
        const cw = norm(puz.close[i]);
        if (wordNorm.length >= 4 && cw.length >= 4 && wordNorm.slice(0, 4) === cw.slice(0, 4)) {
          return 25 + i * 5;
        }
      }
      // Deterministic calm fallback rank (1200..4800) based on shared letters & hash
      let hash = 0;
      for (let i = 0; i < wordNorm.length; i++) hash = (hash * 31 + wordNorm.charCodeAt(i)) % 3600;
      return 1200 + hash;
    };

    const loadContexto = () => {
      const bank = window.REBRAIN_CONTEXTO_PUZZLES || [];
      if (!bank.length) return;
      const diff = (diffSel && diffSel.value) || "medium";
      // Pick puzzle seeded by today + diff so it's consistent today
      const dStr = todayKey().replace(/-/g, "");
      const seed = (Number(dStr) + (diff === "easy" ? 0 : diff === "hard" ? 2 : 1)) % bank.length;
      const puz = bank[seed];
      const hintsLeft = diff === "easy" ? 3 : diff === "hard" ? 1 : 2;
      const guesses = [];
      if (diff === "easy" && puz.close && puz.close.length) {
        const starter = puz.close[Math.min(5, puz.close.length - 1)];
        guesses.push({ word: starter, rank: scoreWord(norm(starter), puz), isHint: true });
      }
      ctxState = { puzzle: puz, guesses, hintsLeft, solved: false, diff };
      resetGameTimer("contexto");
      renderContexto();
    };

    const renderContexto = () => {
      const statusEl = document.getElementById("ctx-status");
      const listEl = document.getElementById("ctx-guesses-list");
      if (!ctxState.puzzle || !listEl) return;

      if (hintBtn) {
        hintBtn.textContent = `Dica (${ctxState.hintsLeft})`;
        hintBtn.disabled = ctxState.hintsLeft <= 0 || ctxState.solved;
      }
      if (statusEl) {
        statusEl.textContent = ctxState.solved
          ? `Acertou "${ctxState.puzzle.secret}" em ${ctxState.guesses.length} palpite(s)! 🎉`
          : `Tentativas: ${ctxState.guesses.length} · Quanto menor o número (#), mais perto do significado!`;
      }

      const sorted = [...ctxState.guesses].sort((a, b) => a.rank - b.rank);
      listEl.innerHTML = sorted.length
        ? sorted
            .map((g) => {
              const barPct = g.rank === 1 ? 100 : g.rank <= 80 ? 85 : g.rank <= 350 ? 60 : g.rank <= 1000 ? 35 : 14;
              const badgeCls =
                g.rank === 1
                  ? "bg-emerald-600 text-white"
                  : g.rank <= 80
                  ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                  : g.rank <= 350
                  ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                  : "bg-sky-500/15 text-sky-700 dark:text-sky-300";
              const tempLbl = g.rank === 1 ? "🎯 Exato!" : g.rank <= 80 ? "🔥 Muito quente" : g.rank <= 350 ? "🟠 Quente" : g.rank <= 1000 ? "🟡 Morno" : "🔵 Frio";
              return `<div class="relative overflow-hidden px-3 py-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container flex items-center justify-between gap-2">
                <div class="absolute inset-y-0 left-0 opacity-15 ${g.rank <= 80 ? "bg-emerald-500" : g.rank <= 350 ? "bg-amber-500" : "bg-sky-500"}" style="width:${barPct}%"></div>
                <div class="relative flex items-center gap-2 min-w-0">
                  <span class="font-title text-title-md">${escapeHtml(g.word)}</span>
                  ${g.isHint ? `<span class="font-mono text-[10px] opacity-65">(dica)</span>` : ""}
                </div>
                <div class="relative flex items-center gap-2 shrink-0">
                  <span class="font-label text-[11px] opacity-80">${tempLbl}</span>
                  <span class="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-full ${badgeCls}">#${g.rank}</span>
                </div>
              </div>`;
            })
            .join("")
        : `<p class="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-center py-4">Comece digitando qualquer palavra (ex.: casa, natureza, arte, tempo, água...) e aperte Enter.</p>`;
    };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (ctxState.solved || !ctxState.puzzle || !inp) return;
      const raw = inp.value.trim();
      const wNorm = norm(raw);
      inp.value = "";
      if (wNorm.length < 2) return;
      if (ctxState.guesses.some((g) => norm(g.word) === wNorm)) {
        showToast("Você já tentou essa palavra!");
        return;
      }
      const rank = scoreWord(wNorm, ctxState.puzzle);
      ctxState.guesses.push({ word: raw.toUpperCase(), rank, isHint: false });
      if (rank === 1) {
        ctxState.solved = true;
        renderContexto();
        setTimeout(() => {
          finishNativeGame({
            gameId: "contexto",
            gameName: "Contexto",
            difficulty: ctxState.diff || "medium",
            won: true,
            scoreLabel: `${ctxState.puzzle.secret} (${ctxState.guesses.length} palpites)`,
            xp: 35
          });
        }, 650);
        return;
      }
      renderContexto();
    });

    if (hintBtn) {
      hintBtn.addEventListener("click", () => {
        if (ctxState.solved || ctxState.hintsLeft <= 0 || !ctxState.puzzle) return;
        const used = new Set(ctxState.guesses.map((g) => norm(g.word)));
        const nextHint = ctxState.puzzle.close.find((w) => !used.has(norm(w)));
        if (nextHint) {
          ctxState.hintsLeft--;
          ctxState.guesses.push({ word: nextHint, rank: scoreWord(norm(nextHint), ctxState.puzzle), isHint: true });
          renderContexto();
        }
      });
    }

    if (diffSel) diffSel.addEventListener("change", loadContexto);
    loadContexto();
  }

  // ==================== NATIVE GAME: RAZZLE SOMA MÁGICA (Fácil 3x3, Médio 4x4, Difícil 5x5) ====================
  let razzleState = { puzzle: null, values: [], solved: false };

  function initRazzle() {
    if (!document.getElementById("razzle-grid")) return;
    const diffSel = document.getElementById("razzle-diff-select");
    const hintBtn = document.getElementById("razzle-hint-btn");

    const loadRazzle = () => {
      if (typeof window.generateRazzleSumPuzzle !== "function") return;
      const diff = (diffSel && diffSel.value) || "medium";
      const puz = window.generateRazzleSumPuzzle(diff);
      const values = puz.solution.map((row, r) => row.map((v, c) => (puz.fixed[r][c] ? v : 0)));
      razzleState = { puzzle: puz, values, solved: false };
      resetGameTimer("razzle");
      renderRazzle();
    };

    const checkSolvedRazzle = () => {
      const p = razzleState.puzzle;
      if (!p) return false;
      for (let r = 0; r < p.size; r++) {
        let sum = 0;
        for (let c = 0; c < p.size; c++) {
          const v = razzleState.values[r][c];
          if (!v) return false;
          sum += v;
        }
        if (sum !== p.rowSums[r]) return false;
      }
      for (let c = 0; c < p.size; c++) {
        let sum = 0;
        for (let r = 0; r < p.size; r++) sum += razzleState.values[r][c];
        if (sum !== p.colSums[c]) return false;
      }
      return true;
    };

    const focusNextEmptyRazzle = (curR, curC) => {
      const p = razzleState.puzzle;
      if (!p) return;
      const total = p.size * p.size;
      const start = curR * p.size + curC + 1;
      for (let step = 0; step < total; step++) {
        const idx = (start + step) % total;
        const r = Math.floor(idx / p.size);
        const c = idx % p.size;
        if (!p.fixed[r][c] && !razzleState.values[r][c]) {
          const el = document.querySelector(`[data-rz-r="${r}"][data-rz-c="${c}"]`);
          if (el) el.focus();
          return;
        }
      }
    };

    const renderRazzle = () => {
      const p = razzleState.puzzle;
      const gridEl = document.getElementById("razzle-grid");
      const subEl = document.getElementById("razzle-subtitle");
      const statusEl = document.getElementById("razzle-status");
      if (!p || !gridEl) return;

      if (subEl) subEl.textContent = `Use números de 1 a ${p.maxVal} para bater a soma de cada linha e coluna.`;
      gridEl.style.gridTemplateColumns = `repeat(${p.size + 1}, minmax(0, 1fr))`;

      let html = "";
      let rowsOk = 0;
      let colsOk = 0;

      for (let r = 0; r < p.size; r++) {
        const curRowSum = razzleState.values[r].reduce((a, b) => a + (b || 0), 0);
        const rowFull = razzleState.values[r].every((v) => v > 0);
        const rowMatch = rowFull && curRowSum === p.rowSums[r];
        if (rowMatch) rowsOk++;

        for (let c = 0; c < p.size; c++) {
          const fixed = p.fixed[r][c];
          const val = razzleState.values[r][c];
          if (fixed) {
            html += `<div class="aspect-square rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-primary-container/50 dark:bg-dark-primary-container/50 flex items-center justify-center font-mono text-base font-bold">${val}</div>`;
          } else {
            html += `<input type="text" inputmode="numeric" maxlength="1" data-rz-r="${r}" data-rz-c="${c}" value="${val || ""}" class="aspect-square w-full text-center rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-mono text-base font-bold text-light-primary dark:text-soft-neon-pink p-0 focus:ring-2 focus:ring-vibrant-rose">`;
          }
        }
        // Row target sum badge
        html += `<div class="aspect-square rounded-md flex flex-col items-center justify-center font-mono text-xs font-bold border ${
          rowMatch
            ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-300"
            : curRowSum > p.rowSums[r]
            ? "bg-error/10 border-error/40 text-error"
            : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant"
        }"><span>${p.rowSums[r]}</span><span class="text-[9px] opacity-70">${rowMatch ? "✓" : `(${curRowSum})`}</span></div>`;
      }

      // Bottom column target sums row
      for (let c = 0; c < p.size; c++) {
        let curColSum = 0;
        let colFull = true;
        for (let r = 0; r < p.size; r++) {
          const v = razzleState.values[r][c];
          if (!v) colFull = false;
          curColSum += v || 0;
        }
        const colMatch = colFull && curColSum === p.colSums[c];
        if (colMatch) colsOk++;
        html += `<div class="aspect-square rounded-md flex flex-col items-center justify-center font-mono text-xs font-bold border ${
          colMatch
            ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-700 dark:text-emerald-300"
            : curColSum > p.colSums[c]
            ? "bg-error/10 border-error/40 text-error"
            : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant"
        }"><span>${p.colSums[c]}</span><span class="text-[9px] opacity-70">${colMatch ? "✓" : `(${curColSum})`}</span></div>`;
      }
      html += `<div class="aspect-square flex items-center justify-center font-mono text-xs opacity-50">Σ</div>`;

      gridEl.innerHTML = html;

      gridEl.querySelectorAll("[data-rz-r]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const r = Number(inp.dataset.rzR);
          const c = Number(inp.dataset.rzC);
          const digit = inp.value.replace(/[^1-9]/g, "").slice(-1);
          const num = digit ? Math.min(p.maxVal, Number(digit)) : 0;
          razzleState.values[r][c] = num;
          renderRazzle();
          if (checkSolvedRazzle() && !razzleState.solved) {
            razzleState.solved = true;
            setTimeout(() => {
              finishNativeGame({
                gameId: "razzle",
                gameName: "Razzle Soma",
                difficulty: p.difficulty,
                won: true,
                scoreLabel: `Grade ${p.size}×${p.size} resolvida`,
                xp: 35
              });
            }, 450);
            return;
          }
          if (num > 0) focusNextEmptyRazzle(r, c);
        });
      });

      if (statusEl) {
        statusEl.textContent = razzleState.solved
          ? "Todas as somas perfeitas! 🎉"
          : `${rowsOk}/${p.size} linhas · ${colsOk}/${p.size} colunas completas`;
      }
    };

    if (diffSel) diffSel.addEventListener("change", loadRazzle);
    if (hintBtn) {
      hintBtn.addEventListener("click", () => {
        const p = razzleState.puzzle;
        if (!p || razzleState.solved) return;
        for (let r = 0; r < p.size; r++) {
          for (let c = 0; c < p.size; c++) {
            if (!p.fixed[r][c] && razzleState.values[r][c] !== p.solution[r][c]) {
              razzleState.values[r][c] = p.solution[r][c];
              renderRazzle();
              if (checkSolvedRazzle()) {
                razzleState.solved = true;
                finishNativeGame({
                  gameId: "razzle",
                  gameName: "Razzle Soma",
                  difficulty: p.difficulty,
                  won: true,
                  scoreLabel: `Grade ${p.size}×${p.size} resolvida`,
                  xp: 35
                });
              }
              return;
            }
          }
        }
      });
    }

    loadRazzle();
  }

  // ==================== SETTINGS & GOOGLE DRIVE ====================
  function updateWhisperBadge() {
    const badge = document.getElementById("whisper-status-badge");
    const isCloud = runtimeMode === "vercel";

    // Adapt Configurações cards cleanly between Cloud (Vercel + Supabase + Gemini) and Local PC mode
    const voiceTitle = document.getElementById("cfg-voice-title");
    const voiceDesc = document.getElementById("cfg-voice-desc");
    const whisperFields = document.getElementById("cfg-whisper-local-fields");
    const llmDesc = document.getElementById("cfg-llm-desc");
    const llmLocalFields = document.getElementById("cfg-llm-local-fields");
    const llmCloudBadge = document.getElementById("cfg-llm-cloud-badge");
    const storageTitle = document.getElementById("cfg-storage-title");
    const storageBadge = document.getElementById("cfg-storage-badge");
    const storageDesc = document.getElementById("cfg-storage-desc");
    const cloudRow = document.getElementById("cfg-supabase-cloud-row");
    const driveRow = document.getElementById("cfg-drive-local-row");
    const saveLocalBtn = document.getElementById("save-settings-btn");
    const supaAcc = document.getElementById("cfg-supabase-account");

    if (isCloud) {
      if (badge) badge.textContent = geminiCloudReady ? "Gemini Áudio ativo ✓" : "Configure GEMINI_API_KEY";
      if (voiceTitle) voiceTitle.textContent = "Transcrição de Voz & Avaliação Oral";
      if (voiceDesc) {
        voiceDesc.innerHTML =
          "Na versão Web, suas gravações de voz são transcritas e avaliadas (pronúncia, entonação, vocabulário e acurácia) diretamente pelo <strong>Google Gemini</strong> configurado na Vercel.";
      }
      if (whisperFields) whisperFields.hidden = true;

      if (llmCloudBadge) {
        llmCloudBadge.hidden = false;
        llmCloudBadge.textContent = geminiCloudReady ? "Gemini ativo ✓" : "Modo Local";
      }
      if (llmDesc) {
        llmDesc.innerHTML = geminiCloudReady
          ? "Usando <strong>Google Gemini</strong> na nuvem (protegido pelas variáveis de ambiente da Vercel) para estruturar seus cadernos e avaliar sua prática oral."
          : "Adicione <code>GEMINI_API_KEY</code> na Vercel para ativar o Google Gemini; enquanto isso, o Organizador Local segue disponível.";
      }
      if (llmLocalFields) llmLocalFields.hidden = true;

      if (storageTitle) storageTitle.textContent = "Armazenamento na Nuvem (Supabase)";
      if (storageBadge) {
        storageBadge.hidden = false;
        storageBadge.textContent = supabaseClient ? "Supabase conectado ✓" : "Modo navegador";
      }
      if (storageDesc) {
        storageDesc.innerHTML =
          "Seus cadernos, hábitos, leituras, capas, imagens e gravações de voz são salvos automaticamente na sua conta privada do <strong>Supabase</strong> (Postgres + Storage, sincronizados entre PC e celular).";
      }
      if (cloudRow) cloudRow.hidden = !supabaseClient;
      if (supaAcc && currentUser) {
        supaAcc.textContent = `Conta sincronizada: ${currentUser.email} · Banco Postgres + Storage privado.`;
      }
      if (driveRow) driveRow.hidden = true;
      if (saveLocalBtn) saveLocalBtn.hidden = true;
      return;
    }

    if (badge) {
      if (!serverOnline) badge.textContent = "Servidor offline";
      else if (whisperAvailable) badge.textContent = "faster-whisper ativo ✓";
      else badge.textContent = "Instale faster-whisper";
    }
  }

  function toggleProviderFields(provider) {
    document.getElementById("cfg-gemini-fields").hidden = provider !== "gemini";
    document.getElementById("cfg-openai-fields").hidden = provider !== "openai";
    document.getElementById("cfg-ollama-fields").hidden = provider !== "ollama";
  }

  function populateSettingsForm(s) {
    document.getElementById("cfg-whisper-model").value = s.whisperModel || "small";
    document.getElementById("cfg-whisper-lang").value = s.whisperLanguage || "pt";
    document.getElementById("cfg-llm-provider").value = s.llmProvider || "local";
    document.getElementById("cfg-gemini-model").value = s.geminiModel || "gemini-3.5-flash-lite";
    document.getElementById("cfg-openai-model").value = s.openaiModel || "gpt-4o-mini";
    document.getElementById("cfg-ollama-url").value = s.ollamaUrl || "http://localhost:11434";
    document.getElementById("cfg-ollama-model").value = s.ollamaModel || "llama3.2";
    document.getElementById("cfg-drive-folder").value = s.driveSyncFolder || "";
    document.getElementById("gemini-key-hint").textContent = s.hasGeminiKey ? "(salva)" : "";
    document.getElementById("openai-key-hint").textContent = s.hasOpenaiKey ? "(salva)" : "";
    toggleProviderFields(s.llmProvider || "local");
  }

  // ==================== BIND EVENTS ====================
  function bindEvents() {
    // Supabase Auth controls (Vercel / Web mode)
    const setAuthMsg = (msg) => {
      const el = document.getElementById("auth-message");
      if (!el) return;
      el.textContent = msg || "";
      el.hidden = !msg;
    };

    const googleBtn = document.getElementById("auth-google-btn");
    if (googleBtn) {
      googleBtn.addEventListener("click", async () => {
        if (!supabaseClient) return;
        setAuthMsg("Redirecionando para o Google...");
        const { error } = await supabaseClient.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: window.location.origin }
        });
        if (error) setAuthMsg(error.message);
      });
    }

    const emailForm = document.getElementById("auth-email-form");
    if (emailForm) {
      emailForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!supabaseClient) return;
        const email = document.getElementById("auth-email-input").value.trim();
        const password = document.getElementById("auth-password-input").value;
        setAuthMsg("Entrando...");
        const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) setAuthMsg("E-mail ou senha incorretos (" + error.message + ")");
        else setAuthMsg("");
      });
    }

    const signupBtn = document.getElementById("auth-signup-btn");
    if (signupBtn) {
      signupBtn.addEventListener("click", async () => {
        if (!supabaseClient) return;
        const email = document.getElementById("auth-email-input").value.trim();
        const password = document.getElementById("auth-password-input").value;
        if (!email || password.length < 6) {
          setAuthMsg("Informe um e-mail válido e uma senha com pelo menos 6 caracteres.");
          return;
        }
        setAuthMsg("Criando sua conta...");
        const { data, error } = await supabaseClient.auth.signUp({ email, password });
        if (error) {
          setAuthMsg(error.message);
        } else if (data && data.session) {
          setAuthMsg("");
          showToast("Conta criada e conectada!");
        } else {
          setAuthMsg("Conta criada! Verifique seu e-mail para confirmar o acesso.");
        }
      });
    }

    const logoutBtn = document.getElementById("auth-logout-btn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", async () => {
        if (!supabaseClient) return;
        await supabaseClient.auth.signOut();
        showAuthScreen("Você saiu da sua conta.");
      });
    }

    // Theme toggle
    document.getElementById("theme-toggle").addEventListener("click", () => {
      const isDark = document.documentElement.classList.toggle("dark");
      state.darkMode = isDark;
      document.getElementById("theme-icon").textContent = isDark ? "light_mode" : "dark_mode";
      document.getElementById("theme-toggle").setAttribute("aria-pressed", String(isDark));
      persistThemeBootPrefs(true);
      scheduleSave();
      flushSaveNow();
    });

    // Color theme popover toggle
    const colorBtn = document.getElementById("color-theme-toggle");
    const colorPop = document.getElementById("color-theme-popover");
    if (colorBtn && colorPop) {
      colorBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        colorPop.hidden = !colorPop.hidden;
        colorBtn.setAttribute("aria-expanded", String(!colorPop.hidden));
      });
      document.addEventListener("click", (e) => {
        if (!colorPop.hidden && !colorPop.contains(e.target) && !colorBtn.contains(e.target)) {
          colorPop.hidden = true;
          colorBtn.setAttribute("aria-expanded", "false");
        }
      });
    }

    // Mobile sidebar
    document.getElementById("open-sidebar-btn").addEventListener("click", () => setMobileSidebar(true));
    document.getElementById("close-sidebar-btn").addEventListener("click", () => setMobileSidebar(false));
    document.getElementById("sidebar-backdrop").addEventListener("click", () => setMobileSidebar(false));

    // Add custom habit form
    const addHabitForm = document.getElementById("add-habit-form");
    if (addHabitForm) {
      addHabitForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const inp = document.getElementById("new-habit-input");
        const name = inp.value.trim();
        if (!name) return;
        state.habits.items.push({
          id: uid(),
          name,
          icon: "check_circle",
          autoKey: null,
          nav: null,
          custom: true
        });
        inp.value = "";
        scheduleSave();
        renderHabits();
        showToast("Novo hábito adicionado!");
      });
    }

    // Navigation clicks
    document.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        navigateTo(btn.dataset.nav, {
          gameTab: btn.dataset.gameTab,
          langTab: btn.dataset.langTab
        });
      });
    });

    // Routine add form
    document.getElementById("add-routine-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = document.getElementById("new-routine-input");
      const text = inp.value.trim();
      if (!text) return;
      state.routine.push({ id: uid(), text, badge: "Rotina", done: false });
      inp.value = "";
      scheduleSave();
      renderRoutine();
    });

    // ==================== FULLSCREEN FOCUS OVERLAY (FLIP CLOCK + BACKGROUNDS + AMBIENT SOUNDS) ====================
    const DEFAULT_FOCUS_YT_ID = "2igRYwRW69k";
    const focusOverlay = document.getElementById("stopwatch-focus-overlay");
    const focusDateEl = document.getElementById("focus-date-label");
    const focusModeEl = document.getElementById("focus-mode-badge");
    const focusNowEl = document.getElementById("focus-clock-now");
    const focusBrainStage = document.getElementById("focus-brain-stage");
    const focusYtWrap = document.getElementById("focus-yt-bg-wrap");
    const focusYtScrim = document.getElementById("focus-yt-scrim");
    const focusControlsBar = document.getElementById("focus-controls-bar");
    const focusQuickBg = document.getElementById("focus-quick-bg");
    const focusQuickSound = document.getElementById("focus-quick-sound");
    const focusQuickVol = document.getElementById("focus-quick-volume");
    const focusQuickYtToggle = document.getElementById("focus-quick-yt-toggle");
    const focusQuickYtForm = document.getElementById("focus-quick-yt-form");
    const focusQuickYtInput = document.getElementById("focus-quick-yt-input");

    const flipUnits = {
      h: { box: document.getElementById("flip-unit-h"), digits: document.getElementById("flip-digits-h"), prev: "" },
      m: { box: document.getElementById("flip-unit-m"), digits: document.getElementById("flip-digits-m"), prev: "" },
      s: { box: document.getElementById("flip-unit-s"), digits: document.getElementById("flip-digits-s"), prev: "" }
    };
    let focusOverlayKind = null; // "study" | "reading" | null
    let focusWakeLock = null;
    let currentFocusYtSrc = "";

    const getFocusPrefs = () => {
      if (!state.focusPrefs || typeof state.focusPrefs !== "object") {
        state.focusPrefs = createDefaultState().focusPrefs;
      }
      return state.focusPrefs;
    };

    const extractYouTubeId = (raw) => {
      const s = (raw || "").trim();
      if (!s) return DEFAULT_FOCUS_YT_ID;
      if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
      try {
        const u = new URL(s);
        if (u.hostname.includes("youtu.be")) {
          const id = u.pathname.replace("/", "").slice(0, 11);
          if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
        }
        const v = u.searchParams.get("v");
        if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
        const m = u.pathname.match(/\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
        if (m) return m[1];
      } catch {
        // fallback regex
        const m = s.match(/([a-zA-Z0-9_-]{11})/);
        if (m) return m[1];
      }
      return DEFAULT_FOCUS_YT_ID;
    };

    // Web Audio API Ambient Sound Engine (zero external audio dependencies)
    let ambientCtx = null;
    let ambientMasterGain = null;
    let ambientStopCallbacks = [];

    const stopAmbientSound = () => {
      ambientStopCallbacks.forEach((fn) => {
        try { fn(); } catch {}
      });
      ambientStopCallbacks = [];
      if (ambientMasterGain && ambientCtx) {
        try {
          ambientMasterGain.gain.setTargetAtTime(0.0001, ambientCtx.currentTime, 0.08);
        } catch {}
      }
    };

    const setAmbientVolume = (volPct) => {
      if (ambientMasterGain && ambientCtx) {
        const gainVal = Math.max(0.001, Math.min(0.8, (Number(volPct) / 100) * 0.55));
        ambientMasterGain.gain.setTargetAtTime(gainVal, ambientCtx.currentTime, 0.08);
      }
    };

    const startAmbientSound = (mode, volPct) => {
      stopAmbientSound();
      if (!mode || mode === "none" || mode === "youtube") return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!ambientCtx) ambientCtx = new AudioCtx();
        if (ambientCtx.state === "suspended") ambientCtx.resume();

        const master = ambientCtx.createGain();
        const targetGain = Math.max(0.001, Math.min(0.8, (Number(volPct || 45) / 100) * 0.55));
        master.gain.setValueAtTime(0.001, ambientCtx.currentTime);
        master.gain.exponentialRampToValueAtTime(targetGain, ambientCtx.currentTime + 0.45);
        master.connect(ambientCtx.destination);
        ambientMasterGain = master;

        const sr = ambientCtx.sampleRate;
        const makeNoiseBuffer = (kind = "pink", seconds = 4) => {
          const len = sr * seconds;
          const b = ambientCtx.createBuffer(1, len, sr);
          const d = b.getChannelData(0);
          if (kind === "white") {
            for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
          } else if (kind === "brown") {
            let last = 0;
            for (let i = 0; i < len; i++) {
              const w = Math.random() * 2 - 1;
              last = (last + 0.02 * w) / 1.02;
              d[i] = Math.max(-1, Math.min(1, last * 3.4));
            }
          } else {
            let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
            for (let i = 0; i < len; i++) {
              const w = Math.random() * 2 - 1;
              b0 = 0.99886 * b0 + w * 0.0555179;
              b1 = 0.99332 * b1 + w * 0.0750759;
              b2 = 0.96900 * b2 + w * 0.1538520;
              b3 = 0.86650 * b3 + w * 0.3104856;
              b4 = 0.55000 * b4 + w * 0.5329522;
              b5 = -0.7616 * b5 - w * 0.0168980;
              d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.08;
              b6 = w * 0.115926;
            }
          }
          return b;
        };

        const spawnLoop = (buf) => {
          const s = ambientCtx.createBufferSource();
          s.buffer = buf;
          s.loop = true;
          s.start();
          ambientStopCallbacks.push(() => { try { s.stop(); } catch {} });
          return s;
        };

        if (mode === "rain" || mode === "thunder") {
          const src = spawnLoop(makeNoiseBuffer("pink", 4));
          const bp = ambientCtx.createBiquadFilter();
          bp.type = "bandpass";
          bp.frequency.value = 1750;
          bp.Q.value = 0.55;
          const rainGain = ambientCtx.createGain();
          rainGain.gain.value = 0.85;
          src.connect(bp);
          bp.connect(rainGain);
          rainGain.connect(master);

          // Delicate window raindrops
          const dropTimer = setInterval(() => {
            if (!ambientCtx || Math.random() > 0.55) return;
            const now = ambientCtx.currentTime;
            const osc = ambientCtx.createOscillator();
            const g = ambientCtx.createGain();
            const startF = 1600 + Math.random() * 1800;
            osc.type = "sine";
            osc.frequency.setValueAtTime(startF, now);
            osc.frequency.exponentialRampToValueAtTime(startF * 0.55, now + 0.045);
            g.gain.setValueAtTime(0.06 * Math.random(), now);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
            osc.connect(g);
            g.connect(master);
            osc.start(now);
            osc.stop(now + 0.055);
          }, 190);
          ambientStopCallbacks.push(() => clearInterval(dropTimer));

          if (mode === "thunder") {
            const thunderBuf = makeNoiseBuffer("brown", 4);
            const triggerThunder = () => {
              if (!ambientCtx) return;
              const now = ambientCtx.currentTime;
              const tSrc = ambientCtx.createBufferSource();
              tSrc.buffer = thunderBuf;
              const lp = ambientCtx.createBiquadFilter();
              lp.type = "lowpass";
              lp.frequency.setValueAtTime(120, now);
              lp.frequency.exponentialRampToValueAtTime(48, now + 3.6);
              const g = ambientCtx.createGain();
              g.gain.setValueAtTime(0.001, now);
              g.gain.linearRampToValueAtTime(1.15, now + 0.55);
              g.gain.exponentialRampToValueAtTime(0.001, now + 3.8);
              tSrc.connect(lp);
              lp.connect(g);
              g.connect(master);
              tSrc.start(now);
              tSrc.stop(now + 3.9);
            };
            const firstT = setTimeout(triggerThunder, 1200);
            const thTimer = setInterval(() => {
              if (Math.random() < 0.72) triggerThunder();
            }, 9500);
            ambientStopCallbacks.push(() => { clearTimeout(firstT); clearInterval(thTimer); });
          }
        } else if (mode === "waves") {
          // True ocean surf: synchronized frequency sweep + volume swell every ~7.5s
          const src = spawnLoop(makeNoiseBuffer("pink", 5));
          const lp = ambientCtx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.value = 620;
          lp.Q.value = 0.7;

          const waveGain = ambientCtx.createGain();
          waveGain.gain.value = 0.45;

          const lfo = ambientCtx.createOscillator();
          lfo.type = "sine";
          lfo.frequency.value = 0.13; // ~7.7s wave period

          const freqDepth = ambientCtx.createGain();
          freqDepth.gain.value = 520; // sweeps 100Hz <-> 1140Hz (foam crest!)
          const ampDepth = ambientCtx.createGain();
          ampDepth.gain.value = 0.4;

          lfo.connect(freqDepth);
          freqDepth.connect(lp.frequency);
          lfo.connect(ampDepth);
          ampDepth.connect(waveGain.gain);

          src.connect(lp);
          lp.connect(waveGain);
          waveGain.connect(master);
          lfo.start();
          ambientStopCallbacks.push(() => { try { lfo.stop(); } catch {} });
        } else if (mode === "fire") {
          // Distinct crackling fireplace: very low warm glow + sharp wood pop bursts
          const baseSrc = spawnLoop(makeNoiseBuffer("brown", 4));
          const lowLp = ambientCtx.createBiquadFilter();
          lowLp.type = "lowpass";
          lowLp.frequency.value = 110;
          const baseGain = ambientCtx.createGain();
          baseGain.gain.value = 0.32;
          baseSrc.connect(lowLp);
          lowLp.connect(baseGain);
          baseGain.connect(master);

          const popBuf = makeNoiseBuffer("white", 1);
          const crackleTimer = setInterval(() => {
            if (!ambientCtx) return;
            const count = Math.random() < 0.35 ? 2 : 1;
            for (let c = 0; c < count; c++) {
              if (Math.random() > 0.68) continue;
              const startAt = ambientCtx.currentTime + c * (0.03 + Math.random() * 0.06);
              const pop = ambientCtx.createBufferSource();
              pop.buffer = popBuf;
              const hp = ambientCtx.createBiquadFilter();
              hp.type = "bandpass";
              hp.frequency.value = 2200 + Math.random() * 3400;
              hp.Q.value = 2.4;
              const g = ambientCtx.createGain();
              const amp = 0.25 + Math.random() * 0.55;
              g.gain.setValueAtTime(amp, startAt);
              g.gain.exponentialRampToValueAtTime(0.001, startAt + 0.018 + Math.random() * 0.025);
              pop.connect(hp);
              hp.connect(g);
              g.connect(master);
              pop.start(startAt, Math.random() * 0.8, 0.05);
            }
          }, 160);
          ambientStopCallbacks.push(() => clearInterval(crackleTimer));
        } else if (mode === "forest") {
          // Forest breeze through leaves + occasional soft distant birdsong
          const windSrc = spawnLoop(makeNoiseBuffer("pink", 5));
          const bp = ambientCtx.createBiquadFilter();
          bp.type = "bandpass";
          bp.frequency.value = 480;
          bp.Q.value = 3.8;
          const lfo = ambientCtx.createOscillator();
          lfo.frequency.value = 0.09;
          const lfoG = ambientCtx.createGain();
          lfoG.gain.value = 230;
          lfo.connect(lfoG);
          lfoG.connect(bp.frequency);
          windSrc.connect(bp);
          bp.connect(master);
          lfo.start();
          ambientStopCallbacks.push(() => { try { lfo.stop(); } catch {} });

          const birdTimer = setInterval(() => {
            if (!ambientCtx || Math.random() > 0.42) return;
            const now = ambientCtx.currentTime;
            const notes = [2400, 2900, 2650];
            notes.forEach((f, idx) => {
              const osc = ambientCtx.createOscillator();
              const g = ambientCtx.createGain();
              const t = now + idx * 0.13;
              osc.type = "sine";
              osc.frequency.setValueAtTime(f + Math.random() * 180, t);
              osc.frequency.exponentialRampToValueAtTime(f * 1.12, t + 0.09);
              g.gain.setValueAtTime(0.001, t);
              g.gain.linearRampToValueAtTime(0.05, t + 0.025);
              g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
              osc.connect(g);
              g.connect(master);
              osc.start(t);
              osc.stop(t + 0.12);
            });
          }, 4200);
          ambientStopCallbacks.push(() => clearInterval(birdTimer));
        } else if (mode === "bowls") {
          // Pure serene Tibetan singing bowls (no static noise!)
          const freqs = [174, 261.63, 392.0, 523.25];
          const amps = [0.22, 0.16, 0.09, 0.05];
          freqs.forEach((f, i) => {
            const osc = ambientCtx.createOscillator();
            const g = ambientCtx.createGain();
            osc.type = "sine";
            osc.frequency.value = f;
            g.gain.value = amps[i];

            const shimmer = ambientCtx.createOscillator();
            const shimG = ambientCtx.createGain();
            shimmer.frequency.value = 0.12 + i * 0.04;
            shimG.gain.value = amps[i] * 0.35;
            shimmer.connect(shimG);
            shimG.connect(g.gain);

            osc.connect(g);
            g.connect(master);
            osc.start();
            shimmer.start();
            ambientStopCallbacks.push(() => {
              try { osc.stop(); shimmer.stop(); } catch {}
            });
          });
        } else if (mode === "lofi-pad") {
          // Warm dreamy ambient chord progression (Fmaj7 -> Cmaj7 -> Am7 -> G6)
          const chords = [
            [174.61, 220.0, 261.63, 329.63],
            [130.81, 196.0, 246.94, 329.63],
            [220.0, 261.63, 329.63, 392.0],
            [196.0, 246.94, 293.66, 329.63]
          ];
          let chordIdx = 0;
          const padFilter = ambientCtx.createBiquadFilter();
          padFilter.type = "lowpass";
          padFilter.frequency.value = 680;
          padFilter.connect(master);

          const playChord = () => {
            if (!ambientCtx) return;
            const now = ambientCtx.currentTime;
            const notes = chords[chordIdx % chords.length];
            chordIdx++;
            notes.forEach((f) => {
              const osc = ambientCtx.createOscillator();
              const g = ambientCtx.createGain();
              osc.type = "triangle";
              osc.frequency.value = f;
              g.gain.setValueAtTime(0.001, now);
              g.gain.linearRampToValueAtTime(0.11, now + 1.4);
              g.gain.setValueAtTime(0.11, now + 4.4);
              g.gain.exponentialRampToValueAtTime(0.001, now + 6.0);
              osc.connect(g);
              g.connect(padFilter);
              osc.start(now);
              osc.stop(now + 6.1);
            });
          };
          playChord();
          const padTimer = setInterval(playChord, 5400);
          ambientStopCallbacks.push(() => clearInterval(padTimer));
        } else if (mode === "alpha") {
          // True stereo binaural Alpha waves (200Hz L + 210Hz R = 10Hz Alpha focus beat)
          const merger = ambientCtx.createChannelMerger(2);
          const oscL = ambientCtx.createOscillator();
          const oscR = ambientCtx.createOscillator();
          const gL = ambientCtx.createGain();
          const gR = ambientCtx.createGain();
          oscL.type = "sine";
          oscR.type = "sine";
          oscL.frequency.value = 200;
          oscR.frequency.value = 210;
          gL.gain.value = 0.2;
          gR.gain.value = 0.2;
          oscL.connect(gL);
          oscR.connect(gR);
          gL.connect(merger, 0, 0);
          gR.connect(merger, 0, 1);
          merger.connect(master);
          oscL.start();
          oscR.start();
          ambientStopCallbacks.push(() => {
            try { oscL.stop(); oscR.stop(); } catch {}
          });
        } else {
          // Deep velvety Brown Noise (ADHD focus blocker)
          const src = spawnLoop(makeNoiseBuffer("brown", 4));
          const lp = ambientCtx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.value = 260;
          src.connect(lp);
          lp.connect(master);
        }
      } catch {
        // Web Audio unavailable
      }
    };

    const syncFocusControlsUI = () => {
      const fp = getFocusPrefs();
      renderFocusBgOptions();
      if (focusQuickSound) focusQuickSound.value = fp.soundMode || "none";
      if (focusQuickVol) focusQuickVol.value = String(fp.volume ?? 45);
      const fSnd = document.getElementById("cfg-focus-sound");
      const fVol = document.getElementById("cfg-focus-volume");
      const fVolLbl = document.getElementById("cfg-focus-vol-label");
      if (fSnd) fSnd.value = fp.soundMode || "none";
      if (fVol) fVol.value = String(fp.volume ?? 45);
      if (fVolLbl) fVolLbl.textContent = `${fp.volume ?? 45}%`;
    };

    const addFocusVideo = (nameRaw, urlRaw, selectNow = true) => {
      const url = (urlRaw || "").trim();
      if (!url) return null;
      const ytId = extractFocusYouTubeId(url);
      if (!ytId) return null;
      const fp = getFocusPrefs();
      if (!Array.isArray(fp.videos)) fp.videos = [];
      const cleanName = (nameRaw || "").trim() || `Vídeo ${fp.videos.length + 1}`;
      const newVid = {
        id: "yt_" + uid(),
        name: cleanName,
        url: `https://www.youtube.com/watch?v=${ytId}`
      };
      fp.videos.push(newVid);
      if (selectNow) fp.bgMode = `video:${newVid.id}`;
      scheduleSave();
      syncFocusControlsUI();
      if (focusOverlay && !focusOverlay.hidden) {
        applyFocusEnvironment(true);
      }
      return newVid;
    };

    const setFocusYouTubeVolume = (volPercent) => {
      const iframe = document.getElementById("focus-yt-iframe");
      if (!iframe || !iframe.contentWindow) return;
      const fp = getFocusPrefs();
      const v = Math.min(100, Math.max(0, Math.round(Number(volPercent) || 0)));
      const sendCmd = (func, args = []) => {
        try {
          iframe.contentWindow.postMessage(JSON.stringify({ event: "command", func, args }), "*");
        } catch {
          // ignore
        }
      };
      if (fp.soundMode !== "youtube" || v <= 0) {
        sendCmd("mute");
      } else {
        sendCmd("unMute");
        sendCmd("setVolume", [v]);
      }
    };

    const applyFocusEnvironment = (isOpen) => {
      const fp = getFocusPrefs();
      if (!isOpen) {
        stopAmbientSound();
        if (focusYtWrap) {
          focusYtWrap.innerHTML = "";
          focusYtWrap.hidden = true;
        }
        if (focusYtScrim) focusYtScrim.hidden = true;
        currentFocusYtSrc = "";
        return;
      }

      const mode = fp.bgMode || "brain";
      const isVideoBg = mode.startsWith("video:");
      if (focusOverlay) focusOverlay.classList.toggle("has-video-bg", isVideoBg);
      if (focusBrainStage) focusBrainStage.hidden = mode !== "brain";

      if (isVideoBg && focusYtWrap && focusYtScrim) {
        const vidId = mode.slice(6);
        const vidObj = (fp.videos || []).find((v) => v.id === vidId) || (fp.videos || [])[0];
        const ytId = extractFocusYouTubeId(vidObj ? vidObj.url : DEFAULT_FOCUS_YT_ID);
        const muteParam = fp.soundMode === "youtube" && (fp.volume ?? 45) > 0 ? 0 : 1;
        const originParam = window.location && window.location.origin && window.location.origin !== "null"
          ? `&origin=${encodeURIComponent(window.location.origin)}`
          : "";
        const src = `https://www.youtube.com/embed/${ytId}?autoplay=1&mute=${muteParam}&loop=1&playlist=${ytId}&controls=0&modestbranding=1&rel=0&playsinline=1&iv_load_policy=3&enablejsapi=1${originParam}`;
        focusYtWrap.hidden = false;
        focusYtScrim.hidden = false;
        if (currentFocusYtSrc !== src) {
          currentFocusYtSrc = src;
          focusYtWrap.innerHTML = `<iframe id="focus-yt-iframe" src="${src}" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin" title="Fundo em vídeo do modo foco"></iframe>`;
          const iframeEl = document.getElementById("focus-yt-iframe");
          if (iframeEl) {
            const syncVol = () => setFocusYouTubeVolume(getFocusPrefs().volume ?? 45);
            iframeEl.addEventListener("load", () => {
              syncVol();
              setTimeout(syncVol, 700);
              setTimeout(syncVol, 1800);
            });
          }
        } else {
          setFocusYouTubeVolume(fp.volume ?? 45);
        }
      } else {
        if (focusYtWrap) {
          focusYtWrap.innerHTML = "";
          focusYtWrap.hidden = true;
        }
        if (focusYtScrim) focusYtScrim.hidden = true;
        currentFocusYtSrc = "";
      }

      if (fp.soundMode === "youtube") {
        stopAmbientSound();
        if (!isVideoBg) {
          showToast("Escolha um vídeo do YouTube como fundo para ouvir o áudio do vídeo.");
        } else {
          setFocusYouTubeVolume(fp.volume ?? 45);
        }
      } else {
        startAmbientSound(fp.soundMode, fp.volume ?? 45);
      }
    };

    // Bind Configurações Focus Prefs + In-Overlay Quick Controls (with stopPropagation!)
    const updateFocusPref = (patch) => {
      const fp = getFocusPrefs();
      Object.assign(fp, patch);
      scheduleSave();
      syncFocusControlsUI();
      if (focusOverlay && !focusOverlay.hidden) {
        applyFocusEnvironment(true);
      }
    };

    if (focusControlsBar) focusControlsBar.addEventListener("click", (e) => e.stopPropagation());
    if (focusQuickYtForm) {
      focusQuickYtForm.addEventListener("click", (e) => e.stopPropagation());
      focusQuickYtForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const nameInp = document.getElementById("focus-quick-yt-name");
        const url = (focusQuickYtInput?.value || "").trim();
        if (!url) return;
        const added = addFocusVideo(nameInp ? nameInp.value : "", url, true);
        if (added) {
          if (nameInp) nameInp.value = "";
          if (focusQuickYtInput) focusQuickYtInput.value = "";
          focusQuickYtForm.hidden = true;
          showToast(`Vídeo "${added.name}" adicionado e ativado!`);
        }
      });
    }
    if (focusQuickYtToggle && focusQuickYtForm) {
      focusQuickYtToggle.addEventListener("click", (e) => {
        e.stopPropagation();
        focusQuickYtForm.hidden = !focusQuickYtForm.hidden;
        if (!focusQuickYtForm.hidden) focusQuickYtInput?.focus();
      });
    }
    if (focusQuickBg) {
      focusQuickBg.addEventListener("change", () => {
        updateFocusPref({ bgMode: focusQuickBg.value });
      });
    }
    if (focusQuickSound) {
      focusQuickSound.addEventListener("change", () => updateFocusPref({ soundMode: focusQuickSound.value }));
    }
    if (focusQuickVol) {
      focusQuickVol.addEventListener("input", () => {
        const v = Number(focusQuickVol.value);
        getFocusPrefs().volume = v;
        setAmbientVolume(v);
        setFocusYouTubeVolume(v);
        const cfgVol = document.getElementById("cfg-focus-volume");
        const cfgLbl = document.getElementById("cfg-focus-vol-label");
        if (cfgVol) cfgVol.value = String(v);
        if (cfgLbl) cfgLbl.textContent = `${v}%`;
        scheduleSave();
      });
    }

    // Bind Configurações card inputs for Focus Mode & Video Library
    const cfgFocusBg = document.getElementById("cfg-focus-bg");
    const cfgFocusSound = document.getElementById("cfg-focus-sound");
    const cfgFocusVol = document.getElementById("cfg-focus-volume");
    const cfgAddVideoForm = document.getElementById("cfg-add-focus-video-form");
    if (cfgFocusBg) cfgFocusBg.addEventListener("change", () => updateFocusPref({ bgMode: cfgFocusBg.value }));
    if (cfgFocusSound) cfgFocusSound.addEventListener("change", () => updateFocusPref({ soundMode: cfgFocusSound.value }));
    if (cfgFocusVol) {
      cfgFocusVol.addEventListener("input", () => {
        const v = Number(cfgFocusVol.value);
        getFocusPrefs().volume = v;
        const lbl = document.getElementById("cfg-focus-vol-label");
        if (lbl) lbl.textContent = `${v}%`;
        if (focusQuickVol) focusQuickVol.value = String(v);
        setAmbientVolume(v);
        setFocusYouTubeVolume(v);
        scheduleSave();
      });
    }
    if (cfgAddVideoForm) {
      cfgAddVideoForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const nameEl = document.getElementById("cfg-new-video-name");
        const urlEl = document.getElementById("cfg-new-video-url");
        const added = addFocusVideo(nameEl ? nameEl.value : "", urlEl ? urlEl.value : "", true);
        if (added) {
          if (nameEl) nameEl.value = "";
          if (urlEl) urlEl.value = "";
          showToast(`Vídeo "${added.name}" adicionado aos seus fundos!`);
        }
      });
    }

    const formatFlipDate = () => {
      const now = new Date();
      const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
      const days = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
      const dd = String(now.getDate()).padStart(2, "0");
      return `${dd}-${months[now.getMonth()]}-${now.getFullYear()} ${days[now.getDay()]}`;
    };

    const updateFlipUnit = (key, val, animate = true) => {
      const u = flipUnits[key];
      if (!u || !u.digits) return;
      if (u.prev !== val) {
        u.digits.textContent = val;
        if (animate && u.prev !== "" && u.box) {
          u.box.classList.remove("is-flipping");
          void u.box.offsetWidth;
          u.box.classList.add("is-flipping");
        }
        u.prev = val;
      }
    };

    const updateFocusFlipClock = (totalSec, animate = true) => {
      const hh = String(Math.floor(totalSec / 3600)).padStart(2, "0");
      const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
      const ss = String(totalSec % 60).padStart(2, "0");
      updateFlipUnit("h", hh, animate);
      updateFlipUnit("m", mm, animate);
      updateFlipUnit("s", ss, animate);
      const now = new Date();
      if (focusDateEl) focusDateEl.textContent = formatFlipDate();
      if (focusNowEl) {
        focusNowEl.textContent = `Agora ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
      }
    };

    const requestFocusWakeLock = async () => {
      try {
        if ("wakeLock" in navigator && !focusWakeLock) {
          focusWakeLock = await navigator.wakeLock.request("screen");
          focusWakeLock.addEventListener("release", () => {
            focusWakeLock = null;
          });
        }
      } catch {
        // Wake Lock optional
      }
    };

    const releaseFocusWakeLock = () => {
      try {
        if (focusWakeLock) {
          focusWakeLock.release();
          focusWakeLock = null;
        }
      } catch {
        focusWakeLock = null;
      }
    };

    let focusBaseModeTitle = "Foco · Cronômetro";
    const focusQuickPauseBtn = document.getElementById("focus-quick-pause");
    const focusQuickPauseIcon = document.getElementById("focus-quick-pause-icon");
    const focusQuickPauseLabel = document.getElementById("focus-quick-pause-label");

    const syncFocusPauseUI = (isPaused) => {
      if (focusQuickPauseIcon) focusQuickPauseIcon.textContent = isPaused ? "play_arrow" : "pause";
      if (focusQuickPauseLabel) focusQuickPauseLabel.textContent = isPaused ? "Retomar" : "Pausar";
      if (focusQuickPauseBtn) {
        focusQuickPauseBtn.classList.toggle("bg-vibrant-rose", isPaused);
        focusQuickPauseBtn.classList.toggle("text-white", isPaused);
      }
      if (focusModeEl) {
        focusModeEl.textContent = isPaused ? `${focusBaseModeTitle} · Pausado` : focusBaseModeTitle;
      }
    };

    const openStopwatchFocus = (kind, totalSec) => {
      if (!focusOverlay) return;
      focusOverlayKind = kind;
      Object.values(flipUnits).forEach((u) => (u.prev = ""));
      if (kind === "reading") {
        const curBook = ((state.reading && state.reading.books) || []).find((b) => b.status === "lendo");
        focusBaseModeTitle = curBook ? `Leitura · ${curBook.title}` : "Leitura · Cronômetro";
      } else if (kind === "language") {
        const lang = getActiveLanguage();
        focusBaseModeTitle = `Idiomas · ${lang.name}`;
      } else if (kind === "universal") {
        focusBaseModeTitle = "Foco · Sessão Livre";
      } else if (kind === "bible") {
        focusBaseModeTitle = "Bíblia & Devocional";
      } else {
        focusBaseModeTitle = "Foco · Temas & Estudos";
      }
      if (focusModeEl) focusModeEl.textContent = focusBaseModeTitle;
      syncFocusPauseUI(false);
      syncFocusControlsUI();
      if (focusQuickYtForm) focusQuickYtForm.hidden = true;
      updateFocusFlipClock(totalSec, false);
      focusOverlay.hidden = false;
      document.body.classList.add("overflow-hidden");
      applyFocusEnvironment(true);
      requestFocusWakeLock();
    };

    const closeStopwatchFocusOnly = () => {
      if (!focusOverlay) return;
      focusOverlay.hidden = true;
      focusOverlayKind = null;
      document.body.classList.remove("overflow-hidden");
      applyFocusEnvironment(false);
      releaseFocusWakeLock();
    };

    // ==================== ALL STOPWATCHES (UNIVERSAL, ESTUDOS, LEITURA, IDIOMAS) ====================
    const fmtSw = (s) =>
      `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

    let swSec = 0;
    let swInt = null;
    let readSwSec = 0;
    let readSwInt = null;
    let langSwSec = 0;
    let langSwInt = null;
    let uniSwSec = 0;
    let uniSwInt = null;
    let bibleSwSec = 0;
    let bibleSwInt = null;

    const pauseStudySw = () => {
      if (swInt) {
        clearInterval(swInt);
        swInt = null;
      }
      const ico = document.getElementById("stopwatch-toggle-icon");
      const lbl = document.getElementById("stopwatch-toggle-label");
      if (ico) ico.textContent = "play_arrow";
      if (lbl) lbl.textContent = swSec > 0 ? "Retomar" : "Iniciar";
    };

    const syncReadSwUI = () => {
      const txt = fmtSw(readSwSec);
      const running = !!readSwInt;
      const lbl = running ? "Pausar" : readSwSec > 0 ? "Retomar" : "Iniciar";
      const ico = running ? "pause" : "play_arrow";
      ["read-sw-display", "read-view-sw-display"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = txt;
      });
      ["read-sw-toggle-label", "read-view-sw-label"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = lbl;
      });
      ["read-sw-toggle-icon", "read-view-sw-icon"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = ico;
      });
    };

    const pauseReadSw = () => {
      if (readSwInt) {
        clearInterval(readSwInt);
        readSwInt = null;
      }
      syncReadSwUI();
    };

    const syncLangSwUI = () => {
      const el = document.getElementById("lang-sw-display");
      const lbl = document.getElementById("lang-sw-label");
      const ico = document.getElementById("lang-sw-icon");
      if (el) el.textContent = fmtSw(langSwSec);
      if (lbl) lbl.textContent = langSwInt ? "Pausar" : langSwSec > 0 ? "Retomar" : "Iniciar";
      if (ico) ico.textContent = langSwInt ? "pause" : "play_arrow";
    };

    const pauseLangSw = () => {
      if (langSwInt) {
        clearInterval(langSwInt);
        langSwInt = null;
      }
      syncLangSwUI();
    };

    const syncUniSwUI = () => {
      const el = document.getElementById("uni-sw-display");
      const lbl = document.getElementById("uni-sw-toggle-label");
      const ico = document.getElementById("uni-sw-toggle-icon");
      const expBtn = document.getElementById("uni-sw-expand");
      if (el) el.textContent = fmtSw(uniSwSec);
      if (lbl) lbl.textContent = uniSwInt ? "Pausar" : uniSwSec > 0 ? "Retomar" : "Iniciar Foco";
      if (ico) ico.textContent = uniSwInt ? "pause" : "play_arrow";
      if (expBtn) expBtn.hidden = !uniSwInt;
    };

    const pauseUniSw = () => {
      if (uniSwInt) {
        clearInterval(uniSwInt);
        uniSwInt = null;
      }
      syncUniSwUI();
    };

    const syncBibleSwUI = () => {
      const el = document.getElementById("bible-sw-display");
      const lbl = document.getElementById("bible-sw-label");
      const ico = document.getElementById("bible-sw-icon");
      if (el) el.textContent = fmtSw(bibleSwSec);
      if (lbl) lbl.textContent = bibleSwInt ? "Pausar" : bibleSwSec > 0 ? "Retomar" : "Iniciar";
      if (ico) ico.textContent = bibleSwInt ? "pause" : "play_arrow";
    };

    const pauseBibleSw = () => {
      if (bibleSwInt) {
        clearInterval(bibleSwInt);
        bibleSwInt = null;
      }
      syncBibleSwUI();
    };

    const resetBibleSw = (keepRunningInFocus = false) => {
      bibleSwSec = 0;
      if (keepRunningInFocus) {
        syncBibleSwUI();
        updateFocusFlipClock(0, true);
        showToast("Cronômetro da Bíblia reiniciado (00:00:00).");
      } else {
        clearInterval(bibleSwInt);
        bibleSwInt = null;
        closeStopwatchFocusOnly();
        syncBibleSwUI();
        showToast("Cronômetro da Bíblia zerado.");
      }
    };

    const bibleSwToggle = document.getElementById("bible-sw-toggle");
    if (bibleSwToggle) {
      bibleSwToggle.addEventListener("click", () => {
        if (bibleSwInt) {
          pauseBibleSw();
          closeStopwatchFocusOnly();
        } else {
          pauseOtherStopwatches("bible");
          bibleSwInt = setInterval(() => {
            bibleSwSec++;
            syncBibleSwUI();
            if (focusOverlayKind === "bible") updateFocusFlipClock(bibleSwSec, true);
          }, 1000);
          syncBibleSwUI();
          openStopwatchFocus("bible", bibleSwSec);
        }
      });
    }
    const bibleSwSave = document.getElementById("bible-sw-save");
    if (bibleSwSave) {
      bibleSwSave.addEventListener("click", () => {
        if (bibleSwSec === 0) return;
        const exactMins = +(bibleSwSec / 60).toFixed(4);
        const prettyDur = formatMinutesExact(exactMins, true);
        clearInterval(bibleSwInt);
        bibleSwInt = null;
        bibleSwSec = 0;
        closeStopwatchFocusOnly();
        syncBibleSwUI();
        addBibleMinutes(exactMins);
        showToast(`Tempo de devocional (${prettyDur}) registrado!`);
      });
    }
    const bibleSwReset = document.getElementById("bible-sw-reset");
    if (bibleSwReset) bibleSwReset.addEventListener("click", () => resetBibleSw(false));
    const bibleSwAdd15 = document.getElementById("bible-sw-add15");
    if (bibleSwAdd15) {
      bibleSwAdd15.addEventListener("click", () => {
        addBibleMinutes(15);
        showToast("+15 min de devocional registrados!");
      });
    }

    const pauseOtherStopwatches = (except) => {
      if (except !== "study" && swInt) pauseStudySw();
      if (except !== "reading" && readSwInt) pauseReadSw();
      if (except !== "language" && langSwInt) pauseLangSw();
      if (except !== "universal" && uniSwInt) pauseUniSw();
      if (except !== "bible" && bibleSwInt) pauseBibleSw();
    };

    // 1) Study Stopwatch (Temas & Oratória)
    const startStudySw = () => {
      pauseOtherStopwatches("study");
      if (!swInt) {
        swInt = setInterval(() => {
          swSec++;
          const d = document.getElementById("stopwatch-display");
          if (d) d.textContent = fmtSw(swSec);
          if (focusOverlayKind === "study") updateFocusFlipClock(swSec, true);
        }, 1000);
      }
      const ico = document.getElementById("stopwatch-toggle-icon");
      const lbl = document.getElementById("stopwatch-toggle-label");
      if (ico) ico.textContent = "pause";
      if (lbl) lbl.textContent = "Pausar";
      openStopwatchFocus("study", swSec);
    };

    const resetStudySw = (keepRunningInFocus = false) => {
      swSec = 0;
      const d = document.getElementById("stopwatch-display");
      if (d) d.textContent = "00:00:00";
      if (keepRunningInFocus) {
        updateFocusFlipClock(0, true);
        showToast("Cronômetro reiniciado (00:00:00).");
      } else {
        clearInterval(swInt);
        swInt = null;
        closeStopwatchFocusOnly();
        const ico = document.getElementById("stopwatch-toggle-icon");
        const lbl = document.getElementById("stopwatch-toggle-label");
        if (ico) ico.textContent = "play_arrow";
        if (lbl) lbl.textContent = "Iniciar";
        showToast("Cronômetro zerado.");
      }
    };

    const addPracticeBtn = document.getElementById("add-practice-btn");
    if (addPracticeBtn) {
      addPracticeBtn.addEventListener("click", () => {
        addXP(20, 15);
        completeHabitAuto("temas", "+15 min de estudo");
        showToast("+15 min registrados na sua semana!");
      });
    }
    const swToggleBtn = document.getElementById("stopwatch-toggle");
    if (swToggleBtn) {
      swToggleBtn.addEventListener("click", () => {
        if (swInt) {
          pauseStudySw();
          closeStopwatchFocusOnly();
        } else {
          startStudySw();
        }
      });
    }
    const swSaveBtn = document.getElementById("stopwatch-save");
    if (swSaveBtn) {
      swSaveBtn.addEventListener("click", () => {
        if (swSec === 0) return;
        const exactMins = +(swSec / 60).toFixed(4);
        const prettyDur = formatMinutesExact(exactMins, true);
        clearInterval(swInt);
        swInt = null;
        swSec = 0;
        closeStopwatchFocusOnly();
        const d = document.getElementById("stopwatch-display");
        const ico = document.getElementById("stopwatch-toggle-icon");
        const lbl = document.getElementById("stopwatch-toggle-label");
        if (d) d.textContent = "00:00:00";
        if (ico) ico.textContent = "play_arrow";
        if (lbl) lbl.textContent = "Iniciar";
        const xpGain = exactMins >= 0.25 ? Math.max(1, Math.round(exactMins * 2)) : 0;
        addXP(xpGain, exactMins, `Foco & Estudos (${prettyDur})`);
        if (exactMins >= 0.5) completeHabitAuto("temas", `Sessão de foco (${prettyDur})`);
        showToast(`Sessão de ${prettyDur} salva!`);
      });
    }
    const swResetBtn = document.getElementById("stopwatch-reset");
    if (swResetBtn) swResetBtn.addEventListener("click", () => resetStudySw(false));

    // 2) Reading Stopwatch (Leitura de Livros)
    const resetReadSw = (keepRunningInFocus = false) => {
      readSwSec = 0;
      if (keepRunningInFocus) {
        syncReadSwUI();
        updateFocusFlipClock(0, true);
        showToast("Cronômetro de leitura reiniciado (00:00:00).");
      } else {
        clearInterval(readSwInt);
        readSwInt = null;
        closeStopwatchFocusOnly();
        syncReadSwUI();
        showToast("Cronômetro de leitura zerado.");
      }
    };

    const toggleReadSw = () => {
      if (readSwInt) {
        pauseReadSw();
        closeStopwatchFocusOnly();
      } else {
        pauseOtherStopwatches("reading");
        readSwInt = setInterval(() => {
          readSwSec++;
          syncReadSwUI();
          if (focusOverlayKind === "reading") updateFocusFlipClock(readSwSec, true);
        }, 1000);
        syncReadSwUI();
        openStopwatchFocus("reading", readSwSec);
      }
    };

    const saveReadSw = () => {
      if (readSwSec === 0) return;
      const exactMins = +(readSwSec / 60).toFixed(4);
      const prettyDur = formatMinutesExact(exactMins, true);
      clearInterval(readSwInt);
      readSwInt = null;
      readSwSec = 0;
      closeStopwatchFocusOnly();
      syncReadSwUI();
      addReadingMinutes(exactMins);
      showToast(`Leitura de ${prettyDur} registrada!`);
    };

    ["read-sw-toggle", "read-view-sw-toggle"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", toggleReadSw);
    });
    ["read-sw-save", "read-view-sw-save"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", saveReadSw);
    });
    ["read-sw-reset", "read-view-sw-reset"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", () => resetReadSw(false));
    });
    ["add-reading-btn", "read-view-add15"].forEach((id) => {
      const el = document.getElementById(id);
      if (el)
        el.addEventListener("click", () => {
          addReadingMinutes(15);
          showToast("+15 min de leitura registrados!");
        });
    });

    // 3) Language Stopwatch & Goal (Idiomas)
    const resetLangSw = (keepRunningInFocus = false) => {
      langSwSec = 0;
      if (keepRunningInFocus) {
        syncLangSwUI();
        updateFocusFlipClock(0, true);
        showToast("Cronômetro de idioma reiniciado (00:00:00).");
      } else {
        clearInterval(langSwInt);
        langSwInt = null;
        closeStopwatchFocusOnly();
        syncLangSwUI();
        showToast("Cronômetro de idioma zerado.");
      }
    };

    const langSwToggle = document.getElementById("lang-sw-toggle");
    if (langSwToggle) {
      langSwToggle.addEventListener("click", () => {
        if (langSwInt) {
          pauseLangSw();
          closeStopwatchFocusOnly();
        } else {
          pauseOtherStopwatches("language");
          langSwInt = setInterval(() => {
            langSwSec++;
            syncLangSwUI();
            if (focusOverlayKind === "language") updateFocusFlipClock(langSwSec, true);
          }, 1000);
          syncLangSwUI();
          openStopwatchFocus("language", langSwSec);
        }
      });
    }
    const langSwSave = document.getElementById("lang-sw-save");
    if (langSwSave) {
      langSwSave.addEventListener("click", () => {
        if (langSwSec === 0) {
          openLangSessionModal(15);
          return;
        }
        const exactMins = +(langSwSec / 60).toFixed(4);
        if (langSwInt) pauseLangSw();
        closeStopwatchFocusOnly();
        openLangSessionModal(exactMins, () => {
          clearInterval(langSwInt);
          langSwInt = null;
          langSwSec = 0;
          syncLangSwUI();
        });
      });
    }
    const langSwReset = document.getElementById("lang-sw-reset");
    if (langSwReset) langSwReset.addEventListener("click", () => resetLangSw(false));

    const langHistoryAddBtn = document.getElementById("lang-history-add-btn");
    if (langHistoryAddBtn) {
      langHistoryAddBtn.addEventListener("click", () => openLangSessionModal(15));
    }
    const closeLangSessionModalBtn = document.getElementById("close-lang-session-modal-btn");
    const langSessionModalEl = document.getElementById("lang-session-modal");
    if (closeLangSessionModalBtn && langSessionModalEl) {
      closeLangSessionModalBtn.addEventListener("click", () => {
        langSessionModalEl.hidden = true;
        langSessionModalCallback = null;
      });
    }

    const langAdd15 = document.getElementById("lang-view-add15");
    if (langAdd15) {
      langAdd15.addEventListener("click", () => openLangSessionModal(15));
    }
    const langGoalInput = document.getElementById("lang-goal-input");
    if (langGoalInput) {
      langGoalInput.addEventListener("change", () => {
        const lang = getActiveLanguage();
        ensureLanguageTracking(lang);
        lang.weeklyGoalMinutes = Math.max(15, Number(langGoalInput.value) || 120);
        scheduleSave();
        renderLanguagesView();
      });
    }

    // 4) Universal Focus Stopwatch (Visão Geral) + Destination Modal on Save
    const resetUniSw = (keepRunningInFocus = false) => {
      uniSwSec = 0;
      if (keepRunningInFocus) {
        syncUniSwUI();
        updateFocusFlipClock(0, true);
        showToast("Cronômetro reiniciado (00:00:00).");
      } else {
        clearInterval(uniSwInt);
        uniSwInt = null;
        closeStopwatchFocusOnly();
        syncUniSwUI();
        showToast("Cronômetro zerado.");
      }
    };

    const uniToggle = document.getElementById("uni-sw-toggle");
    if (uniToggle) {
      uniToggle.addEventListener("click", () => {
        if (uniSwInt) {
          pauseUniSw();
          closeStopwatchFocusOnly();
        } else {
          pauseOtherStopwatches("universal");
          uniSwInt = setInterval(() => {
            uniSwSec++;
            syncUniSwUI();
            if (focusOverlayKind === "universal") updateFocusFlipClock(uniSwSec, true);
          }, 1000);
          syncUniSwUI();
          openStopwatchFocus("universal", uniSwSec);
        }
      });
    }

    const destModal = document.getElementById("save-timer-dest-modal");
    const destMinsInp = document.getElementById("dest-minutes-input");
    let pendingUniExactMins = 0;
    let pendingUniDisplayVal = "";
    const openDestModal = () => {
      if (!destModal) return;
      if (uniSwInt) pauseUniSw();
      closeStopwatchFocusOnly();
      pendingUniExactMins = +(uniSwSec / 60).toFixed(4);
      pendingUniDisplayVal = pendingUniExactMins < 1 ? pendingUniExactMins.toFixed(2) : String(Math.round(pendingUniExactMins * 100) / 100);
      if (destMinsInp) {
        destMinsInp.step = "any";
        destMinsInp.min = "0.01";
        destMinsInp.value = pendingUniDisplayVal;
      }
      const langLbl = document.getElementById("dest-lang-label");
      const hobbyLbl = document.getElementById("dest-hobby-label");
      if (langLbl) langLbl.textContent = `Idiomas (${getActiveLanguage().name})`;
      if (hobbyLbl) hobbyLbl.textContent = `Hobbies (${getActiveHobby().name})`;
      destModal.hidden = false;
    };

    const uniSave = document.getElementById("uni-sw-save");
    if (uniSave) {
      uniSave.addEventListener("click", () => {
        if (uniSwSec === 0) {
          showToast("Inicie o cronômetro antes de salvar.");
          return;
        }
        openDestModal();
      });
    }
    const uniReset = document.getElementById("uni-sw-reset");
    if (uniReset) uniReset.addEventListener("click", () => resetUniSw(false));
    const uniExpand = document.getElementById("uni-sw-expand");
    if (uniExpand) {
      uniExpand.addEventListener("click", () => {
        if (uniSwInt) openStopwatchFocus("universal", uniSwSec);
      });
    }

    const closeDestBtn = document.getElementById("close-dest-modal-btn");
    if (closeDestBtn && destModal) {
      closeDestBtn.addEventListener("click", () => (destModal.hidden = true));
    }

    document.querySelectorAll("[data-save-dest]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dest = btn.dataset.saveDest;
        const typedVal = (destMinsInp?.value || "").trim();
        const mins = typedVal === pendingUniDisplayVal && pendingUniExactMins > 0
          ? pendingUniExactMins
          : +(Math.max(1 / 60, parseFloat(typedVal) || 1)).toFixed(4);
        const prettyDur = formatMinutesExact(mins, true);
        const xpGain = mins >= 0.25 ? Math.max(1, Math.round(mins * 2)) : 0;
        uniSwSec = 0;
        clearInterval(uniSwInt);
        uniSwInt = null;
        syncUniSwUI();
        if (destModal) destModal.hidden = true;

        if (dest === "temas") {
          addXP(xpGain, mins, `Foco · Temas (${prettyDur})`);
          if (mins >= 0.5) completeHabitAuto("temas", `Sessão de foco (${prettyDur})`);
          showToast(`${prettyDur} salvos em Temas & Estudos!`);
        } else if (dest === "idiomas") {
          openLangSessionModal(mins);
        } else if (dest === "leitura") {
          addReadingMinutes(mins);
          showToast(`${prettyDur} salvos em Leitura de Livros!`);
        } else if (dest === "hobbies") {
          const hobby = getActiveHobby();
          hobby.sessionsThisWeek = (hobby.sessionsThisWeek || 0) + 1;
          hobby.minutes = +(Number(hobby.minutes || 0) + mins).toFixed(4);
          addXP(xpGain, mins, `Hobby · ${hobby.name} (${prettyDur})`);
          scheduleSave();
          renderHobbies();
          if (mins >= 0.5) completeHabitAuto("hobby", `${hobby.name} (${prettyDur})`);
          showToast(`${prettyDur} salvos em ${hobby.name}!`);
        } else if (dest === "digitacao") {
          addXP(xpGain, mins, `Digitação (${prettyDur})`);
          if (mins >= 0.5) completeHabitAuto("digitacao", `Treino de digitação (${prettyDur})`);
          showToast(`${prettyDur} salvos em Digitação!`);
        } else if (dest === "exercicios") {
          if (!state.workouts || !Array.isArray(state.workouts.entries)) state.workouts = { entries: [] };
          state.workouts.entries.unshift({
            id: "wk_" + uid(),
            type: "Treino cronometrado",
            date: todayKey(),
            duration: +(mins.toFixed(2)),
            intensity: "Moderada",
            notes: "",
            createdAt: new Date().toISOString()
          });
          addXP(xpGain, mins, `Exercício (${prettyDur})`);
          scheduleSave();
          renderWorkouts();
          if (mins >= 0.5) completeHabitAuto("exercicio", `Treino (${prettyDur})`);
          showToast(`${prettyDur} salvos em Exercícios!`);
        }
      });
    });

    // Clicking/tapping anywhere outside the controls pill pauses (never resets!) and closes fullscreen
    const pauseActiveAndExitFocus = () => {
      if (!focusOverlay || focusOverlay.hidden) return;
      if (focusOverlayKind === "study") pauseStudySw();
      else if (focusOverlayKind === "reading") pauseReadSw();
      else if (focusOverlayKind === "language") pauseLangSw();
      else if (focusOverlayKind === "universal") pauseUniSw();
      else if (focusOverlayKind === "bible") pauseBibleSw();
      closeStopwatchFocusOnly();
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        try {
          if (document.exitFullscreen) document.exitFullscreen();
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } catch {
          // ignore
        }
      }
      showToast("Cronômetro pausado. Toque em Retomar para continuar.");
    };

    // Pause / Resume right inside fullscreen WITHOUT exiting the focus screen
    const togglePauseInFocus = () => {
      if (!focusOverlay || focusOverlay.hidden || !focusOverlayKind) return;
      if (focusOverlayKind === "study") {
        if (swInt) {
          pauseStudySw();
          syncFocusPauseUI(true);
        } else {
          swInt = setInterval(() => {
            swSec++;
            const d = document.getElementById("stopwatch-display");
            if (d) d.textContent = fmtSw(swSec);
            if (focusOverlayKind === "study") updateFocusFlipClock(swSec, true);
          }, 1000);
          const ico = document.getElementById("stopwatch-toggle-icon");
          const lbl = document.getElementById("stopwatch-toggle-label");
          if (ico) ico.textContent = "pause";
          if (lbl) lbl.textContent = "Pausar";
          syncFocusPauseUI(false);
        }
      } else if (focusOverlayKind === "reading") {
        if (readSwInt) {
          pauseReadSw();
          syncFocusPauseUI(true);
        } else {
          readSwInt = setInterval(() => {
            readSwSec++;
            syncReadSwUI();
            if (focusOverlayKind === "reading") updateFocusFlipClock(readSwSec, true);
          }, 1000);
          syncReadSwUI();
          syncFocusPauseUI(false);
        }
      } else if (focusOverlayKind === "language") {
        if (langSwInt) {
          pauseLangSw();
          syncFocusPauseUI(true);
        } else {
          langSwInt = setInterval(() => {
            langSwSec++;
            syncLangSwUI();
            if (focusOverlayKind === "language") updateFocusFlipClock(langSwSec, true);
          }, 1000);
          syncLangSwUI();
          syncFocusPauseUI(false);
        }
      } else if (focusOverlayKind === "universal") {
        if (uniSwInt) {
          pauseUniSw();
          syncFocusPauseUI(true);
        } else {
          uniSwInt = setInterval(() => {
            uniSwSec++;
            syncUniSwUI();
            if (focusOverlayKind === "universal") updateFocusFlipClock(uniSwSec, true);
          }, 1000);
          syncUniSwUI();
          syncFocusPauseUI(false);
        }
      } else if (focusOverlayKind === "bible") {
        if (bibleSwInt) {
          pauseBibleSw();
          syncFocusPauseUI(true);
        } else {
          bibleSwInt = setInterval(() => {
            bibleSwSec++;
            syncBibleSwUI();
            if (focusOverlayKind === "bible") updateFocusFlipClock(bibleSwSec, true);
          }, 1000);
          syncBibleSwUI();
          syncFocusPauseUI(false);
        }
      }
    };

    if (focusQuickPauseBtn) {
      focusQuickPauseBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        togglePauseInFocus();
      });
    }

    const focusQuickReset = document.getElementById("focus-quick-reset");
    if (focusQuickReset) {
      focusQuickReset.addEventListener("click", (e) => {
        e.stopPropagation();
        if (focusOverlayKind === "study") resetStudySw(true);
        else if (focusOverlayKind === "reading") resetReadSw(true);
        else if (focusOverlayKind === "language") resetLangSw(true);
        else if (focusOverlayKind === "universal") resetUniSw(true);
        else if (focusOverlayKind === "bible") resetBibleSw(true);
      });
    }

    const focusQuickFsBtn = document.getElementById("focus-quick-fullscreen");
    const focusQuickFsIcon = document.getElementById("focus-quick-fullscreen-icon");
    const focusQuickFsLbl = document.getElementById("focus-quick-fullscreen-label");
    const syncFocusFullscreenUI = () => {
      const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
      if (focusQuickFsIcon) focusQuickFsIcon.textContent = isFs ? "fullscreen_exit" : "fullscreen";
      if (focusQuickFsLbl) focusQuickFsLbl.textContent = isFs ? "Sair cheia" : "Tela cheia";
    };
    if (focusQuickFsBtn) {
      focusQuickFsBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        try {
          if (document.fullscreenElement || document.webkitFullscreenElement) {
            if (document.exitFullscreen) await document.exitFullscreen();
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
          } else {
            const targetEl = focusOverlay || document.documentElement;
            if (targetEl.requestFullscreen) await targetEl.requestFullscreen();
            else if (targetEl.webkitRequestFullscreen) targetEl.webkitRequestFullscreen();
          }
        } catch {
          showToast("Seu navegador bloqueou a tela cheia automática.");
        }
        syncFocusFullscreenUI();
      });
      document.addEventListener("fullscreenchange", syncFocusFullscreenUI);
      document.addEventListener("webkitfullscreenchange", syncFocusFullscreenUI);
    }

    if (focusOverlay) {
      focusOverlay.addEventListener("click", pauseActiveAndExitFocus);
      document.addEventListener("keydown", (e) => {
        if (focusOverlay.hidden) return;
        const tag = (document.activeElement && document.activeElement.tagName) || "";
        if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") {
          if (e.key === "Escape") pauseActiveAndExitFocus();
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          pauseActiveAndExitFocus();
        } else if (e.key === " ") {
          e.preventDefault();
          togglePauseInFocus();
        }
      });
    }

    // ==================== SMART ADJUST / CLEAR TIME MODAL (SPECIFIC MINS, TODAY, OR WEEK) ====================
    const adjustModal = document.getElementById("adjust-time-modal");
    const adjustTitle = document.getElementById("adjust-time-title");
    const adjustSummary = document.getElementById("adjust-time-summary");
    const adjustRemoveForm = document.getElementById("adjust-remove-form");
    const adjustRemoveInp = document.getElementById("adjust-remove-mins");
    const adjustClearTodayBtn = document.getElementById("adjust-clear-today-btn");
    const adjustClearWeekBtn = document.getElementById("adjust-clear-week-btn");
    const closeAdjustBtn = document.getElementById("close-adjust-modal-btn");
    let adjustTargetKind = "study"; // "study" | "reading" | "language"

    const getTimeTargetForKind = (kind) => {
      if (kind === "reading") {
        if (!state.reading) state.reading = createDefaultState().reading;
        if (!state.reading.minutesByDate || typeof state.reading.minutesByDate !== "object") state.reading.minutesByDate = {};
        if (!Array.isArray(state.reading.weeklyMinutes) || state.reading.weeklyMinutes.length !== 7) {
          state.reading.weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
        }
        return { map: state.reading.minutesByDate, arr: state.reading.weeklyMinutes };
      }
      if (kind === "language") {
        const lang = getActiveLanguage();
        ensureLanguageTracking(lang);
        return { map: lang.minutesByDate, arr: lang.weeklyMinutes };
      }
      if (!state.studyMinutesByDate || typeof state.studyMinutesByDate !== "object") state.studyMinutesByDate = {};
      if (!Array.isArray(state.weeklyMinutes) || state.weeklyMinutes.length !== 7) {
        state.weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
      }
      return { map: state.studyMinutesByDate, arr: state.weeklyMinutes };
    };

    const openAdjustTimeModal = (kind) => {
      if (!adjustModal) return;
      adjustTargetKind = kind;
      const { map, arr } = getTimeTargetForKind(kind);
      const series = syncWeeklyArrayFromDateMap(arr, map);
      const todayM = series[6]?.minutes || 0;
      const weekM = series.reduce((a, d) => a + d.minutes, 0);
      const label =
        kind === "reading"
          ? "Leitura"
          : kind === "language"
          ? `Idiomas (${getActiveLanguage().name})`
          : "Estudos";
      if (adjustTitle) adjustTitle.textContent = `Ajustar Tempo · ${label}`;
      if (adjustSummary) adjustSummary.textContent = `Hoje: ${formatMinutesExact(todayM, true)} · Semana: ${formatMinutesExact(weekM, true)}`;
      if (adjustRemoveInp) adjustRemoveInp.value = String(Math.min(15, Math.max(1, Math.round(todayM || weekM || 15))));
      adjustModal.hidden = false;
    };

    const refreshAfterTimeAdjust = () => {
      if (state.studyMinutesByDate) {
        state.todayMinutes = +(Number(state.studyMinutesByDate[todayKey()]) || 0).toFixed(4);
      }
      scheduleSave();
      renderHeaderAndDashboard();
      renderReading();
      renderLanguagesView();
    };

    if (closeAdjustBtn && adjustModal) {
      closeAdjustBtn.addEventListener("click", () => (adjustModal.hidden = true));
    }
    if (adjustRemoveForm) {
      adjustRemoveForm.addEventListener("submit", (e) => {
        e.preventDefault();
        let rem = Math.max(1, parseInt(adjustRemoveInp?.value || "15", 10) || 15);
        const orig = rem;
        const { map, arr } = getTimeTargetForKind(adjustTargetKind);
        const days7 = lastNDaysKeys(7);
        for (let i = 6; i >= 0 && rem > 0; i--) {
          const dk = days7[i].key;
          const cur = Number(map[dk]) || 0;
          const take = Math.min(cur, rem);
          if (take > 0) {
            map[dk] = Math.max(0, +(cur - take).toFixed(4));
            rem = +(rem - take).toFixed(4);
          }
        }
        syncWeeklyArrayFromDateMap(arr, map);
        if (adjustModal) adjustModal.hidden = true;
        refreshAfterTimeAdjust();
        showToast(`${formatMinutesExact(orig - rem)} removidos!`);
      });
    }
    if (adjustClearTodayBtn) {
      adjustClearTodayBtn.addEventListener("click", () => {
        const { map, arr } = getTimeTargetForKind(adjustTargetKind);
        const tk = todayKey();
        const removed = Number(map[tk]) || 0;
        map[tk] = 0;
        syncWeeklyArrayFromDateMap(arr, map);
        if (adjustModal) adjustModal.hidden = true;
        refreshAfterTimeAdjust();
        showToast(removed > 0 ? `Tempo de hoje zerado (-${formatMinutesExact(removed, true)}).` : "O tempo de hoje já está zerado.");
      });
    }
    if (adjustClearWeekBtn) {
      adjustClearWeekBtn.addEventListener("click", () => {
        const { map, arr } = getTimeTargetForKind(adjustTargetKind);
        lastNDaysKeys(7).forEach((d) => {
          map[d.key] = 0;
        });
        syncWeeklyArrayFromDateMap(arr, map);
        if (adjustModal) adjustModal.hidden = true;
        refreshAfterTimeAdjust();
        showToast("Minutos da semana inteira zerados.");
      });
    }

    ["clear-study-week-btn", "temas-clear-week-btn"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", () => openAdjustTimeModal("study"));
    });
    ["clear-reading-week-btn", "read-view-clear-week"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", () => openAdjustTimeModal("reading"));
    });
    const langAdjustBtn = document.getElementById("lang-view-adjust-time");
    if (langAdjustBtn) {
      langAdjustBtn.addEventListener("click", () => openAdjustTimeModal("language"));
    }

    const habitsLogTodayBtn = document.getElementById("habits-log-today-btn");
    if (habitsLogTodayBtn) {
      habitsLogTodayBtn.addEventListener("click", () => {
        selectedHeatmapDate = todayKey();
        renderHabits();
      });
    }

    const readingGoalInp = document.getElementById("reading-goal-input");
    if (readingGoalInp) {
      readingGoalInp.addEventListener("change", () => {
        const val = Math.max(15, Number(readingGoalInp.value) || 150);
        state.reading.weeklyGoalMinutes = val;
        scheduleSave();
        renderReading();
      });
    }

    // Shelf tabs & sorting (Lendo agora / Biblioteca Lidos / Quero ler)
    document.querySelectorAll(".shelf-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeShelfTab = btn.dataset.shelfTab;
        renderReading();
      });
    });
    const booksSortSel = document.getElementById("books-sort-select");
    if (booksSortSel) {
      booksSortSel.addEventListener("change", () => {
        activeBooksSort = booksSortSel.value;
        renderReading();
      });
    }

    // Book cover auto-fetch via Open Library + local upload with gentle compression
    const fetchCoverBtn = document.getElementById("book-fetch-cover-btn");
    if (fetchCoverBtn) {
      fetchCoverBtn.addEventListener("click", async () => {
        const title = document.getElementById("book-title-input").value.trim();
        if (!title) {
          showToast("Digite o título do livro primeiro para buscar a capa.");
          return;
        }
        fetchCoverBtn.disabled = true;
        try {
          const resp = await fetch(`https://openlibrary.org/search.json?title=${encodeURIComponent(title)}&limit=1`);
          const data = await resp.json();
          const doc = data?.docs?.[0];
          if (doc && doc.cover_i) {
            const coverUrl = `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`;
            document.getElementById("book-cover-url").value = coverUrl;
            pendingUploadedCoverDataUrl = "";
            if (!document.getElementById("book-author-input").value && doc.author_name?.[0]) {
              document.getElementById("book-author-input").value = doc.author_name[0];
            }
            if (!document.getElementById("book-pages-input").value && doc.number_of_pages_median) {
              document.getElementById("book-pages-input").value = String(doc.number_of_pages_median);
            }
            showToast("Capa encontrada automaticamente!");
          } else {
            showToast("Capa não encontrada — você pode colar uma URL ou enviar uma foto.");
          }
        } catch {
          showToast("Não foi possível buscar a capa online agora.");
        } finally {
          fetchCoverBtn.disabled = false;
        }
      });
    }

    let pendingUploadedCoverMeta = null;
    const coverFileInp = document.getElementById("book-cover-file");
    if (coverFileInp) {
      coverFileInp.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const lbl = document.getElementById("book-upload-label");
        if (lbl) lbl.textContent = "Enviando...";
        try {
          const uploaded = await uploadMediaImage(file, "books");
          pendingUploadedCoverDataUrl = uploaded.url || "";
          pendingUploadedCoverMeta = uploaded.storagePath
            ? { storagePath: uploaded.storagePath, bucket: uploaded.bucket || "rebrain-media" }
            : null;
          if (document.getElementById("book-cover-url")) document.getElementById("book-cover-url").value = "";
          if (lbl) lbl.textContent = "Foto pronta ✓";
          showToast("Capa carregada!");
        } catch {
          pendingUploadedCoverDataUrl = "";
          pendingUploadedCoverMeta = null;
          if (lbl) lbl.textContent = "Enviar foto";
          showToast("Não foi possível carregar a imagem de capa.");
        } finally {
          coverFileInp.value = "";
        }
      });
    }

    const bookUnitSel = document.getElementById("book-unit-input");
    const bookPagesInp = document.getElementById("book-pages-input");
    const syncBookUnitInputUI = () => {
      if (!bookUnitSel || !bookPagesInp) return;
      const u = bookUnitSel.value || "pages";
      if (u === "location") {
        bookPagesInp.disabled = false;
        bookPagesInp.placeholder = "Total pos. (Kindle)";
      } else if (u === "percent") {
        bookPagesInp.value = "100";
        bookPagesInp.disabled = true;
        bookPagesInp.placeholder = "100%";
      } else {
        bookPagesInp.disabled = false;
        if (bookPagesInp.value === "100") bookPagesInp.value = "";
        bookPagesInp.placeholder = "Total pág.";
      }
    };
    if (bookUnitSel) {
      bookUnitSel.addEventListener("change", syncBookUnitInputUI);
      syncBookUnitInputUI();
    }

    const addBookForm = document.getElementById("add-book-form");
    if (addBookForm) {
      addBookForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const title = document.getElementById("book-title-input").value.trim();
        const author = document.getElementById("book-author-input").value.trim();
        const format = document.getElementById("book-format-input")?.value || "fisico";
        const unit = document.getElementById("book-unit-input")?.value || "pages";
        const defaultTotal = unit === "location" ? 3500 : unit === "percent" ? 100 : 200;
        const totalPages = unit === "percent" ? 100 : Number(document.getElementById("book-pages-input").value) || defaultTotal;
        const status = document.getElementById("book-status-input")?.value || "lendo";
        const manualCover = document.getElementById("book-cover-url")?.value.trim() || "";
        const coverUrl = pendingUploadedCoverDataUrl || manualCover || "";
        const coverStoragePath = pendingUploadedCoverDataUrl && pendingUploadedCoverMeta ? pendingUploadedCoverMeta.storagePath : "";
        const coverBucket = pendingUploadedCoverDataUrl && pendingUploadedCoverMeta ? pendingUploadedCoverMeta.bucket : "";
        if (!title) return;
        state.reading.books = state.reading.books || [];
        state.reading.books.unshift({
          id: uid(),
          title,
          author,
          format,
          unit,
          totalPages,
          currentPage: status === "concluido" ? totalPages : 0,
          manualPct: status === "concluido" ? 100 : 0,
          status,
          coverUrl,
          coverStoragePath,
          coverBucket,
          stars: 0,
          score10: "",
          favorite: false,
          finishedAt: status === "concluido" ? new Date().toLocaleDateString("pt-BR") : ""
        });
        document.getElementById("book-title-input").value = "";
        document.getElementById("book-author-input").value = "";
        document.getElementById("book-pages-input").value = "";
        if (document.getElementById("book-cover-url")) document.getElementById("book-cover-url").value = "";
        if (document.getElementById("book-upload-label")) document.getElementById("book-upload-label").textContent = "Enviar foto";
        pendingUploadedCoverDataUrl = "";
        pendingUploadedCoverMeta = null;
        activeShelfTab = status === "concluido" ? "biblioteca" : status === "fila" ? "fila" : "lendo";
        scheduleSave();
        renderReading();
        if (status === "concluido") completeHabitAuto("leitura", `Livro concluído: ${title}`);
        showToast(status === "concluido" ? "Livro salvo na sua Biblioteca!" : "Livro adicionado à sua estante!");
      });
    }

    // Oral practice language selector & AI evaluate button
    const oralLangSel = document.getElementById("oral-lang-select");
    if (oralLangSel) {
      oralLangSel.addEventListener("change", () => {
        state.languages.activeLanguageId = oralLangSel.value;
        const promptEl = document.getElementById("lang-speaking-prompt");
        if (promptEl) promptEl.textContent = "";
        scheduleSave();
        renderLanguagesView();
        renderHeaderAndDashboard();
      });
    }
    const oralEvalBtn = document.getElementById("oral-record-eval-btn");
    if (oralEvalBtn) {
      oralEvalBtn.addEventListener("click", toggleOralEvaluationRecording);
    }

    // Save Profile & Auto-Calculated Goals in Configurações
    const saveProfileGoalsBtn = document.getElementById("save-profile-goals-btn");
    if (saveProfileGoalsBtn) {
      saveProfileGoalsBtn.addEventListener("click", () => {
        if (!state.profile) state.profile = createDefaultState().profile;
        if (!state.dailyGoals) state.dailyGoals = createDefaultState().dailyGoals;

        state.userName = (document.getElementById("cfg-user-name")?.value || "").trim();
        state.profile.birthDate = (document.getElementById("cfg-birth-date")?.value || "").trim();
        state.profile.heightCm = (document.getElementById("cfg-height-cm")?.value || "").trim();
        state.profile.weightKg = (document.getElementById("cfg-weight-kg")?.value || "").trim();
        if (!(currentUser && currentUser.email)) {
          state.profile.email = (document.getElementById("cfg-profile-email")?.value || "").trim();
        }

        const keys = ["estudos", "idiomas", "leitura", "jogos", "exercicios"];
        let dailySum = 0;
        keys.forEach((k) => {
          const val = Math.max(0, Number(document.getElementById(`cfg-goal-daily-${k}`)?.value) || 0);
          state.dailyGoals[k] = val;
          dailySum += val;
        });

        state.dailyGoalMinutes = Math.max(5, dailySum);
        state.weeklyStudyGoalMinutes = Math.max(15, (state.dailyGoals.estudos || 0) * 7);
        if (!state.reading) state.reading = createDefaultState().reading;
        state.reading.weeklyGoalMinutes = Math.max(15, (state.dailyGoals.leitura || 0) * 7);
        if (state.languages && Array.isArray(state.languages.profiles)) {
          const langWk = Math.max(15, (state.dailyGoals.idiomas || 0) * 7);
          state.languages.profiles.forEach((p) => {
            p.weeklyGoalMinutes = langWk;
          });
        }

        scheduleSave();
        renderProfileGoalsForm();
        renderHeaderAndDashboard();
        renderReading();
        renderLanguagesView();
        showToast("Perfil e metas automáticas atualizados!");
      });
    }

    // Live preview for age, BMI and weekly auto-calculated goals
    ["cfg-birth-date", "cfg-height-cm", "cfg-weight-kg"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", updateProfileVitalsBadges);
    });
    ["estudos", "idiomas", "leitura", "jogos", "exercicios"].forEach((k) => {
      const el = document.getElementById(`cfg-goal-daily-${k}`);
      if (el) el.addEventListener("input", updateAutoGoalsPreview);
    });

    // Profile Avatar Upload & Remove
    const profileAvatarInput = document.getElementById("profile-avatar-input");
    if (profileAvatarInput) {
      profileAvatarInput.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const lbl = document.getElementById("profile-avatar-upload-label");
        if (lbl) lbl.textContent = "Enviando...";
        try {
          const prevPath = state.profile && state.profile.avatarStoragePath;
          const prevBucket = (state.profile && state.profile.avatarBucket) || "rebrain-media";
          const up = await uploadMediaImage(file, "profile");
          if (!state.profile) state.profile = createDefaultState().profile;
          state.profile.avatarUrl = up.url || "";
          state.profile.avatarStoragePath = up.storagePath || "";
          state.profile.avatarBucket = up.bucket || "rebrain-media";
          if (prevPath && prevPath !== up.storagePath) {
            deleteStorageFile(prevPath, prevBucket);
          }
          scheduleSave();
          renderProfileAvatarUI();
          showToast("Foto de perfil atualizada ✓");
        } catch (err) {
          showToast("Não foi possível atualizar a foto: " + (err.message || err));
        } finally {
          if (lbl) lbl.textContent = "Atualizar foto";
          profileAvatarInput.value = "";
        }
      });
    }
    const profileAvatarRemoveBtn = document.getElementById("profile-avatar-remove-btn");
    if (profileAvatarRemoveBtn) {
      profileAvatarRemoveBtn.addEventListener("click", () => {
        if (!state.profile) state.profile = createDefaultState().profile;
        if (state.profile.avatarStoragePath) {
          deleteStorageFile(state.profile.avatarStoragePath, state.profile.avatarBucket || "rebrain-media");
        }
        state.profile.avatarUrl = "";
        state.profile.avatarStoragePath = "";
        scheduleSave();
        renderProfileAvatarUI();
        showToast("Foto de perfil removida.");
      });
    }

    // Change / Set Account Password (Supabase Auth)
    const togglePwdBtn = document.getElementById("toggle-change-password-btn");
    const pwdForm = document.getElementById("cfg-password-form");
    if (togglePwdBtn && pwdForm) {
      togglePwdBtn.addEventListener("click", () => {
        pwdForm.hidden = !pwdForm.hidden;
        if (!pwdForm.hidden) document.getElementById("cfg-new-password")?.focus();
      });
    }
    if (pwdForm) {
      pwdForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const p1 = document.getElementById("cfg-new-password")?.value || "";
        const p2 = document.getElementById("cfg-confirm-password")?.value || "";
        const msgEl = document.getElementById("cfg-password-msg");
        const setMsg = (txt) => {
          if (!msgEl) return;
          msgEl.textContent = txt;
          msgEl.hidden = !txt;
        };
        if (p1.length < 6) {
          setMsg("A senha precisa ter pelo menos 6 caracteres.");
          return;
        }
        if (p1 !== p2) {
          setMsg("As duas senhas não conferem.");
          return;
        }
        if (!supabaseClient || !currentUser) {
          setMsg("Conecte sua conta na nuvem (versão web) para alterar a senha de login.");
          return;
        }
        setMsg("Atualizando senha...");
        try {
          const { error } = await supabaseClient.auth.updateUser({ password: p1 });
          if (error) {
            setMsg("Erro ao atualizar senha: " + error.message);
          } else {
            document.getElementById("cfg-new-password").value = "";
            document.getElementById("cfg-confirm-password").value = "";
            setMsg("Senha atualizada com sucesso ✓");
            showToast("Senha da conta atualizada ✓");
          }
        } catch (err) {
          setMsg("Erro ao atualizar senha: " + (err.message || err));
        }
      });
    }

    // Emotion Board Month Navigation
    const emoPrev = document.getElementById("emotion-prev-month");
    const emoNext = document.getElementById("emotion-next-month");
    if (emoPrev) {
      emoPrev.addEventListener("click", () => {
        emotionViewMonth--;
        if (emotionViewMonth < 0) {
          emotionViewMonth = 11;
          emotionViewYear--;
        }
        renderEmotionBoard();
      });
    }
    if (emoNext) {
      emoNext.addEventListener("click", () => {
        emotionViewMonth++;
        if (emotionViewMonth > 11) {
          emotionViewMonth = 0;
          emotionViewYear++;
        }
        renderEmotionBoard();
      });
    }

    // Add Current-Year Goal (with automatic habit detection + optional new habit creation!)
    const toggleAddYgBtn = document.getElementById("toggle-add-year-goal-btn");
    const addYgForm = document.getElementById("profile-add-year-goal-form");
    const ygCancelBtn = document.getElementById("yg-new-cancel");
    const ygTitleInp = document.getElementById("yg-new-title");
    const ygSourceSel = document.getElementById("yg-new-source");
    const ygMatchHint = document.getElementById("yg-habit-match-hint");
    const ygNewHabitWrap = document.getElementById("yg-new-habit-wrap");
    const ygNewHabitName = document.getElementById("yg-new-habit-name");

    if (toggleAddYgBtn && addYgForm) {
      toggleAddYgBtn.addEventListener("click", () => {
        addYgForm.hidden = !addYgForm.hidden;
        if (!addYgForm.hidden) {
          populateYearlyGoalSourceOptions(ygSourceSel, "manual");
          if (ygNewHabitWrap) ygNewHabitWrap.hidden = true;
          if (ygMatchHint) ygMatchHint.hidden = true;
          ygTitleInp?.focus();
        }
      });
    }
    if (ygCancelBtn && addYgForm) {
      ygCancelBtn.addEventListener("click", () => {
        addYgForm.hidden = true;
      });
    }
    if (ygSourceSel && ygNewHabitWrap) {
      ygSourceSel.addEventListener("change", () => {
        ygNewHabitWrap.hidden = ygSourceSel.value !== "__new_habit__";
        if (!ygNewHabitWrap.hidden && ygNewHabitName) {
          if (!ygNewHabitName.value && ygTitleInp?.value) ygNewHabitName.value = ygTitleInp.value.trim();
          ygNewHabitName.focus();
        }
      });
    }
    if (ygTitleInp && ygSourceSel) {
      ygTitleInp.addEventListener("input", () => {
        const match = detectMatchingHabitForGoal(ygTitleInp.value);
        if (match && match.habit) {
          ygSourceSel.value = `habit:${match.habit.id}`;
          if (ygNewHabitWrap) ygNewHabitWrap.hidden = true;
          if (ygMatchHint) {
            ygMatchHint.textContent = `✓ Hábito compatível encontrado e pré-vinculado: "${match.habit.name}" (cada dia feito soma nesta meta!). Você pode trocar ao lado se preferir.`;
            ygMatchHint.hidden = false;
          }
        } else if (ygMatchHint) {
          ygMatchHint.hidden = true;
        }
      });
    }
    if (addYgForm) {
      addYgForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const title = (ygTitleInp?.value || "").trim();
        if (!title) return;
        let metricVal = (ygSourceSel && ygSourceSel.value) || "manual";
        const target = Math.max(1, Number(document.getElementById("yg-new-target")?.value) || 30);

        if (metricVal === "__new_habit__") {
          const hName = (ygNewHabitName?.value || "").trim() || title;
          if (!state.habits || !Array.isArray(state.habits.items)) state.habits = createDefaultState().habits;
          const newHabit = {
            id: "h_custom_" + uid(),
            name: hName,
            icon: "flag",
            autoKey: null,
            nav: null,
            custom: true
          };
          state.habits.items.push(newHabit);
          metricVal = `habit:${newHabit.id}`;
          renderHabits();
          showToast(`Novo hábito "${hName}" criado na tela de Hábitos e vinculado à meta!`);
        } else {
          showToast(`Meta "${title}" adicionada ✓`);
        }

        if (!state.yearlyGoals) state.yearlyGoals = createDefaultState().yearlyGoals;
        if (!Array.isArray(state.yearlyGoals.current)) state.yearlyGoals.current = [];
        state.yearlyGoals.current.push({
          id: "yg_" + uid(),
          title,
          metric: metricVal,
          target,
          currentValue: 0,
          done: false
        });
        ygTitleInp.value = "";
        if (ygNewHabitName) ygNewHabitName.value = "";
        if (ygMatchHint) ygMatchHint.hidden = true;
        if (ygNewHabitWrap) ygNewHabitWrap.hidden = true;
        addYgForm.hidden = true;
        scheduleSave();
        renderYearlyGoals();
      });
    }

    // Add Next-Year Goal
    const nextYearForm = document.getElementById("profile-next-year-form");
    if (nextYearForm) {
      nextYearForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const inp = document.getElementById("profile-next-year-input");
        const title = (inp?.value || "").trim();
        if (!title) return;
        if (!state.yearlyGoals) state.yearlyGoals = createDefaultState().yearlyGoals;
        if (!Array.isArray(state.yearlyGoals.nextYear)) state.yearlyGoals.nextYear = [];
        state.yearlyGoals.nextYear.push({ id: "nyg_" + uid(), title, done: false });
        inp.value = "";
        scheduleSave();
        renderYearlyGoals();
        showToast("Meta futura adicionada ✓");
      });
    }

    // Journal Custom Calendar Popover & Custom Mood Creation
    const jDateTrigger = document.getElementById("journal-date-trigger");
    const jCalPop = document.getElementById("journal-cal-popover");
    const jCalPrev = document.getElementById("journal-cal-prev");
    const jCalNext = document.getElementById("journal-cal-next");
    const jCalToday = document.getElementById("journal-cal-today");
    if (jDateTrigger && jCalPop) {
      jDateTrigger.addEventListener("click", (e) => {
        e.stopPropagation();
        jCalPop.hidden = !jCalPop.hidden;
        if (!jCalPop.hidden) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(activeJournalDate)) {
            const [yy, mm] = activeJournalDate.split("-").map(Number);
            journalCalYear = yy;
            journalCalMonth = mm - 1;
          }
          renderJournalCalendarPopover();
        }
      });
      document.addEventListener("click", (e) => {
        if (!jCalPop.hidden && !jCalPop.contains(e.target) && !jDateTrigger.contains(e.target)) {
          jCalPop.hidden = true;
        }
      });
    }
    if (jCalPrev) {
      jCalPrev.addEventListener("click", (e) => {
        e.stopPropagation();
        journalCalMonth--;
        if (journalCalMonth < 0) {
          journalCalMonth = 11;
          journalCalYear--;
        }
        renderJournalCalendarPopover();
      });
    }
    if (jCalNext) {
      jCalNext.addEventListener("click", (e) => {
        e.stopPropagation();
        journalCalMonth++;
        if (journalCalMonth > 11) {
          journalCalMonth = 0;
          journalCalYear++;
        }
        renderJournalCalendarPopover();
      });
    }
    if (jCalToday) {
      jCalToday.addEventListener("click", (e) => {
        e.stopPropagation();
        activeJournalDate = todayKey();
        if (jCalPop) jCalPop.hidden = true;
        renderJournal();
      });
    }

    const jAddMoodBtn = document.getElementById("journal-add-mood-btn");
    const jAddMoodForm = document.getElementById("journal-add-mood-form");
    if (jAddMoodBtn && jAddMoodForm) {
      jAddMoodBtn.addEventListener("click", () => {
        jAddMoodForm.hidden = !jAddMoodForm.hidden;
        if (!jAddMoodForm.hidden) document.getElementById("journal-new-mood-label")?.focus();
      });
    }
    if (jAddMoodForm) {
      jAddMoodForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const emojiEl = document.getElementById("journal-new-mood-emoji");
        const labelEl = document.getElementById("journal-new-mood-label");
        const label = (labelEl?.value || "").trim();
        const emoji = (emojiEl?.value || "").trim() || "💫";
        if (!label) return;
        if (!state.journal) state.journal = { entries: {}, customMoods: [] };
        if (!Array.isArray(state.journal.customMoods)) state.journal.customMoods = [];
        const newMood = { id: "cm_" + uid(), label, emoji };
        state.journal.customMoods.push(newMood);
        // Also select it immediately on today's/active entry
        const cur = state.journal.entries[activeJournalDate] || { title: "", body: "", highlight: "", mood: "", moods: [] };
        const list = getEntryMoodIds(cur);
        list.push(newMood.id);
        cur.moods = list;
        cur.mood = list[0] || "";
        cur.updatedAt = new Date().toISOString();
        state.journal.entries[activeJournalDate] = cur;
        emojiEl.value = "";
        labelEl.value = "";
        jAddMoodForm.hidden = true;
        scheduleSave();
        renderJournal();
        renderEmotionBoard();
        showToast(`Emoção "${emoji} ${label}" adicionada!`);
      });
    }

    // Studio mode buttons & customizable categories + study materials (apostilas)
    document.querySelectorAll(".studio-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.studio.mode = btn.dataset.studioMode;
        scheduleSave();
        renderStudio();
      });
    });

    document.getElementById("cat-all-btn").addEventListener("click", () => {
      state.studio.selectedCategories = [];
      state.studio.selectedGroup = "all";
      scheduleSave();
      renderStudio();
    });

    const toggleAddCatBtn = document.getElementById("studio-toggle-add-cat-btn");
    const addCatForm = document.getElementById("add-studio-cat-form");
    const manageCatsBtn = document.getElementById("studio-manage-cats-btn");
    const restoreCatsBtn = document.getElementById("studio-restore-cats-btn");

    if (toggleAddCatBtn && addCatForm) {
      toggleAddCatBtn.addEventListener("click", () => {
        addCatForm.hidden = !addCatForm.hidden;
        if (!addCatForm.hidden) document.getElementById("new-studio-cat-name")?.focus();
      });
    }
    if (addCatForm) {
      addCatForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const nameEl = document.getElementById("new-studio-cat-name");
        const topicsEl = document.getElementById("new-studio-cat-topics");
        const name = (nameEl?.value || "").trim();
        if (!name) return;
        const rawTopics = (topicsEl?.value || "")
          .split(/[;\n]+/)
          .map((x) => x.trim())
          .filter(Boolean);
        const topics = rawTopics.length ? rawTopics : [name];
        if (!Array.isArray(state.studio.customCategories)) state.studio.customCategories = [];
        const newCat = { id: "ucat_" + uid(), name, icon: "bookmark", topics };
        state.studio.customCategories.push(newCat);
        nameEl.value = "";
        topicsEl.value = "";
        addCatForm.hidden = true;
        scheduleSave();
        renderStudio();
        showToast(`Área "${name}" criada com ${topics.length} tema(s)!`);
      });
    }
    if (manageCatsBtn) {
      manageCatsBtn.addEventListener("click", () => {
        studioManageCatsMode = !studioManageCatsMode;
        renderStudio();
      });
    }
    if (restoreCatsBtn) {
      restoreCatsBtn.addEventListener("click", () => {
        state.studio.hiddenCategories = [];
        studioManageCatsMode = false;
        scheduleSave();
        renderStudio();
        showToast("Áreas padrão restauradas ✓");
      });
    }

    // Apostilas & Materiais de Apoio (upload PDF/TXT/MD/DOC/imagem ou salvar link)
    const matFileInput = document.getElementById("custom-material-file");
    if (matFileInput) {
      matFileInput.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const lbl = document.getElementById("custom-material-upload-label");
        if (lbl) lbl.textContent = "Enviando...";
        try {
          let url = "";
          let storagePath = "";
          const bucket = "rebrain-media";
          if (runtimeMode === "vercel" && supabaseClient && currentUser) {
            const ext = (file.name.split(".").pop() || "pdf").toLowerCase().replace(/[^a-z0-9]/g, "") || "pdf";
            const path = `${currentUser.id}/materials/${Date.now()}_${uid()}.${ext}`;
            const { error } = await supabaseClient.storage
              .from(bucket)
              .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
            if (error) throw error;
            const { data } = await supabaseClient.storage.from(bucket).createSignedUrl(path, 60 * 60 * 12);
            url = (data && data.signedUrl) || "";
            storagePath = path;
          } else {
            if (file.size > 3 * 1024 * 1024) {
              throw new Error("No modo local sem nuvem, use arquivos até 3 MB ou salve o link.");
            }
            url = await new Promise((resolve, reject) => {
              const r = new FileReader();
              r.onload = () => resolve(String(r.result || ""));
              r.onerror = reject;
              r.readAsDataURL(file);
            });
          }
          const extBadge = (file.name.split(".").pop() || "ARQ").toUpperCase().slice(0, 5);
          if (!Array.isArray(state.studio.materials)) state.studio.materials = [];
          state.studio.materials.unshift({
            id: "mat_" + uid(),
            title: file.name,
            url,
            storagePath,
            bucket,
            kind: "file",
            badge: extBadge
          });
          scheduleSave();
          renderStudioMaterials();
          showToast(`Apostila "${file.name}" anexada ✓`);
        } catch (err) {
          showToast("Não foi possível anexar: " + (err.message || err));
        } finally {
          if (lbl) lbl.textContent = "Anexar apostila";
          matFileInput.value = "";
        }
      });
    }
    const matLinkForm = document.getElementById("custom-material-link-form");
    if (matLinkForm) {
      matLinkForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const tEl = document.getElementById("custom-material-title");
        const uEl = document.getElementById("custom-material-url");
        const url = (uEl?.value || "").trim();
        if (!url) return;
        const title = (tEl?.value || "").trim() || url.replace(/^https?:\/\//, "").slice(0, 45);
        if (!Array.isArray(state.studio.materials)) state.studio.materials = [];
        state.studio.materials.unshift({
          id: "mat_" + uid(),
          title,
          url,
          kind: "link",
          badge: "Link"
        });
        tEl.value = "";
        uEl.value = "";
        scheduleSave();
        renderStudioMaterials();
        showToast("Material de estudo salvo ✓");
      });
    }

    document.getElementById("custom-topic-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = document.getElementById("custom-topic-input");
      const val = inp.value.trim();
      if (!val) return;
      state.studio.customTopics.push(val);
      inp.value = "";
      scheduleSave();
      renderStudio();
    });

    document.getElementById("toggle-custom-compact").addEventListener("click", () => {
      state.studio.customCompact = !state.studio.customCompact;
      scheduleSave();
      renderStudio();
    });

    document.getElementById("spin-topic-btn").addEventListener("click", spinTopic);
    document.getElementById("start-research-btn").addEventListener("click", () => openSessionModal("research"));
    document.getElementById("start-speak-btn").addEventListener("click", () => openSessionModal("speak"));

    document.getElementById("save-pauta-btn").addEventListener("click", () => {
      const cur = state.studio.currentTopic;
      if (!cur) { showToast("Gire um tema antes de salvar."); return; }
      if (!state.studio.savedPautas.some((p) => p.title === cur.title)) {
        state.studio.savedPautas.unshift({ id: uid(), title: cur.title, category: cur.category });
        scheduleSave();
        renderStudio();
        showToast("Pauta salva!");
      }
    });

    document.getElementById("open-topic-notebook-btn").addEventListener("click", () => {
      const cur = state.studio.currentTopic;
      if (!cur) { showToast("Gire um tema primeiro."); return; }
      openOrCreateNotebookForTopic(cur.title, cur.category, "tema");
    });

    // Timer settings modal
    const openTimerSettings = () => {
      document.getElementById("slider-speak-min").value = state.studio.speakMinutes || 1;
      document.getElementById("slider-speak-val").textContent = `${state.studio.speakMinutes || 1} min`;
      document.getElementById("slider-research-min").value = state.studio.researchMinutes || 10;
      document.getElementById("slider-research-val").textContent = `${state.studio.researchMinutes || 10} min`;
      document.getElementById("checkbox-mute-sounds").checked = !!state.studio.muteSounds;
      document.getElementById("timer-settings-modal").hidden = false;
    };
    document.getElementById("open-timer-settings-btn").addEventListener("click", openTimerSettings);
    document.getElementById("close-timer-settings-btn").addEventListener("click", () => (document.getElementById("timer-settings-modal").hidden = true));
    document.getElementById("done-timer-settings-btn").addEventListener("click", () => {
      document.getElementById("timer-settings-modal").hidden = true;
      scheduleSave();
      renderStudio();
    });
    document.getElementById("slider-speak-min").addEventListener("input", (e) => {
      state.studio.speakMinutes = Number(e.target.value);
      document.getElementById("slider-speak-val").textContent = `${e.target.value} min`;
    });
    document.getElementById("slider-research-min").addEventListener("input", (e) => {
      state.studio.researchMinutes = Number(e.target.value);
      document.getElementById("slider-research-val").textContent = `${e.target.value} min`;
    });
    document.getElementById("checkbox-mute-sounds").addEventListener("change", (e) => {
      state.studio.muteSounds = e.target.checked;
    });

    // Session modal events
    document.getElementById("modal-close-btn").addEventListener("click", () => closeSessionModal(false));
    document.getElementById("modal-primary-action").addEventListener("click", () => {
      if (modalState.phase === "research") setModalPhase("ready");
      else if (modalState.phase === "ready") setModalPhase("speak");
      else closeSessionModal(true);
    });
    document.getElementById("modal-secondary-action").addEventListener("click", () => {
      modalState.paused = !modalState.paused;
      document.getElementById("modal-secondary-action").textContent = modalState.paused ? "Retomar" : "Pausar";
    });
    document.getElementById("modal-record-toggle").addEventListener("click", () => toggleVoiceRecording("modal"));
    document.getElementById("modal-scratchpad").addEventListener("input", (e) => {
      const nb = state.notebooks.find((n) => n.id === modalState.notebookId);
      if (nb) {
        nb.notes = e.target.value;
        scheduleSave();
      }
    });
    document.getElementById("modal-quick-link-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = document.getElementById("modal-quick-link-url");
      const url = inp.value.trim();
      if (!url) return;
      const nb = state.notebooks.find((n) => n.id === modalState.notebookId);
      if (nb) {
        nb.links = nb.links || [];
        let title = url;
        try { title = new URL(url).hostname.replace("www.", ""); } catch {}
        nb.links.unshift({ id: uid(), url, title, kind: "Pesquisa" });
        inp.value = "";
        scheduleSave();
        renderModalQuickLinks(nb);
      }
    });

    // Notebooks events
    const createBlankNotebook = (type = "tema", category = "Filosofia") => {
      const nb = {
        id: uid(),
        title: type === "idioma" ? "Novo caderno de idioma" : "Novo caderno de estudo",
        category,
        type,
        status: "em-estudo",
        updatedAt: new Date().toISOString(),
        notes: "",
        aiSummary: "",
        links: [],
        recordings: []
      };
      state.notebooks.unshift(nb);
      activeNotebookId = nb.id;
      scheduleSave();
      navigateTo("cadernos");
      renderNotebooksView();
      document.getElementById("nb-title-input").focus();
    };
    document.getElementById("new-notebook-btn").addEventListener("click", () => createBlankNotebook("tema", "Geral"));
    document.getElementById("empty-new-notebook-btn").addEventListener("click", () => createBlankNotebook("tema", "História da Humanidade"));
    document.getElementById("new-lang-notebook-btn").addEventListener("click", () => {
      const lang = getActiveLanguage();
      createBlankNotebook("idioma", lang.name);
    });

    document.getElementById("notebook-search").addEventListener("input", renderNotebooksView);
    document.querySelectorAll(".nb-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        notebookFilter = btn.dataset.nbFilter;
        renderNotebooksView();
      });
    });

    const updateActiveNb = (fn) => {
      const nb = state.notebooks.find((n) => n.id === activeNotebookId);
      if (!nb) return;
      fn(nb);
      nb.updatedAt = new Date().toISOString();
      scheduleSave();
    };

    document.getElementById("nb-title-input").addEventListener("input", (e) => {
      updateActiveNb((nb) => (nb.title = e.target.value));
      renderNotebooksView();
    });
    document.getElementById("nb-type-select").addEventListener("change", (e) => {
      updateActiveNb((nb) => (nb.type = e.target.value));
      renderNotebooksView();
    });
    document.getElementById("nb-category-input").addEventListener("input", (e) => {
      updateActiveNb((nb) => (nb.category = e.target.value));
    });
    document.getElementById("nb-status-select").addEventListener("change", (e) => {
      updateActiveNb((nb) => (nb.status = e.target.value));
    });
    document.getElementById("nb-notes-textarea").addEventListener("input", (e) => {
      updateActiveNb((nb) => (nb.notes = e.target.value));
    });

    document.getElementById("nb-preview-toggle").addEventListener("click", () => {
      const ta = document.getElementById("nb-notes-textarea");
      const pv = document.getElementById("nb-notes-preview");
      const btn = document.getElementById("nb-preview-toggle");
      const showingPreview = !pv.hidden;
      if (showingPreview) {
        pv.hidden = true;
        ta.hidden = false;
        btn.textContent = "Visualizar formatado";
      } else {
        pv.innerHTML = renderSimpleMarkdown(ta.value);
        pv.hidden = false;
        ta.hidden = true;
        btn.textContent = "Voltar a editar";
      }
    });

    document.getElementById("nb-delete-btn").addEventListener("click", () => {
      if (!activeNotebookId) return;
      const nbToDel = state.notebooks.find((n) => n.id === activeNotebookId);
      if (nbToDel) {
        const toClean = [
          ...(nbToDel.recordings || []).map((r) => ({ storagePath: r.storagePath, bucket: "rebrain-audio" })),
          ...(nbToDel.images || []).map((im) => ({ storagePath: im.storagePath, bucket: im.bucket || "rebrain-media" }))
        ];
        deleteStorageFilesByBucket(toClean);
      }
      state.notebooks = state.notebooks.filter((n) => n.id !== activeNotebookId);
      activeNotebookId = state.notebooks[0]?.id || null;
      scheduleSave();
      renderNotebooksView();
      renderHeaderAndDashboard();
      showToast("Caderno e arquivos associados removidos.");
    });

    document.getElementById("nb-export-md-btn").addEventListener("click", () => {
      const nb = state.notebooks.find((n) => n.id === activeNotebookId);
      if (!nb) return;
      const md = `# ${nb.title}\n\n**Categoria:** ${nb.category}\n\n${nb.aiSummary ? `## Síntese IA\n\n${nb.aiSummary}\n\n` : ""}## Anotações\n\n${nb.notes || ""}\n`;
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${(nb.title || "caderno").toLowerCase().replace(/\s+/g, "-")}.md`;
      a.click();
    });

    document.getElementById("nb-add-link-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const url = document.getElementById("nb-link-url").value.trim();
      const title = document.getElementById("nb-link-title").value.trim();
      const kind = document.getElementById("nb-link-kind").value;
      if (!url) return;
      updateActiveNb((nb) => {
        nb.links = nb.links || [];
        nb.links.unshift({ id: uid(), url, title: title || url, kind });
      });
      document.getElementById("nb-link-url").value = "";
      document.getElementById("nb-link-title").value = "";
      renderNotebookEditor();
      completeHabitAuto("caderno", `Link salvo: ${title || url}`);
    });

    const nbImgInput = document.getElementById("nb-image-file-input");
    if (nbImgInput) {
      nbImgInput.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        const nb = state.notebooks.find((n) => n.id === activeNotebookId);
        if (!file || !nb) return;
        const lbl = document.getElementById("nb-image-upload-label");
        if (lbl) lbl.textContent = "Enviando...";
        try {
          const uploaded = await uploadMediaImage(file, "notebooks");
          nb.images = nb.images || [];
          nb.images.unshift({
            id: uid(),
            name: file.name,
            url: uploaded.url,
            storagePath: uploaded.storagePath,
            bucket: uploaded.bucket,
            createdAt: new Date().toISOString()
          });
          nb.updatedAt = new Date().toISOString();
          scheduleSave();
          renderNotebookEditor();
          completeHabitAuto("caderno", `Imagem anexada em "${nb.title}"`);
          showToast("Imagem salva no caderno!");
        } catch {
          showToast("Não foi possível enviar a imagem.");
        } finally {
          if (lbl) lbl.textContent = "Adicionar imagem";
          nbImgInput.value = "";
        }
      });
    }

    document.getElementById("nb-record-btn").addEventListener("click", () => toggleVoiceRecording("notebook"));
    document.getElementById("nb-enhance-ai-btn").addEventListener("click", () => {
      const nb = state.notebooks.find((n) => n.id === activeNotebookId);
      if (nb) enhanceNotebookWithAI(nb);
    });
    document.getElementById("nb-ai-copy-to-notes").addEventListener("click", () => {
      const nb = state.notebooks.find((n) => n.id === activeNotebookId);
      if (nb && nb.aiSummary) {
        nb.notes = (nb.notes ? nb.notes + "\n\n---\n\n" : "") + nb.aiSummary;
        scheduleSave();
        renderNotebookEditor();
        showToast("Síntese copiada para suas anotações!");
      }
    });

    // Journal events
    const jShuffle = document.getElementById("journal-shuffle-prompt-btn");
    if (jShuffle) {
      jShuffle.addEventListener("click", () => {
        journalPromptOffset++;
        const el = document.getElementById("journal-daily-prompt");
        if (el) el.textContent = getDailyJournalPrompt(journalPromptOffset);
      });
    }
    const jUse = document.getElementById("journal-use-prompt-btn");
    if (jUse) {
      jUse.addEventListener("click", () => {
        const prompt = getDailyJournalPrompt(journalPromptOffset);
        const ta = document.getElementById("journal-body-textarea");
        if (!ta) return;
        const prefix = ta.value.trim() ? ta.value.trim() + "\n\n" : "";
        ta.value = `${prefix}✦ ${prompt}\n`;
        ta.focus();
        saveJournalEntry(false);
      });
    }
    const jInsertWeekly = document.getElementById("journal-insert-weekly-btn");
    if (jInsertWeekly) {
      jInsertWeekly.addEventListener("click", () => {
        const ta = document.getElementById("journal-body-textarea");
        if (!ta) return;
        const data = computeWeeklyHabitsOverview();
        const summaryText = buildWeeklyDiaryText(data);
        const prefix = ta.value.trim() ? ta.value.trim() + "\n\n" : "";
        ta.value = prefix + summaryText;
        const titleInp = document.getElementById("journal-title-input");
        if (titleInp && !titleInp.value.trim()) {
          titleInp.value = "Fechamento da Semana · Hábitos";
        }
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
        saveJournalEntry(true);
        showToast("Overview semanal inserido no seu diário!");
      });
    }
    const jToggleWeekly = document.getElementById("journal-toggle-weekly-btn");
    if (jToggleWeekly) {
      jToggleWeekly.addEventListener("click", () => {
        const bodyEl = document.getElementById("journal-weekly-review-body");
        journalWeeklyExpanded = bodyEl ? bodyEl.hidden : true;
        renderJournalWeeklyReview();
      });
    }

    // Skip / "Não feito" Justification Modal events
    const skipModalEl = document.getElementById("skip-reason-modal");
    const closeSkipModalBtn = document.getElementById("close-skip-reason-modal-btn");
    if (closeSkipModalBtn && skipModalEl) {
      closeSkipModalBtn.addEventListener("click", () => {
        skipModalEl.hidden = true;
        activeSkipContext = null;
      });
    }
    const skipFormEl = document.getElementById("skip-reason-form");
    if (skipFormEl) {
      skipFormEl.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = document.getElementById("skip-reason-input")?.value || "";
        saveSkipReasonFromModal(val);
      });
    }
    const skipRemoveBtn = document.getElementById("skip-reason-remove-btn");
    if (skipRemoveBtn) {
      skipRemoveBtn.addEventListener("click", removeSkipStatusFromModal);
    }
    const skipMarkDoneBtn = document.getElementById("skip-reason-mark-done-btn");
    if (skipMarkDoneBtn) {
      skipMarkDoneBtn.addEventListener("click", markDoneFromSkipModal);
    }
    const jToday = document.getElementById("journal-today-btn");
    if (jToday) {
      jToday.addEventListener("click", () => {
        activeJournalDate = todayKey();
        renderJournal();
      });
    }
    const jDate = document.getElementById("journal-date-input");
    if (jDate) {
      jDate.addEventListener("change", () => {
        if (jDate.value) {
          activeJournalDate = jDate.value;
          renderJournal();
        }
      });
    }
    const jSearch = document.getElementById("journal-search");
    if (jSearch) jSearch.addEventListener("input", renderJournal);

    ["journal-title-input", "journal-body-textarea", "journal-highlight-input"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", () => saveJournalEntry(false));
    });
    const jSaveBtn = document.getElementById("journal-save-btn");
    if (jSaveBtn) jSaveBtn.addEventListener("click", () => saveJournalEntry(true));

    const jRecBtn = document.getElementById("journal-record-btn");
    if (jRecBtn) jRecBtn.addEventListener("click", () => toggleVoiceRecording("journal"));

    const jDelBtn = document.getElementById("journal-delete-btn");
    if (jDelBtn) {
      jDelBtn.addEventListener("click", () => {
        if (state.journal && state.journal.entries && state.journal.entries[activeJournalDate]) {
          delete state.journal.entries[activeJournalDate];
          scheduleSave();
          renderJournal();
          showToast("Entrada do diário removida.");
        }
      });
    }

    const jNextQuote = document.getElementById("journal-next-quote-btn");
    if (jNextQuote) {
      jNextQuote.addEventListener("click", () => {
        journalQuoteOffset++;
        renderJournalQuote();
      });
    }
    const jCopyQuote = document.getElementById("journal-copy-quote-btn");
    if (jCopyQuote) {
      jCopyQuote.addEventListener("click", () => {
        const q = getDailyQuote(journalQuoteOffset);
        const ta = document.getElementById("journal-body-textarea");
        if (!ta) return;
        const prefix = ta.value.trim() ? ta.value.trim() + "\n\n" : "";
        ta.value = `${prefix}"${q.text}" — ${q.author}\n`;
        ta.focus();
        saveJournalEntry(false);
        showToast("Frase adicionada ao seu diário!");
      });
    }

    // Bíblia & Devocional events
    const bibleFetchBtn = document.getElementById("bible-fetch-verse-btn");
    if (bibleFetchBtn) bibleFetchBtn.addEventListener("click", fetchBibleVerseAuto);
    const bibleRecBtn = document.getElementById("bible-record-btn");
    if (bibleRecBtn) bibleRecBtn.addEventListener("click", () => toggleVoiceRecording("bible"));

    const bibleForm = document.getElementById("bible-form");
    if (bibleForm) {
      bibleForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!state.bible || !Array.isArray(state.bible.entries)) {
          state.bible = { entries: [], weeklyMinutes: [0, 0, 0, 0, 0, 0, 0], sessions: [] };
        }
        const book = document.getElementById("bible-book-select")?.value || "Salmos";
        const date = document.getElementById("bible-date-input")?.value || todayKey();
        const chapter = (document.getElementById("bible-chapter-input")?.value || "").trim();
        const verse = (document.getElementById("bible-verse-input")?.value || "").trim();
        const highlight = (document.getElementById("bible-highlight-input")?.value || "").trim();
        const notes = (document.getElementById("bible-notes-input")?.value || "").trim();
        if (!chapter) return;

        // If Bible stopwatch has elapsed time, attach it cleanly to this devotional entry & reset stopwatch
        let durationMinutes = 0;
        if (bibleSwSec > 0) {
          durationMinutes = +(bibleSwSec / 60).toFixed(4);
          clearInterval(bibleSwInt);
          bibleSwInt = null;
          bibleSwSec = 0;
          closeStopwatchFocusOnly();
          syncBibleSwUI();
          if (!Array.isArray(state.bible.weeklyMinutes) || state.bible.weeklyMinutes.length !== 7) {
            state.bible.weeklyMinutes = [0, 0, 0, 0, 0, 0, 0];
          }
          if (!state.bible.minutesByDate || typeof state.bible.minutesByDate !== "object") state.bible.minutesByDate = {};
          addMinutesToDateMap(state.bible.minutesByDate, durationMinutes, date);
          syncWeeklyArrayFromDateMap(state.bible.weeklyMinutes, state.bible.minutesByDate);
        }

        state.bible.entries.unshift({
          id: "bib_" + uid(),
          book,
          date,
          chapter,
          verse,
          highlight,
          notes,
          durationMinutes,
          createdAt: new Date().toISOString()
        });

        document.getElementById("bible-chapter-input").value = "";
        document.getElementById("bible-verse-input").value = "";
        document.getElementById("bible-highlight-input").value = "";
        document.getElementById("bible-notes-input").value = "";

        const refLabel = `${book} ${chapter}${verse ? `:${verse}` : ""}`;
        scheduleSave();
        addXP(20, durationMinutes, `Bíblia · ${refLabel}`);
        renderBible();
        if (date === todayKey()) {
          completeHabitAuto("biblia", `Leitura bíblica: ${refLabel}`);
        }
        showToast(
          durationMinutes > 0
            ? `Devocional salvo (${refLabel} · ${formatMinutesExact(durationMinutes, true)})!`
            : `Devocional salvo (${refLabel})!`
        );
      });
    }
    const bibleSearch = document.getElementById("bible-search-input");
    if (bibleSearch) bibleSearch.addEventListener("input", renderBible);
    const bibleFilterDate = document.getElementById("bible-filter-date");
    if (bibleFilterDate) {
      bibleFilterDate.addEventListener("change", renderBible);
      bibleFilterDate.addEventListener("input", renderBible);
    }

    // Exercícios events
    const workoutForm = document.getElementById("workout-form");
    if (workoutForm) {
      workoutForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!state.workouts || !Array.isArray(state.workouts.entries)) state.workouts = { entries: [] };
        const type = (document.getElementById("workout-type-input")?.value || "").trim();
        const date = document.getElementById("workout-date-input")?.value || todayKey();
        const duration = Math.max(1, parseInt(document.getElementById("workout-duration-input")?.value || "30", 10) || 30);
        const intensity = document.getElementById("workout-intensity-select")?.value || "Moderada";
        const notes = (document.getElementById("workout-notes-input")?.value || "").trim();
        if (!type) return;

        state.workouts.entries.unshift({
          id: "wk_" + uid(),
          type,
          date,
          duration,
          intensity,
          notes,
          createdAt: new Date().toISOString()
        });

        document.getElementById("workout-type-input").value = "";
        document.getElementById("workout-notes-input").value = "";

        scheduleSave();
        addXP(30, duration);
        renderWorkouts();
        if (date === todayKey()) {
          completeHabitAuto("exercicio", `${type} (${duration} min)`);
        }
        showToast(`Exercício registrado: ${type}!`);
      });
    }

    // Skincare events
    const toggleSkincareLog = (period) => {
      if (!state.skincare) state.skincare = { products: [], logsByDate: {} };
      if (!state.skincare.logsByDate) state.skincare.logsByDate = {};
      const today = todayKey();
      const cur = state.skincare.logsByDate[today] || { manha: false, noite: false };
      cur[period] = !cur[period];
      state.skincare.logsByDate[today] = cur;
      const targetAutoKey = period === "noite" ? "skincare_pm" : "skincare_am";
      if (cur[period]) {
        addXP(15, 0);
        completeHabitAuto(targetAutoKey, period === "manha" ? "Skincare da manhã concluída" : "Skincare da noite concluída");
        showToast(period === "manha" ? "Rotina de skincare da manhã marcada ✓" : "Rotina de skincare da noite marcada ✓");
      } else {
        const hObj = state.habits && Array.isArray(state.habits.items) && state.habits.items.find((x) => x.autoKey === targetAutoKey);
        if (hObj && state.habits.completions && Array.isArray(state.habits.completions[today])) {
          state.habits.completions[today] = state.habits.completions[today].filter((id) => id !== hObj.id);
        }
        scheduleSave();
        renderHabits();
        renderRoutine();
        renderHomeWeeklyHabitsOverview();
        renderJournalWeeklyReview();
        if (gcalEventsCache.length) renderGcalEventsList();
        showToast(period === "manha" ? "Skincare da manhã desmarcada." : "Skincare da noite desmarcada.");
      }
      renderSkincare();
    };
    const skinManhaBtn = document.getElementById("skincare-done-manha");
    if (skinManhaBtn) skinManhaBtn.addEventListener("click", () => toggleSkincareLog("manha"));
    const skinNoiteBtn = document.getElementById("skincare-done-noite");
    if (skinNoiteBtn) skinNoiteBtn.addEventListener("click", () => toggleSkincareLog("noite"));

    document.querySelectorAll(".skin-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSkinTab = btn.dataset.skinTab || "all";
        renderSkincare();
      });
    });

    const skinImgFile = document.getElementById("skin-img-file");
    if (skinImgFile) {
      skinImgFile.addEventListener("change", async () => {
        const file = skinImgFile.files?.[0];
        if (!file) return;
        const lbl = document.getElementById("skin-upload-label");
        if (lbl) lbl.textContent = "Enviando...";
        try {
          pendingSkinUpload = await uploadMediaImage(file, "skincare");
          if (lbl) lbl.textContent = "Foto ✓";
          showToast("Foto do produto carregada!");
        } catch {
          pendingSkinUpload = null;
          if (lbl) lbl.textContent = "Foto";
          showToast("Não foi possível carregar a foto.");
        } finally {
          skinImgFile.value = "";
        }
      });
    }

    document.querySelectorAll(".skin-status-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSkinStatusTab = btn.dataset.skinStatusTab || "em_uso";
        const stSel = document.getElementById("skin-status-select");
        if (stSel && activeSkinStatusTab !== "all") {
          stSel.value = activeSkinStatusTab;
        }
        renderSkincare();
      });
    });

    const skinStepSel = document.getElementById("skin-step-select");
    const skinCustomWrap = document.getElementById("skin-custom-step-wrap");
    const skinCustomInput = document.getElementById("skin-custom-step-input");
    const skinCustomSaveBtn = document.getElementById("skin-custom-step-save-btn");
    const skinCustomCancelBtn = document.getElementById("skin-custom-step-cancel-btn");

    const addCustomSkinStepNow = () => {
      const val = (skinCustomInput?.value || "").trim();
      if (!val) {
        skinCustomInput?.focus();
        return;
      }
      if (!state.skincare) state.skincare = { products: [], logsByDate: {}, customSteps: [] };
      if (!Array.isArray(state.skincare.customSteps)) state.skincare.customSteps = [];
      const existingDefault = SKINCARE_STEP_ORDER.find((d) => d.toLowerCase() === val.toLowerCase());
      const existingCustom = state.skincare.customSteps.find((c) => c.toLowerCase() === val.toLowerCase());
      const finalStep = existingDefault || existingCustom || val;
      if (!existingDefault && !existingCustom) {
        state.skincare.customSteps.push(finalStep);
        scheduleSave();
      }
      syncSkincareStepSelect(finalStep);
      if (skinCustomInput) skinCustomInput.value = "";
      if (skinCustomWrap) skinCustomWrap.hidden = true;
      showToast(`Descrição "${finalStep}" selecionada!`);
    };

    if (skinStepSel) {
      skinStepSel.addEventListener("change", () => {
        if (skinStepSel.value === "__add_custom__") {
          skinStepSel.value = lastValidSkinStep || "Limpeza";
          if (skinCustomWrap) skinCustomWrap.hidden = false;
          setTimeout(() => skinCustomInput?.focus(), 30);
        } else {
          lastValidSkinStep = skinStepSel.value || "Limpeza";
        }
      });
    }
    if (skinCustomSaveBtn) skinCustomSaveBtn.addEventListener("click", addCustomSkinStepNow);
    if (skinCustomInput) {
      skinCustomInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          addCustomSkinStepNow();
        } else if (e.key === "Escape" && skinCustomWrap) {
          skinCustomWrap.hidden = true;
          skinCustomInput.value = "";
        }
      });
    }
    if (skinCustomCancelBtn) {
      skinCustomCancelBtn.addEventListener("click", () => {
        if (skinCustomWrap) skinCustomWrap.hidden = true;
        if (skinCustomInput) skinCustomInput.value = "";
      });
    }

    const skincareForm = document.getElementById("skincare-form");
    if (skincareForm) {
      skincareForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!state.skincare) state.skincare = { products: [], logsByDate: {}, customSteps: [] };
        if (!Array.isArray(state.skincare.products)) state.skincare.products = [];

        const name = (document.getElementById("skin-name-input")?.value || "").trim();
        const brand = (document.getElementById("skin-brand-input")?.value || "").trim();
        const status = document.getElementById("skin-status-select")?.value || "em_uso";
        const rawStep = document.getElementById("skin-step-select")?.value || "Limpeza";
        const step = rawStep === "__add_custom__" ? (lastValidSkinStep || "Limpeza") : rawStep;
        const timing = document.getElementById("skin-time-select")?.value || "manha";
        const composition = (document.getElementById("skin-composition-input")?.value || "").trim();
        const price = (document.getElementById("skin-price-input")?.value || "").trim();
        const manualUrl = (document.getElementById("skin-img-url")?.value || "").trim();
        const notes = (document.getElementById("skin-notes-input")?.value || "").trim();
        if (!name) return;

        const imageUrl = (pendingSkinUpload && pendingSkinUpload.url) || manualUrl || "";
        const storagePath = (pendingSkinUpload && pendingSkinUpload.storagePath) || null;
        const bucket = (pendingSkinUpload && pendingSkinUpload.bucket) || null;

        state.skincare.products.push({
          id: "skin_" + uid(),
          name,
          brand,
          status,
          step,
          timing,
          composition,
          price,
          imageUrl,
          storagePath,
          bucket,
          notes,
          createdAt: new Date().toISOString()
        });

        pendingSkinUpload = null;
        const lbl = document.getElementById("skin-upload-label");
        if (lbl) lbl.textContent = "Foto";
        document.getElementById("skin-name-input").value = "";
        document.getElementById("skin-brand-input").value = "";
        document.getElementById("skin-composition-input").value = "";
        const priceEl = document.getElementById("skin-price-input");
        if (priceEl) priceEl.value = "";
        document.getElementById("skin-img-url").value = "";
        document.getElementById("skin-notes-input").value = "";

        activeSkinStatusTab = status;
        scheduleSave();
        renderSkincare();
        const stMeta = SKINCARE_STATUS_META[status] || SKINCARE_STATUS_META.em_uso;
        showToast(`Produto "${name}" salvo em ${stMeta.emoji} ${stMeta.label}!`);
      });
    }

    // Hobbies events
    const toggleAddHobbyBtn = document.getElementById("toggle-add-hobby-btn");
    const addHobbyForm = document.getElementById("add-hobby-form");
    if (toggleAddHobbyBtn && addHobbyForm) {
      toggleAddHobbyBtn.addEventListener("click", () => {
        addHobbyForm.hidden = !addHobbyForm.hidden;
        if (!addHobbyForm.hidden) document.getElementById("new-hobby-name")?.focus();
      });
      addHobbyForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = (document.getElementById("new-hobby-name")?.value || "").trim();
        const icon = document.getElementById("new-hobby-icon")?.value || "palette";
        const note = (document.getElementById("new-hobby-note")?.value || "").trim();
        if (!name) return;
        const newId = "hobby_" + uid();
        state.hobbies.items.push({
          id: newId,
          name,
          icon,
          note: note || `Cadernos, áudios e registros de ${name}`,
          sessionsThisWeek: 0,
          minutes: 0
        });
        state.hobbies.activeHobbyId = newId;
        activeHobbyNotebookId = null;
        document.getElementById("new-hobby-name").value = "";
        document.getElementById("new-hobby-note").value = "";
        addHobbyForm.hidden = true;
        scheduleSave();
        renderHobbies();
        populateCategoryDatalist();
        showToast(`Hobby "${name}" adicionado!`);
      });
    }

    const hobbyLogBtn = document.getElementById("hobby-log-practice-btn");
    if (hobbyLogBtn) {
      hobbyLogBtn.addEventListener("click", () => {
        const hobby = getActiveHobby();
        hobby.sessionsThisWeek = (hobby.sessionsThisWeek || 0) + 1;
        hobby.minutes = (hobby.minutes || 0) + 15;
        addXP(25, 15);
        scheduleSave();
        renderHobbies();
        completeHabitAuto("hobby", `${hobby.name} (+15 min)`);
        showToast(`+15 min registrados em ${hobby.name}!`);
      });
    }

    const hobbyNewBtn = document.getElementById("hobby-new-entry-btn");
    const hobbyEmptyNewBtn = document.getElementById("hobby-empty-new-btn");
    if (hobbyNewBtn) hobbyNewBtn.addEventListener("click", createHobbyNotebook);
    if (hobbyEmptyNewBtn) hobbyEmptyNewBtn.addEventListener("click", createHobbyNotebook);

    const hobbySearch = document.getElementById("hobby-entries-search");
    if (hobbySearch) hobbySearch.addEventListener("input", renderHobbies);

    const bindHobbyField = (id, field) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("input", () => {
        const nb = (state.notebooks || []).find((n) => n.id === activeHobbyNotebookId);
        if (!nb) return;
        nb[field] = el.value;
        nb.updatedAt = new Date().toISOString();
        scheduleSave();
        if (field === "title" || field === "tag") renderHobbies();
        if (field === "notes" && nb.notes.trim().length >= 15) {
          completeHabitAuto("hobby", `${getActiveHobby().name}: notas em "${nb.title || "caderno"}"`);
        }
      });
    };
    bindHobbyField("hobby-entry-title", "title");
    bindHobbyField("hobby-entry-tag", "tag");
    bindHobbyField("hobby-entry-notes", "notes");

    const hobbyStatusSel = document.getElementById("hobby-entry-status");
    if (hobbyStatusSel) {
      hobbyStatusSel.addEventListener("change", () => {
        const nb = (state.notebooks || []).find((n) => n.id === activeHobbyNotebookId);
        if (!nb) return;
        nb.status = hobbyStatusSel.value;
        nb.updatedAt = new Date().toISOString();
        scheduleSave();
        renderNotebooksView();
      });
    }

    const hobbyDelEntryBtn = document.getElementById("hobby-entry-delete-btn");
    if (hobbyDelEntryBtn) {
      hobbyDelEntryBtn.addEventListener("click", () => {
        if (!activeHobbyNotebookId) return;
        state.notebooks = state.notebooks.filter((n) => n.id !== activeHobbyNotebookId);
        activeHobbyNotebookId = null;
        scheduleSave();
        renderHobbies();
        renderNotebooksView();
        renderHeaderAndDashboard();
        showToast("Caderno de hobby removido.");
      });
    }

    const hobbyPreviewToggle = document.getElementById("hobby-preview-toggle");
    if (hobbyPreviewToggle) {
      hobbyPreviewToggle.addEventListener("click", () => {
        const ta = document.getElementById("hobby-entry-notes");
        const pv = document.getElementById("hobby-notes-preview");
        if (!ta || !pv) return;
        const showPreview = pv.hidden;
        pv.hidden = !showPreview;
        ta.hidden = showPreview;
        hobbyPreviewToggle.textContent = showPreview ? "Editar texto" : "Visualizar formatado";
        if (showPreview) pv.innerHTML = renderMarkdownSimple(ta.value || "");
      });
    }

    const hobbyRecBtn = document.getElementById("hobby-record-btn");
    if (hobbyRecBtn) hobbyRecBtn.addEventListener("click", () => toggleVoiceRecording("hobby"));

    const hobbyEnhanceBtn = document.getElementById("hobby-enhance-ai-btn");
    if (hobbyEnhanceBtn) {
      hobbyEnhanceBtn.addEventListener("click", () => {
        const nb = (state.notebooks || []).find((n) => n.id === activeHobbyNotebookId);
        if (nb) enhanceNotebookWithAI(nb);
      });
    }

    const hobbyAiCopyBtn = document.getElementById("hobby-ai-copy-btn");
    if (hobbyAiCopyBtn) {
      hobbyAiCopyBtn.addEventListener("click", () => {
        const nb = (state.notebooks || []).find((n) => n.id === activeHobbyNotebookId);
        if (nb && nb.aiSummary) {
          nb.notes = (nb.notes ? nb.notes.trim() + "\n\n---\n\n" : "") + nb.aiSummary;
          nb.updatedAt = new Date().toISOString();
          scheduleSave();
          renderHobbyEditor();
          showToast("Síntese copiada para suas anotações!");
        }
      });
    }

    const hobbyImgInput = document.getElementById("hobby-image-file-input");
    if (hobbyImgInput) {
      hobbyImgInput.addEventListener("change", async () => {
        const file = hobbyImgInput.files?.[0];
        const nb = (state.notebooks || []).find((n) => n.id === activeHobbyNotebookId);
        if (!file || !nb) return;
        const lbl = document.getElementById("hobby-image-upload-label");
        if (lbl) lbl.textContent = "Enviando...";
        try {
          const uploaded = await uploadMediaImage(file, "hobbies");
          nb.images = nb.images || [];
          nb.images.unshift({
            id: uid(),
            name: file.name,
            url: uploaded.url,
            storagePath: uploaded.storagePath,
            bucket: uploaded.bucket,
            createdAt: new Date().toISOString()
          });
          nb.updatedAt = new Date().toISOString();
          scheduleSave();
          renderHobbies();
          completeHabitAuto("hobby", `${getActiveHobby().name}: foto anexada`);
          showToast("Foto salva no caderno!");
        } catch {
          showToast("Não foi possível enviar a foto.");
        } finally {
          if (lbl) lbl.textContent = "Adicionar foto";
          hobbyImgInput.value = "";
        }
      });
    }

    const hobbyLinkForm = document.getElementById("hobby-add-link-form");
    if (hobbyLinkForm) {
      hobbyLinkForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const nb = (state.notebooks || []).find((n) => n.id === activeHobbyNotebookId);
        if (!nb) return;
        const url = (document.getElementById("hobby-link-url")?.value || "").trim();
        const title = (document.getElementById("hobby-link-title")?.value || "").trim();
        if (!url) return;
        nb.links = nb.links || [];
        nb.links.unshift({ id: uid(), url, title: title || url, kind: getActiveHobby().name });
        nb.updatedAt = new Date().toISOString();
        document.getElementById("hobby-link-url").value = "";
        document.getElementById("hobby-link-title").value = "";
        scheduleSave();
        renderHobbies();
      });
    }

    // Languages & Typing events
    const toggleAddPlatformBtn = document.getElementById("toggle-add-platform-btn");
    const addPlatformForm = document.getElementById("add-lang-platform-form");
    if (toggleAddPlatformBtn && addPlatformForm) {
      toggleAddPlatformBtn.addEventListener("click", () => {
        addPlatformForm.hidden = !addPlatformForm.hidden;
        if (!addPlatformForm.hidden) document.getElementById("new-platform-name")?.focus();
      });
      addPlatformForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = (document.getElementById("new-platform-name")?.value || "").trim();
        const note = (document.getElementById("new-platform-note")?.value || "").trim() || "Local de prática";
        const url = (document.getElementById("new-platform-url")?.value || "").trim();
        if (!name) return;
        const activeLang = getActiveLanguage();
        if (!Array.isArray(activeLang.platforms)) activeLang.platforms = [];
        activeLang.platforms.push({
          id: "plat_" + uid(),
          name,
          url,
          note,
          sessionsThisWeek: 0,
          minutes: 0
        });
        addPlatformForm.reset();
        addPlatformForm.hidden = true;
        scheduleSave();
        renderLanguagesView();
        renderHeaderAndDashboard();
        if (gcalEventsCache.length) renderGcalEventsList();
        showToast(`Local "${name}" adicionado em ${activeLang.name}!`);
      });
    }

    const toggleAddFcBtn = document.getElementById("toggle-add-flashcard-btn");
    const addFcForm = document.getElementById("add-flashcard-form");
    if (toggleAddFcBtn && addFcForm) {
      toggleAddFcBtn.addEventListener("click", () => {
        addFcForm.hidden = !addFcForm.hidden;
        if (!addFcForm.hidden) document.getElementById("new-fc-name")?.focus();
      });
      addFcForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = (document.getElementById("new-fc-name")?.value || "").trim();
        const note = (document.getElementById("new-fc-note")?.value || "").trim() || "Baralho de flashcards";
        const url = (document.getElementById("new-fc-url")?.value || "").trim();
        if (!name) return;
        if (!Array.isArray(state.languages.flashcards)) state.languages.flashcards = [];
        state.languages.flashcards.push({
          id: "fc_" + uid(),
          name,
          url,
          note,
          reviewsThisWeek: 0,
          minutes: 0
        });
        addFcForm.reset();
        addFcForm.hidden = true;
        scheduleSave();
        renderLanguagesView();
        renderHeaderAndDashboard();
        if (gcalEventsCache.length) renderGcalEventsList();
        showToast(`Flashcard "${name}" adicionado!`);
      });
    }

    const toggleAddLangBtn = document.getElementById("toggle-add-lang-btn");
    const addLangForm = document.getElementById("add-language-form");
    if (toggleAddLangBtn && addLangForm) {
      toggleAddLangBtn.addEventListener("click", () => {
        addLangForm.hidden = !addLangForm.hidden;
        if (!addLangForm.hidden) document.getElementById("new-lang-name").focus();
      });
      addLangForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("new-lang-name").value.trim();
        const level = document.getElementById("new-lang-level").value;
        const whisperCode = document.getElementById("new-lang-code").value;
        if (!name) return;
        const newId = "lang_" + uid();
        state.languages.profiles.push({
          id: newId,
          name,
          whisperCode,
          level,
          skills: {
            "Vocabulário": 0,
            "Compreensão Auditiva": 0,
            "Conversação": 0,
            "Leitura": 0
          },
          platforms: [
            { id: newId + "_duo", name: "Duolingo", url: "https://www.duolingo.com/", sessionsThisWeek: 0, minutes: 0, note: `Prática diária de ${name}` },
            { id: newId + "_flu", name: "Fluency Academy", url: "https://academy.fluency.io/", sessionsThisWeek: 0, minutes: 0, note: `Aulas e escuta em ${name}` }
          ]
        });
        state.languages.activeLanguageId = newId;
        document.getElementById("new-lang-name").value = "";
        addLangForm.hidden = true;
        scheduleSave();
        renderLanguagesView();
        renderHeaderAndDashboard();
        populateCategoryDatalist();
        showToast(`Idioma "${name}" adicionado!`);
      });
    }

    document.getElementById("lang-level-select").addEventListener("change", (e) => {
      const lang = getActiveLanguage();
      lang.level = e.target.value;
      scheduleSave();
      renderLanguagesView();
      renderHeaderAndDashboard();
    });
    document.getElementById("spin-lang-prompt-btn").addEventListener("click", () => {
      const prompts = getPromptsForLanguage(getActiveLanguage());
      document.getElementById("lang-speaking-prompt").textContent = prompts[Math.floor(Math.random() * prompts.length)];
    });
    document.getElementById("lang-practice-speak-btn").addEventListener("click", () => {
      const lang = getActiveLanguage();
      const promptText = document.getElementById("lang-speaking-prompt").textContent;
      openSessionModal("speak", {
        title: promptText,
        category: `${lang.name} (Fala)`,
        type: "idioma",
        whisperCode: lang.whisperCode || "auto"
      });
    });
    document.getElementById("open-vocatype-btn").addEventListener("click", () => {
      window.open(VOCATYPE_URL, "rebrain_vocatype", "width=1140,height=820");
    });
    document.getElementById("log-vocatype-btn").addEventListener("click", () => {
      addXP(25, 10);
      showToast("Prática no VocaType registrada (+25 XP · 10 min)!");
      completeHabitAuto("digitacao", "Prática no VocaType (10 min)");
    });

    // Games subtabs
    document.querySelectorAll(".game-subtab-btn").forEach((btn) => {
      btn.addEventListener("click", () => setGameSubtab(btn.dataset.gameSubtab));
    });
    document.getElementById("murdoku-done-btn").addEventListener("click", () => toggleGameDoneToday("murdoku", 45));

    // Settings & Google Drive events
    document.getElementById("cfg-llm-provider").addEventListener("change", (e) => toggleProviderFields(e.target.value));
    document.getElementById("save-settings-btn").addEventListener("click", async () => {
      const payload = {
        whisperModel: document.getElementById("cfg-whisper-model").value,
        whisperLanguage: document.getElementById("cfg-whisper-lang").value,
        llmProvider: document.getElementById("cfg-llm-provider").value,
        geminiApiKey: document.getElementById("cfg-gemini-key").value.trim(),
        geminiModel: document.getElementById("cfg-gemini-model").value.trim(),
        openaiApiKey: document.getElementById("cfg-openai-key").value.trim(),
        openaiModel: document.getElementById("cfg-openai-model").value.trim(),
        ollamaUrl: document.getElementById("cfg-ollama-url").value.trim(),
        ollamaModel: document.getElementById("cfg-ollama-model").value.trim(),
        driveSyncFolder: document.getElementById("cfg-drive-folder").value.trim()
      };
      try {
        const res = await fetch("/api/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.ok) {
          populateSettingsForm(data.settings);
          document.getElementById("cfg-gemini-key").value = "";
          document.getElementById("cfg-openai-key").value = "";
          showToast("Configurações salvas localmente!");
        }
      } catch {
        showToast("Servidor Python offline.");
      }
    });

    const syncSupaBtn = document.getElementById("sync-supabase-now-btn");
    if (syncSupaBtn) {
      syncSupaBtn.addEventListener("click", async () => {
        if (!supabaseClient || !currentUser) return;
        updateSaveStatus("Sincronizando...");
        const { error } = await supabaseClient
          .from("rebrain_states")
          .upsert({ user_id: currentUser.id, state, updated_at: new Date().toISOString() });
        if (!error) {
          updateSaveStatus("Nuvem (Supabase)");
          showToast("Sincronizado com o Supabase agora!");
        } else {
          showToast("Erro ao sincronizar com Supabase: " + error.message);
        }
      });
    }

    document.getElementById("sync-drive-now-btn").addEventListener("click", async () => {
      const folder = document.getElementById("cfg-drive-folder").value.trim();
      if (!folder) {
        showToast("Informe o caminho da pasta do Google Drive primeiro.");
        return;
      }
      try {
        const res = await fetch("/api/sync-drive", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ driveSyncFolder: folder })
        });
        const data = await res.json();
        if (data.synced) {
          showToast(`Sincronizado com sucesso! ${data.notebooksExported} cadernos exportados.`);
          updateSaveStatus("Local + Google Drive");
        } else {
          showToast(data.reason || "Não foi possível sincronizar.");
        }
      } catch {
        showToast("Servidor Python offline.");
      }
    });

    document.getElementById("export-json-btn").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `rebrain_backup_${todayKey()}.json`;
      a.click();
    });

    document.getElementById("import-json-input").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(String(reader.result));
          state = { ...createDefaultState(), ...imported };
          scheduleSave();
          renderAll();
          showToast("Backup restaurado com sucesso!");
        } catch {
          showToast("Arquivo JSON inválido.");
        }
      };
      reader.readAsText(file);
    });

    // Google Agenda (Calendar API v3) events
    const gcalConnectBtn = document.getElementById("gcal-connect-btn");
    if (gcalConnectBtn) gcalConnectBtn.addEventListener("click", connectGoogleCalendar);

    const gcalRefreshBtn = document.getElementById("gcal-refresh-btn");
    if (gcalRefreshBtn) gcalRefreshBtn.addEventListener("click", fetchGoogleCalendarEvents);

    document.querySelectorAll(".gcal-range-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        gcalRangeDays = Number(btn.dataset.gcalRange) || 7;
        updateGcalStatusUI();
        fetchGoogleCalendarEvents();
      });
    });

    const gcalAllDayCheck = document.getElementById("gcal-allday-check");
    if (gcalAllDayCheck) {
      gcalAllDayCheck.addEventListener("change", () => {
        const sWrap = document.getElementById("gcal-start-wrap");
        const eWrap = document.getElementById("gcal-end-wrap");
        if (sWrap) sWrap.hidden = gcalAllDayCheck.checked;
        if (eWrap) eWrap.hidden = gcalAllDayCheck.checked;
      });
    }

    const gcalCreateForm = document.getElementById("gcal-create-form");
    if (gcalCreateForm) {
      gcalCreateForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const title = (document.getElementById("gcal-title-input")?.value || "").trim();
        const date = document.getElementById("gcal-date-input")?.value || todayKey();
        const startTime = document.getElementById("gcal-start-input")?.value || "09:00";
        const endTime = document.getElementById("gcal-end-input")?.value || "10:00";
        const allDay = !!document.getElementById("gcal-allday-check")?.checked;
        const description = (document.getElementById("gcal-desc-input")?.value || "").trim();
        if (!title) return;

        const submitBtn = document.getElementById("gcal-submit-btn");
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Salvando...";
        }
        try {
          const ok = await createGoogleCalendarEvent({ title, date, startTime, endTime, allDay, description });
          if (ok) {
            document.getElementById("gcal-title-input").value = "";
            document.getElementById("gcal-desc-input").value = "";
          }
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Salvar na Google Agenda";
          }
        }
      });
    }

    const gcalTemplateBtn = document.getElementById("gcal-open-template-btn");
    if (gcalTemplateBtn) gcalTemplateBtn.addEventListener("click", openGoogleCalendarTemplate);
  }

  function populateCategoryDatalist() {
    const dl = document.getElementById("all-categories-datalist");
    if (!dl) return;
    const langNames = ((state.languages && state.languages.profiles) || []).map((p) => p.name);
    const hobbyNames = ((state.hobbies && state.hobbies.items) || []).map((h) => h.name);
    const names = [
      ...new Set([
        ...ALL_CATEGORIES.map((c) => c.name),
        "Leitura",
        "Inglês",
        "Francês",
        ...langNames,
        ...hobbyNames,
        "Duolingo",
        "Fluency Academy",
        "Open English",
        "MemHack",
        "AnkiWeb"
      ])
    ];
    dl.innerHTML = names.map((n) => `<option value="${escapeHtml(n)}"></option>`).join("");
  }

  function renderAll() {
    renderThemeSwatches();
    renderProfileGoalsForm();
    renderHeaderAndDashboard();
    renderHabits();
    renderStudio();
    renderNotebooksView();
    renderJournal();
    renderBible();
    renderWorkouts();
    renderSkincare();
    renderHobbies();
    renderLanguagesView();
    renderReading();
    renderGamesHub();
    refreshTypingLessonSelect();
    renderTypingHistory();
    if (typeof applySidebarMenuVisibility === "function") applySidebarMenuVisibility();
    navigateTo(activeView);
  }

  // ==================== PWA (INSTALÁVEL NO CELULAR + ATALHOS + MOBILE NAV) ====================
  let deferredInstallPrompt = null;

  function initPWA() {
    // Open view from PWA shortcut hash (e.g. /#diario, /#habitos, /#skincare, /#biblia)
    const applyHashRoute = () => {
      const hash = (window.location.hash || "").replace(/^#/, "").trim();
      if (hash && VIEW_META[hash]) {
        activeView = hash;
        navigateTo(hash);
      }
    };
    const initialHash = (window.location.hash || "").replace(/^#/, "").trim();
    if (initialHash && VIEW_META[initialHash]) {
      activeView = initialHash;
    } else {
      try {
        const postOAuth = sessionStorage.getItem("rebrain_post_oauth_view");
        if (postOAuth && VIEW_META[postOAuth]) {
          activeView = postOAuth;
          sessionStorage.removeItem("rebrain_post_oauth_view");
        }
      } catch {
        // ignore
      }
    }
    window.addEventListener("hashchange", applyHashRoute);

    // Mobile bottom bar "Mais" opens the full sidebar drawer
    const mobileMenuBtn = document.getElementById("mobile-bottom-menu-btn");
    if (mobileMenuBtn) {
      mobileMenuBtn.addEventListener("click", () => setMobileSidebar(true));
    }

    // Register Service Worker for installable PWA
    if ("serviceWorker" in navigator && (window.location.protocol === "https:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const sideInstallBtn = document.getElementById("sidebar-pwa-install-btn");
    const cfgInstallBtn = document.getElementById("cfg-pwa-install-btn");
    const cfgDesc = document.getElementById("cfg-pwa-desc");
    const guideModal = document.getElementById("pwa-install-guide-modal");
    const closeGuideBtn = document.getElementById("close-pwa-guide-btn");
    const okGuideBtn = document.getElementById("pwa-guide-ok-btn");
    const copyUrlBtn = document.getElementById("pwa-copy-url-btn");
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

    const closeGuide = () => {
      if (guideModal) guideModal.hidden = true;
    };
    if (closeGuideBtn) closeGuideBtn.addEventListener("click", closeGuide);
    if (okGuideBtn) okGuideBtn.addEventListener("click", closeGuide);
    if (guideModal) {
      guideModal.addEventListener("click", (e) => {
        if (e.target === guideModal) closeGuide();
      });
    }
    if (copyUrlBtn) {
      copyUrlBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(window.location.origin);
          showToast("Link copiado! Cole no Google Chrome para instalar.");
        } catch {
          showToast(window.location.origin);
        }
      });
    }

    if (isStandalone) {
      if (sideInstallBtn) sideInstallBtn.hidden = true;
      if (cfgInstallBtn) cfgInstallBtn.hidden = true;
      if (cfgDesc) cfgDesc.textContent = "Re-Brain já está instalado como aplicativo neste dispositivo ✓";
    } else {
      if (sideInstallBtn) sideInstallBtn.hidden = false;
      if (cfgInstallBtn) cfgInstallBtn.hidden = false;
    }

    const triggerInstall = async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        try {
          const choice = await deferredInstallPrompt.userChoice;
          if (choice && choice.outcome === "accepted") {
            showToast("Re-Brain instalado na sua tela inicial!");
            if (sideInstallBtn) sideInstallBtn.hidden = true;
            if (cfgInstallBtn) cfgInstallBtn.hidden = true;
          }
        } catch {
          // ignore
        }
        deferredInstallPrompt = null;
      } else if (guideModal) {
        setMobileSidebar(false);
        guideModal.hidden = false;
      }
    };

    if (sideInstallBtn) sideInstallBtn.addEventListener("click", triggerInstall);
    if (cfgInstallBtn) cfgInstallBtn.addEventListener("click", triggerInstall);

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (sideInstallBtn) sideInstallBtn.hidden = false;
      if (cfgInstallBtn) cfgInstallBtn.hidden = false;
    });

    window.addEventListener("appinstalled", () => {
      deferredInstallPrompt = null;
      if (sideInstallBtn) sideInstallBtn.hidden = true;
      if (cfgInstallBtn) cfgInstallBtn.hidden = true;
      if (cfgDesc) cfgDesc.textContent = "Re-Brain instalado como aplicativo neste dispositivo ✓";
    });
  }

  // ==================== BUG REPORT & SUGGESTION DRAWER (TESTERS) ====================
  function initBugReportDrawer() {
    const openBtn = document.getElementById("open-bug-drawer-btn");
    const badgeEl = document.getElementById("bug-drawer-badge");
    const drawer = document.getElementById("bug-report-drawer");
    const backdrop = document.getElementById("bug-drawer-backdrop");
    const closeBtn = document.getElementById("close-bug-drawer-btn");
    const form = document.getElementById("bug-report-form");
    const screenInp = document.getElementById("bug-screen-input");
    const reporterInp = document.getElementById("bug-reporter-input");
    const descInp = document.getElementById("bug-desc-input");
    const sugInp = document.getElementById("bug-suggestion-input");
    const fileInp = document.getElementById("bug-screenshot-input");
    const fileLbl = document.getElementById("bug-file-label");
    const previewWrap = document.getElementById("bug-screenshot-preview-wrap");
    const previewImg = document.getElementById("bug-screenshot-preview");
    const clearImgBtn = document.getElementById("bug-screenshot-clear-btn");
    const submitBtn = document.getElementById("bug-submit-btn");
    const listEl = document.getElementById("bug-reports-list");
    const syncInfoEl = document.getElementById("bug-sync-info");
    const refreshBtn = document.getElementById("bug-refresh-list-btn");
    if (!drawer || !openBtn) return;

    let pendingScreenshotDataUrl = "";
    let sharedTableAvailable = true;
    let bugReportsCache = [];

    const clearScreenshot = () => {
      pendingScreenshotDataUrl = "";
      if (fileInp) fileInp.value = "";
      if (previewImg) previewImg.src = "";
      if (previewWrap) previewWrap.hidden = true;
      if (fileLbl) fileLbl.textContent = "Escolher print ou colar imagem (Ctrl+V)";
    };

    const loadScreenshotFile = async (file) => {
      if (!file || !file.type || !file.type.startsWith("image/")) return;
      try {
        const { dataUrl } = await compressImageToBlob(file, 960, 0.68);
        pendingScreenshotDataUrl = dataUrl;
        if (previewImg) previewImg.src = dataUrl;
        if (previewWrap) previewWrap.hidden = false;
        if (fileLbl) fileLbl.textContent = "Print anexado ✓ (clique para trocar)";
      } catch {
        showToast("Não foi possível ler essa imagem.");
      }
    };

    const updateBugBadge = (items) => {
      if (!badgeEl) return;
      const openCount = (items || []).filter((r) => r.status !== "resolved").length;
      badgeEl.textContent = String(openCount);
      badgeEl.hidden = openCount === 0;
    };

    const renderBugReportsList = (items) => {
      bugReportsCache = items || [];
      updateBugBadge(bugReportsCache);
      if (!listEl) return;

      if (!bugReportsCache.length) {
        listEl.innerHTML = `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant py-3 text-center">Nenhum problema relatado ainda. Tudo certo por aqui! ✨</p>`;
        return;
      }

      listEl.innerHTML = bugReportsCache
        .map((r) => {
          const isResolved = r.status === "resolved";
          const dt = r.created_at || r.createdAt || "";
          const dtFmt = dt
            ? new Date(dt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
            : "";
          const imgUrl = r.screenshot_url || r.screenshotUrl || "";
          const reporter = r.reporter_name || r.reporterName || r.reporter_email || "Anônimo";
          const screen = r.screen || "Geral";
          return `<article class="p-3 rounded-lg border flex flex-col gap-2 ${
            isResolved
              ? "bg-light-surface-container/40 dark:bg-dark-surface-container/40 border-light-outline-variant/60 dark:border-dark-outline-variant/60 opacity-75"
              : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant"
          }">
            <div class="flex items-start justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-mono text-[10px] px-2 py-0.5 rounded-full ${
                  isResolved
                    ? "bg-success/15 text-success"
                    : "bg-vibrant-rose/15 text-vibrant-rose dark:text-soft-neon-pink"
                }">${isResolved ? "Resolvido ✓" : "Aberto"}</span>
                <span class="font-label text-[11px] font-semibold">${escapeHtml(screen)}</span>
                <span class="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">· ${escapeHtml(reporter)}</span>
              </div>
              <span class="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">${escapeHtml(dtFmt)}</span>
            </div>
            <p class="font-body text-[13px] whitespace-pre-wrap ${isResolved ? "line-through" : ""}">${escapeHtml(r.description)}</p>
            ${
              r.suggestion
                ? `<p class="font-body text-[12px] p-2 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-light-on-surface-variant dark:text-dark-on-surface-variant"><strong class="text-light-primary dark:text-soft-neon-pink">Sugestão:</strong> ${escapeHtml(r.suggestion)}</p>`
                : ""
            }
            ${
              imgUrl
                ? `<a href="${imgUrl}" target="_blank" rel="noopener" title="Abrir print em tamanho real" class="block rounded-md overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant">
                    <img src="${imgUrl}" alt="Print do problema" class="w-full max-h-40 object-contain bg-black/5">
                  </a>`
                : ""
            }
            <div class="flex items-center justify-end gap-2 pt-1">
              <button type="button" data-bug-toggle="${escapeHtml(r.id)}" data-bug-remote="${r._remote ? "1" : "0"}" class="px-2.5 py-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose font-label text-[11px] cursor-pointer">${
                isResolved ? "Reabrir" : "Marcar resolvido ✓"
              }</button>
              <button type="button" data-bug-del="${escapeHtml(r.id)}" data-bug-remote="${r._remote ? "1" : "0"}" title="Excluir relato" class="p-1 text-light-on-surface-variant hover:text-error cursor-pointer">
                <span class="material-symbols-outlined text-[16px]">delete</span>
              </button>
            </div>
          </article>`;
        })
        .join("");

      listEl.querySelectorAll("[data-bug-toggle]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.bugToggle;
          const isRemote = btn.dataset.bugRemote === "1";
          const item = bugReportsCache.find((x) => String(x.id) === String(id));
          if (!item) return;
          const nextStatus = item.status === "resolved" ? "open" : "resolved";
          if (isRemote && supabaseClient) {
            await supabaseClient.from("rebrain_bug_reports").update({ status: nextStatus }).eq("id", id);
            await fetchBugReports();
          } else {
            const loc = (state.bugReports || []).find((x) => String(x.id) === String(id));
            if (loc) loc.status = nextStatus;
            scheduleSave();
            renderBugReportsList(state.bugReports || []);
          }
          showToast(nextStatus === "resolved" ? "Relato marcado como resolvido ✓" : "Relato reaberto.");
        });
      });

      listEl.querySelectorAll("[data-bug-del]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.bugDel;
          const isRemote = btn.dataset.bugRemote === "1";
          if (isRemote && supabaseClient) {
            await supabaseClient.from("rebrain_bug_reports").delete().eq("id", id);
            await fetchBugReports();
          } else {
            state.bugReports = (state.bugReports || []).filter((x) => String(x.id) !== String(id));
            scheduleSave();
            renderBugReportsList(state.bugReports || []);
          }
          showToast("Relato removido.");
        });
      });
    };

    const fetchBugReports = async () => {
      if (runtimeMode === "vercel" && supabaseClient && currentUser) {
        try {
          const { data, error } = await supabaseClient
            .from("rebrain_bug_reports")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(60);
          if (!error && Array.isArray(data)) {
            sharedTableAvailable = true;
            if (syncInfoEl) {
              syncInfoEl.textContent = "Conectado à caixa compartilhada (todos os testadores aparecem aqui).";
            }
            const merged = data.map((r) => ({ ...r, _remote: true }));
            renderBugReportsList(merged);
            return;
          }
          sharedTableAvailable = false;
        } catch {
          sharedTableAvailable = false;
        }
      }
      if (syncInfoEl) {
        syncInfoEl.textContent =
          "Salvando na sua conta local/nuvem. (Para receber relatos de outras contas aqui, execute a Parte 3 do supabase/schema.sql no Supabase.)";
      }
      renderBugReportsList((state.bugReports || []).map((r) => ({ ...r, _remote: false })));
    };

    const openDrawer = () => {
      const pageTitle = document.getElementById("page-title")?.textContent?.trim() || "Geral";
      if (screenInp) screenInp.value = pageTitle;
      if (reporterInp && !reporterInp.value) {
        reporterInp.value = state.userName || (currentUser && currentUser.email ? currentUser.email.split("@")[0] : "");
      }
      drawer.hidden = false;
      fetchBugReports();
      setTimeout(() => descInp?.focus(), 60);
    };

    const closeDrawer = () => {
      drawer.hidden = true;
    };

    openBtn.addEventListener("click", openDrawer);
    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
    if (backdrop) backdrop.addEventListener("click", closeDrawer);
    if (refreshBtn) refreshBtn.addEventListener("click", fetchBugReports);
    if (clearImgBtn) clearImgBtn.addEventListener("click", clearScreenshot);

    if (fileInp) {
      fileInp.addEventListener("change", () => {
        const f = fileInp.files && fileInp.files[0];
        if (f) loadScreenshotFile(f);
      });
    }

    // Support Ctrl+V clipboard screenshot paste while drawer is open!
    document.addEventListener("paste", (e) => {
      if (drawer.hidden) return;
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const it of items) {
        if (it.type && it.type.startsWith("image/")) {
          const f = it.getAsFile();
          if (f) {
            e.preventDefault();
            loadScreenshotFile(f);
            showToast("Print colado da área de transferência ✓");
            break;
          }
        }
      }
    });

    document.addEventListener("keydown", (e) => {
      if (!drawer.hidden && e.key === "Escape") closeDrawer();
    });

    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const description = (descInp?.value || "").trim();
        if (!description) return;
        const suggestion = (sugInp?.value || "").trim();
        const screen = (screenInp?.value || "").trim() || "Geral";
        const reporterName = (reporterInp?.value || "").trim() || state.userName || "Testador";
        const reporterEmail = (currentUser && currentUser.email) || "";

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Enviando...";
        }

        let savedRemotely = false;
        if (runtimeMode === "vercel" && supabaseClient && currentUser && sharedTableAvailable) {
          try {
            const { error } = await supabaseClient.from("rebrain_bug_reports").insert({
              user_id: currentUser.id,
              reporter_name: reporterName,
              reporter_email: reporterEmail,
              screen,
              description,
              suggestion,
              screenshot_url: pendingScreenshotDataUrl,
              status: "open"
            });
            if (!error) savedRemotely = true;
          } catch {
            savedRemotely = false;
          }
        }

        if (!savedRemotely) {
          if (!Array.isArray(state.bugReports)) state.bugReports = [];
          state.bugReports.unshift({
            id: "bug_" + uid(),
            reporterName,
            reporterEmail,
            screen,
            description,
            suggestion,
            screenshotUrl: pendingScreenshotDataUrl,
            status: "open",
            createdAt: new Date().toISOString()
          });
          scheduleSave();
        }

        // Issue #9: trigger automatic email (Resend) + GitHub Issue creation in background
        let notifyHint = "";
        try {
          const headers = { "Content-Type": "application/json" };
          if (currentAccessToken) headers["Authorization"] = `Bearer ${currentAccessToken}`;
          const notifyRes = await fetch("/api/report-bug", {
            method: "POST",
            headers,
            body: JSON.stringify({
              reporterName,
              reporterEmail,
              screen,
              description,
              suggestion,
              screenshotUrl: pendingScreenshotDataUrl
            })
          });
          if (notifyRes.ok) {
            const nr = await notifyRes.json().catch(() => ({}));
            if (nr.githubIssueNumber && nr.emailSent) {
              notifyHint = ` (E-mail enviado & Issue #${nr.githubIssueNumber} aberta!)`;
            } else if (nr.githubIssueNumber) {
              notifyHint = ` (Issue #${nr.githubIssueNumber} criada!)`;
            } else if (nr.emailSent) {
              notifyHint = ` (Notificação enviada!)`;
            }
          }
        } catch (notifyErr) {
          console.warn("Bug report notify skipped:", notifyErr);
        }

        if (descInp) descInp.value = "";
        if (sugInp) sugInp.value = "";
        clearScreenshot();

        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Enviar relato";
        }

        await fetchBugReports();
        showToast(`Relato enviado! Obrigada por ajudar a melhorar o Re-Brain 🐞${notifyHint}`);
      });
    }

    // Load badge silently a couple seconds after auth completes
    setTimeout(() => {
      if (supabaseClient && currentUser) fetchBugReports();
      else updateBugBadge(state.bugReports || []);
    }, 2500);
  }

  // ==================== GLOBAL THEMED DATE & TIME PICKERS ====================
  function initGlobalThemedPickers() {
    const datePop = document.getElementById("rebrain-date-popover");
    const timePop = document.getElementById("rebrain-time-popover");
    const selectPop = document.getElementById("rebrain-select-popover");
    const spList = document.getElementById("rb-sp-list");
    if (!datePop || !timePop) return;

    const dpPrev = document.getElementById("rb-dp-prev");
    const dpNext = document.getElementById("rb-dp-next");
    const dpMonth = document.getElementById("rb-dp-month");
    const dpYear = document.getElementById("rb-dp-year");
    const dpGrid = document.getElementById("rb-dp-grid");
    const dpClear = document.getElementById("rb-dp-clear");
    const dpToday = document.getElementById("rb-dp-today");

    const tpPreview = document.getElementById("rb-tp-preview");
    const tpPresets = document.getElementById("rb-tp-presets");
    const tpHours = document.getElementById("rb-tp-hours");
    const tpMins = document.getElementById("rb-tp-mins");
    const tpClear = document.getElementById("rb-tp-clear");
    const tpNow = document.getElementById("rb-tp-now");
    const tpOk = document.getElementById("rb-tp-ok");

    const MONTH_NAMES = [
      "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
      "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
    ];

    if (dpMonth && !dpMonth.options.length) {
      dpMonth.innerHTML = MONTH_NAMES.map((m, i) => `<option value="${i}">${m}</option>`).join("");
    }
    if (dpYear && !dpYear.options.length) {
      const yrNow = new Date().getFullYear();
      let opts = "";
      for (let y = yrNow + 10; y >= 1930; y--) {
        opts += `<option value="${y}">${y}</option>`;
      }
      dpYear.innerHTML = opts;
    }

    let activeDateInput = null;
    let activeDateTrigger = null;
    let dpViewYear = new Date().getFullYear();
    let dpViewMonth = new Date().getMonth();

    let activeTimeInput = null;
    let activeTimeTrigger = null;
    let tpSelH = "09";
    let tpSelM = "00";

    let activeSelectEl = null;
    let activeSelectTrigger = null;

    const closeAllPopovers = () => {
      datePop.hidden = true;
      timePop.hidden = true;
      if (selectPop) selectPop.hidden = true;
      activeDateInput = null;
      activeDateTrigger = null;
      activeTimeInput = null;
      activeTimeTrigger = null;
      activeSelectEl = null;
      activeSelectTrigger = null;
    };

    const positionPopover = (pop, anchorEl) => {
      pop.hidden = false;
      const rect = anchorEl.getBoundingClientRect();
      const pw = pop.offsetWidth || 276;
      const ph = pop.offsetHeight || 310;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let left = rect.left;
      if (left + pw > vw - 12) left = Math.max(12, vw - pw - 12);
      if (left < 12) left = 12;
      let top = rect.bottom + 6;
      if (top + ph > vh - 12 && rect.top - ph - 6 > 12) {
        top = rect.top - ph - 6;
      }
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
    };

    const formatDateDisplay = (val) => {
      if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return "";
      const [y, m, d] = val.split("-");
      return `${d}/${m}/${y}`;
    };

    const emitInputEvents = (inp) => {
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      inp.dispatchEvent(new Event("change", { bubbles: true }));
    };

    const renderDateGrid = () => {
      if (!dpGrid) return;
      if (dpMonth) dpMonth.value = String(dpViewMonth);
      if (dpYear) dpYear.value = String(dpViewYear);

      const firstDow = new Date(dpViewYear, dpViewMonth, 1).getDay();
      const daysInMonth = new Date(dpViewYear, dpViewMonth + 1, 0).getDate();
      const tKey = todayKey();
      const curVal = activeDateInput ? activeDateInput.value : "";

      let html = "";
      for (let i = 0; i < firstDow; i++) html += `<span></span>`;
      for (let d = 1; d <= daysInMonth; d++) {
        const key = `${dpViewYear}-${String(dpViewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const isToday = key === tKey;
        const isSel = key === curVal;
        html += `<button type="button" data-rb-day="${key}" class="rebrain-picker-day ${isToday ? "is-today" : ""} ${isSel ? "is-selected" : ""}">${d}</button>`;
      }
      dpGrid.innerHTML = html;

      dpGrid.querySelectorAll("[data-rb-day]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!activeDateInput) return;
          activeDateInput.value = btn.dataset.rbDay;
          emitInputEvents(activeDateInput);
          closeAllPopovers();
        });
      });
    };

    const openDatePopover = (inp, triggerBtn) => {
      const wasSame = !datePop.hidden && activeDateInput === inp;
      closeAllPopovers();
      if (wasSame) return;
      activeDateInput = inp;
      activeDateTrigger = triggerBtn;
      const val = inp.value;
      if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
        const [y, m] = val.split("-").map(Number);
        dpViewYear = y;
        dpViewMonth = m - 1;
      } else {
        const now = new Date();
        dpViewYear = now.getFullYear();
        dpViewMonth = now.getMonth();
      }
      renderDateGrid();
      positionPopover(datePop, triggerBtn);
    };

    const renderTimePopover = () => {
      if (tpPreview) tpPreview.textContent = `${tpSelH}:${tpSelM}`;
      if (tpPresets) {
        const presets = ["07:00", "08:00", "09:00", "12:00", "14:00", "18:00", "20:00", "22:00"];
        tpPresets.innerHTML = presets
          .map(
            (p) =>
              `<button type="button" data-tp-preset="${p}" class="px-2 py-0.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-mono text-[10px] hover:border-vibrant-rose cursor-pointer ${
                `${tpSelH}:${tpSelM}` === p
                  ? "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container border-vibrant-rose/50"
                  : ""
              }">${p}</button>`
          )
          .join("");
        tpPresets.querySelectorAll("[data-tp-preset]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const [h, m] = btn.dataset.tpPreset.split(":");
            tpSelH = h;
            tpSelM = m;
            if (activeTimeInput) {
              activeTimeInput.value = `${h}:${m}`;
              emitInputEvents(activeTimeInput);
            }
            closeAllPopovers();
          });
        });
      }
      if (tpHours) {
        let hHtml = "";
        for (let h = 0; h < 24; h++) {
          const hs = String(h).padStart(2, "0");
          hHtml += `<button type="button" data-tp-h="${hs}" class="rebrain-time-pill ${tpSelH === hs ? "is-selected" : ""}">${hs}h</button>`;
        }
        tpHours.innerHTML = hHtml;
        tpHours.querySelectorAll("[data-tp-h]").forEach((btn) => {
          btn.addEventListener("click", () => {
            tpSelH = btn.dataset.tpH;
            if (activeTimeInput) {
              activeTimeInput.value = `${tpSelH}:${tpSelM}`;
              emitInputEvents(activeTimeInput);
            }
            renderTimePopover();
          });
        });
      }
      if (tpMins) {
        const mins = ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"];
        tpMins.innerHTML = mins
          .map((ms) => `<button type="button" data-tp-m="${ms}" class="rebrain-time-pill ${tpSelM === ms ? "is-selected" : ""}">:${ms}</button>`)
          .join("");
        tpMins.querySelectorAll("[data-tp-m]").forEach((btn) => {
          btn.addEventListener("click", () => {
            tpSelM = btn.dataset.tpM;
            if (activeTimeInput) {
              activeTimeInput.value = `${tpSelH}:${tpSelM}`;
              emitInputEvents(activeTimeInput);
            }
            renderTimePopover();
          });
        });
      }
    };

    const openTimePopover = (inp, triggerBtn) => {
      const wasSame = !timePop.hidden && activeTimeInput === inp;
      closeAllPopovers();
      if (wasSame) return;
      activeTimeInput = inp;
      activeTimeTrigger = triggerBtn;
      const val = inp.value || "";
      if (/^\d{2}:\d{2}/.test(val)) {
        tpSelH = val.slice(0, 2);
        tpSelM = val.slice(3, 5);
      } else {
        const now = new Date();
        tpSelH = String(now.getHours()).padStart(2, "0");
        tpSelM = String(Math.floor(now.getMinutes() / 5) * 5).padStart(2, "0");
      }
      renderTimePopover();
      positionPopover(timePop, triggerBtn);
    };

    if (dpPrev) {
      dpPrev.addEventListener("click", () => {
        dpViewMonth--;
        if (dpViewMonth < 0) {
          dpViewMonth = 11;
          dpViewYear--;
        }
        renderDateGrid();
      });
    }
    if (dpNext) {
      dpNext.addEventListener("click", () => {
        dpViewMonth++;
        if (dpViewMonth > 11) {
          dpViewMonth = 0;
          dpViewYear++;
        }
        renderDateGrid();
      });
    }
    if (dpMonth) {
      dpMonth.addEventListener("change", () => {
        dpViewMonth = Number(dpMonth.value);
        renderDateGrid();
      });
    }
    if (dpYear) {
      dpYear.addEventListener("change", () => {
        dpViewYear = Number(dpYear.value);
        renderDateGrid();
      });
    }
    if (dpToday) {
      dpToday.addEventListener("click", () => {
        if (!activeDateInput) return;
        activeDateInput.value = todayKey();
        emitInputEvents(activeDateInput);
        closeAllPopovers();
      });
    }
    if (dpClear) {
      dpClear.addEventListener("click", () => {
        if (!activeDateInput) return;
        activeDateInput.value = "";
        emitInputEvents(activeDateInput);
        closeAllPopovers();
      });
    }
    if (tpClear) {
      tpClear.addEventListener("click", () => {
        if (!activeTimeInput) return;
        activeTimeInput.value = "";
        emitInputEvents(activeTimeInput);
        closeAllPopovers();
      });
    }
    if (tpNow) {
      tpNow.addEventListener("click", () => {
        if (!activeTimeInput) return;
        const now = new Date();
        tpSelH = String(now.getHours()).padStart(2, "0");
        tpSelM = String(now.getMinutes()).padStart(2, "0");
        activeTimeInput.value = `${tpSelH}:${tpSelM}`;
        emitInputEvents(activeTimeInput);
        closeAllPopovers();
      });
    }
    if (tpOk) {
      tpOk.addEventListener("click", () => {
        if (activeTimeInput) {
          activeTimeInput.value = `${tpSelH}:${tpSelM}`;
          emitInputEvents(activeTimeInput);
        }
        closeAllPopovers();
      });
    }

    document.addEventListener("click", (e) => {
      if (!datePop.hidden && !datePop.contains(e.target) && e.target !== activeDateTrigger && !activeDateTrigger?.contains(e.target)) {
        datePop.hidden = true;
        activeDateInput = null;
      }
      if (!timePop.hidden && !timePop.contains(e.target) && e.target !== activeTimeTrigger && !activeTimeTrigger?.contains(e.target)) {
        timePop.hidden = true;
        activeTimeInput = null;
      }
      if (selectPop && !selectPop.hidden && !selectPop.contains(e.target) && e.target !== activeSelectTrigger && !activeSelectTrigger?.contains(e.target)) {
        selectPop.hidden = true;
        activeSelectEl = null;
        activeSelectTrigger = null;
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && (!datePop.hidden || !timePop.hidden || (selectPop && !selectPop.hidden))) closeAllPopovers();
    });
    window.addEventListener("resize", closeAllPopovers);

    // Themed rounded custom dropdown popover for selects (Skincare & dynamic cards)
    const nativeSelectValDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");

    const openSelectPopover = (sel, triggerBtn) => {
      if (!selectPop || !spList) return;
      const wasSame = !selectPop.hidden && activeSelectEl === sel;
      closeAllPopovers();
      if (wasSame) return;
      activeSelectEl = sel;
      activeSelectTrigger = triggerBtn;

      const curVal = nativeSelectValDesc ? nativeSelectValDesc.get.call(sel) : sel.value;
      const opts = Array.from(sel.options);
      spList.innerHTML = "";

      opts.forEach((opt) => {
        const isAction = opt.value === "__add_custom__";
        const isSel = !isAction && opt.value === curVal;
        const isCustomSkin = opt.dataset && opt.dataset.customSkinStep === "1";

        const row = document.createElement("div");
        row.className = "flex items-center gap-1";

        const itemBtn = document.createElement("button");
        itemBtn.type = "button";
        itemBtn.className = `rebrain-select-option ${isSel ? "is-selected" : ""} ${isAction ? "is-action" : ""}`;
        itemBtn.innerHTML = `<span class="truncate">${escapeHtml(opt.textContent || opt.label || opt.value)}</span>${
          isSel ? `<span class="material-symbols-outlined text-[15px] shrink-0">check</span>` : ""
        }`;
        itemBtn.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          sel.value = opt.value;
          sel.dispatchEvent(new Event("change", { bubbles: true }));
          closeAllPopovers();
        });
        row.appendChild(itemBtn);

        if (isCustomSkin) {
          const delBtn = document.createElement("button");
          delBtn.type = "button";
          delBtn.title = "Remover descrição personalizada";
          delBtn.className = "p-1.5 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-error cursor-pointer shrink-0";
          delBtn.innerHTML = `<span class="material-symbols-outlined text-[14px]">close</span>`;
          delBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            removeCustomSkinStep(opt.value);
            closeAllPopovers();
          });
          row.appendChild(delBtn);
        }

        spList.appendChild(row);
      });

      const rect = triggerBtn.getBoundingClientRect();
      selectPop.style.minWidth = `${Math.max(190, Math.round(rect.width))}px`;
      positionPopover(selectPop, triggerBtn);
    };

    enhanceThemedSelect = (sel, opts = {}) => {
      if (!sel || sel.dataset.rbSelectBound || !selectPop) return;
      sel.dataset.rbSelectBound = "1";
      const origClass = sel.className || "";
      const layoutClasses = origClass
        .split(/\s+/)
        .filter((c) => /^(col-span-|sm:col-span-|md:col-span-|lg:col-span-|w-|flex-|min-w-)/.test(c))
        .join(" ");

      const btn = document.createElement("button");
      btn.type = "button";
      const padClass = opts.compact ? "text-[11px] px-2.5 py-1" : "text-label-sm px-2.5 py-2";
      btn.className = `${layoutClasses} inline-flex items-center justify-between gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface hover:border-vibrant-rose text-left ${padClass} transition-colors cursor-pointer`.trim();
      btn.setAttribute("aria-haspopup", "listbox");
      if (sel.getAttribute("aria-label")) btn.setAttribute("aria-label", sel.getAttribute("aria-label"));

      const lblSpan = document.createElement("span");
      lblSpan.className = "truncate";
      const icoSpan = document.createElement("span");
      icoSpan.className = "material-symbols-outlined text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0";
      icoSpan.textContent = "expand_more";
      btn.appendChild(lblSpan);
      btn.appendChild(icoSpan);

      const syncLabel = () => {
        const curVal = nativeSelectValDesc ? nativeSelectValDesc.get.call(sel) : sel.value;
        const chosen = Array.from(sel.options).find((o) => o.value === curVal) || sel.options[0];
        lblSpan.textContent = chosen ? chosen.textContent : "";
      };

      sel._rbSyncLabel = syncLabel;

      if (nativeSelectValDesc) {
        Object.defineProperty(sel, "value", {
          configurable: true,
          get() {
            return nativeSelectValDesc.get.call(this);
          },
          set(v) {
            nativeSelectValDesc.set.call(this, v);
            syncLabel();
          }
        });
      }

      sel.classList.add("hidden");
      sel.insertAdjacentElement("afterend", btn);
      syncLabel();

      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openSelectPopover(sel, btn);
      });
    };

    document.querySelectorAll("select[data-themed-select]").forEach((sel) => enhanceThemedSelect(sel));
    document.querySelectorAll("select[data-skin-status-change]").forEach((sel) => enhanceThemedSelect(sel, { compact: true }));

    // Enhance every native <input type="date"> and <input type="time"> in the app
    const nativeValDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    document.querySelectorAll('input[type="date"], input[type="time"]').forEach((inp) => {
      if (inp.dataset.rbPickerBound || inp.id === "journal-date-input") return;
      inp.dataset.rbPickerBound = "1";
      const isDate = inp.type === "date";
      const origClass = inp.className || "";
      const colSpanClasses = origClass
        .split(/\s+/)
        .filter((c) => /^(col-span-|sm:col-span-|md:col-span-|lg:col-span-|w-|flex-|min-w-)/.test(c))
        .join(" ");

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `${colSpanClasses} inline-flex items-center justify-between gap-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface hover:border-vibrant-rose text-left font-mono text-[12px] px-2.5 py-2 transition-colors cursor-pointer`.trim();
      btn.title = inp.title || (isDate ? "Selecionar data" : "Selecionar horário");

      const lblSpan = document.createElement("span");
      lblSpan.className = "truncate";
      const icoSpan = document.createElement("span");
      icoSpan.className = "material-symbols-outlined text-[16px] text-light-primary dark:text-soft-neon-pink shrink-0";
      icoSpan.textContent = isDate ? "calendar_month" : "schedule";
      btn.appendChild(lblSpan);
      btn.appendChild(icoSpan);

      const syncLabel = () => {
        const raw = nativeValDesc.get.call(inp);
        if (isDate) {
          const fmt = formatDateDisplay(raw);
          lblSpan.textContent = fmt || "Data";
          lblSpan.classList.toggle("opacity-55", !fmt);
        } else {
          lblSpan.textContent = raw || "Horário";
          lblSpan.classList.toggle("opacity-55", !raw);
        }
      };

      // Hook .value setter so programmatic assignments (e.g. inp.value = todayKey()) auto-update the button!
      Object.defineProperty(inp, "value", {
        configurable: true,
        get() {
          return nativeValDesc.get.call(this);
        },
        set(v) {
          nativeValDesc.set.call(this, v);
          syncLabel();
        }
      });

      inp.removeAttribute("required");
      inp.classList.add("hidden");
      inp.insertAdjacentElement("afterend", btn);
      syncLabel();

      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isDate) openDatePopover(inp, btn);
        else openTimePopover(inp, btn);
      });
    });
  }

  // ==================== ATMOSPHERIC THEME ANIMATIONS & MOUSE TRAIL ENGINE ====================
  const SPECIAL_AMBIENT_THEMES = new Set(["vampiresco", "floresta", "princesas", "fofinho", "bruxa"]);

  function buildAmbientLayerForTheme(themeId) {
    const layer = document.getElementById("theme-ambient-layer");
    if (!layer) return;
    layer.innerHTML = "";
    if (!state.themeAmbientAnimations || !SPECIAL_AMBIENT_THEMES.has(themeId)) return;

    const frag = document.createDocumentFragment();
    const rand = (min, max) => min + Math.random() * (max - min);

    if (themeId === "vampiresco") {
      // Gliding gothic bats
      const batSvg = (color) =>
        `<svg viewBox="0 0 40 22" width="100%" height="100%" fill="${color}"><path d="M20 9 L17 4 L15 10 C10 7 4 8 1 13 C5 13 8 15 10 18 C13 15 16 15 20 20 C24 15 27 15 30 18 C32 15 35 13 39 13 C36 8 30 7 25 10 L23 4 Z"/></svg>`;
      for (let i = 0; i < 9; i++) {
        const el = document.createElement("div");
        el.className = "ambient-floater ambient-bat";
        const size = Math.round(rand(22, 38));
        el.style.width = `${size}px`;
        el.style.height = `${Math.round(size * 0.56)}px`;
        el.style.top = `${Math.round(rand(8, 86))}vh`;
        el.style.animationDuration = `${rand(14, 25).toFixed(1)}s`;
        el.style.animationDelay = `${(-rand(0, 22)).toFixed(1)}s`;
        el.style.setProperty("--amb-op", rand(0.24, 0.44).toFixed(2));
        el.innerHTML = batSvg(i % 2 === 0 ? "#991B1B" : "#450A0A");
        frag.appendChild(el);
      }
    } else if (themeId === "floresta") {
      // Drifting botanical leaves + glowing golden fireflies
      const leafSvg = (fill) =>
        `<svg viewBox="0 0 28 28" width="100%" height="100%"><path d="M4 4 C14 4 23 10 24 22 C13 23 5 16 4 4 Z" fill="${fill}"/><path d="M5 5 L20 19" stroke="#FEF08A" stroke-opacity="0.55" stroke-width="1.2" stroke-linecap="round"/></svg>`;
      const leafColors = ["#10B981", "#059669", "#34D399", "#65A30D"];
      for (let i = 0; i < 8; i++) {
        const el = document.createElement("div");
        el.className = "ambient-floater ambient-leaf";
        const size = Math.round(rand(18, 28));
        el.style.width = `${size}px`;
        el.style.height = `${size}px`;
        el.style.left = `${Math.round(rand(4, 94))}vw`;
        el.style.animationDuration = `${rand(13, 23).toFixed(1)}s`;
        el.style.animationDelay = `${(-rand(0, 20)).toFixed(1)}s`;
        el.style.setProperty("--amb-op", rand(0.26, 0.44).toFixed(2));
        el.innerHTML = leafSvg(leafColors[i % leafColors.length]);
        frag.appendChild(el);
      }
      for (let i = 0; i < 8; i++) {
        const ff = document.createElement("div");
        ff.className = "ambient-floater ambient-firefly";
        const sz = Math.round(rand(6, 11));
        ff.style.width = `${sz}px`;
        ff.style.height = `${sz}px`;
        ff.style.left = `${Math.round(rand(6, 94))}vw`;
        ff.style.top = `${Math.round(rand(12, 88))}vh`;
        ff.style.animationDuration = `${rand(4.5, 9).toFixed(1)}s`;
        ff.style.animationDelay = `${(-rand(0, 8)).toFixed(1)}s`;
        frag.appendChild(ff);
      }
    } else if (themeId === "princesas") {
      // Floating crowns, bows/ribbons & royal sparkles
      const crownSvg = `<svg viewBox="0 0 32 24" width="100%" height="100%"><path d="M3 20 L6 7 L13 13 L16 5 L19 13 L26 7 L29 20 Z" fill="#FBBF24" stroke="#DB2777" stroke-width="1.3" stroke-linejoin="round"/><circle cx="6" cy="5.5" r="1.6" fill="#F472B6"/><circle cx="16" cy="3.5" r="1.8" fill="#C084FC"/><circle cx="26" cy="5.5" r="1.6" fill="#F472B6"/></svg>`;
      const bowSvg = `<svg viewBox="0 0 34 24" width="100%" height="100%"><path d="M17 12 C11 4 3 5 4 12 C5 18 12 17 17 12 Z M17 12 C23 4 31 5 30 12 C29 18 22 17 17 12 Z" fill="#F472B6" stroke="#BE185D" stroke-width="1.1"/><path d="M15 13 L11 22 M19 13 L23 22" stroke="#EC4899" stroke-width="2" stroke-linecap="round"/><circle cx="17" cy="12" r="2.6" fill="#FDE68A"/></svg>`;
      const starSvg = `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 1 L14.5 9.5 L23 12 L14.5 14.5 L12 23 L9.5 14.5 L1 12 L9.5 9.5 Z" fill="#FCD34D"/></svg>`;
      for (let i = 0; i < 11; i++) {
        const el = document.createElement("div");
        el.className = "ambient-floater ambient-princess";
        const kind = i % 3;
        const size = kind === 2 ? Math.round(rand(14, 20)) : Math.round(rand(22, 32));
        el.style.width = `${size}px`;
        el.style.height = `${Math.round(size * 0.78)}px`;
        el.style.left = `${Math.round(rand(4, 94))}vw`;
        el.style.animationDuration = `${rand(14, 25).toFixed(1)}s`;
        el.style.animationDelay = `${(-rand(0, 22)).toFixed(1)}s`;
        el.style.setProperty("--amb-op", rand(0.26, 0.44).toFixed(2));
        el.innerHTML = kind === 0 ? crownSvg : kind === 1 ? bowSvg : starSvg;
        frag.appendChild(el);
      }
    } else if (themeId === "fofinho") {
      // Pastel clouds (baby blue & white), wrapped candies, cupcakes & pastel hearts
      const cloudSvg = (fill) =>
        `<svg viewBox="0 0 46 28" width="100%" height="100%"><path d="M11 25 C5.5 25 2 21.5 2 17 C2 13 5 9.8 9 9.2 C10.8 4.8 15.2 2 20.5 2 C27 2 32.2 6.8 32.8 13 C36.8 13.5 40 16.5 40 20.2 C40 23.2 37.4 25 33.8 25 Z" fill="${fill}"/></svg>`;
      const candySvg = (c1, c2) =>
        `<svg viewBox="0 0 36 22" width="100%" height="100%"><polygon points="2,6 10,11 2,16" fill="${c2}"/><polygon points="34,6 26,11 34,16" fill="${c2}"/><ellipse cx="18" cy="11" rx="9" ry="7" fill="${c1}"/><path d="M13 6 Q18 11 13 16 M23 6 Q18 11 23 16" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="1.6" fill="none"/></svg>`;
      const cupcakeSvg = `<svg viewBox="0 0 28 30" width="100%" height="100%"><path d="M6 17 L9 27 L19 27 L22 17 Z" fill="#FDE047"/><path d="M4 17 C4 11 8 8 14 8 C20 8 24 11 24 17 Z" fill="#F9A8D4"/><circle cx="14" cy="6.5" r="2.6" fill="#93C5FD"/></svg>`;
      const heartSvg = (fill) =>
        `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 21 C12 21 3 15 3 9 C3 6 5.5 4 8.2 4 C10 4 11.4 5 12 6.4 C12.6 5 14 4 15.8 4 C18.5 4 21 6 21 9 C21 15 12 21 12 21 Z" fill="${fill}"/></svg>`;

      for (let i = 0; i < 12; i++) {
        const el = document.createElement("div");
        el.className = "ambient-floater ambient-kawaii";
        const kind = i % 4;
        const size = kind === 0 ? Math.round(rand(34, 52)) : Math.round(rand(22, 32));
        el.style.width = `${size}px`;
        el.style.height = `${Math.round(size * 0.72)}px`;
        el.style.top = `${Math.round(rand(6, 88))}vh`;
        el.style.animationDuration = `${rand(16, 28).toFixed(1)}s`;
        el.style.animationDelay = `${(-rand(0, 26)).toFixed(1)}s`;
        el.style.setProperty("--amb-op", rand(0.32, 0.52).toFixed(2));
        if (kind === 0) el.innerHTML = cloudSvg(i % 8 === 0 ? "#BAE6FD" : "#FFFFFF");
        else if (kind === 1) el.innerHTML = candySvg("#F9A8D4", "#FEF08A");
        else if (kind === 2) el.innerHTML = cupcakeSvg;
        else el.innerHTML = heartSvg(i % 3 === 0 ? "#93C5FD" : i % 3 === 1 ? "#F9A8D4" : "#FDE047");
        frag.appendChild(el);
      }
    } else if (themeId === "bruxa") {
      // Chapéus de bruxa, poções brilhantes, luas crescentes e estrelas místicas
      const hatSvg = `<svg viewBox="0 0 36 28" width="100%" height="100%"><path d="M9 22 L18 3 L27 22 Z" fill="#4C1D95" stroke="#C084FC" stroke-width="1.2"/><ellipse cx="18" cy="22" rx="16" ry="3.6" fill="#2E1065" stroke="#C084FC" stroke-width="1.1"/><rect x="13" y="16" width="10" height="3" rx="1" fill="#FBBF24"/></svg>`;
      const potionSvg = `<svg viewBox="0 0 26 30" width="100%" height="100%"><rect x="10" y="3" width="6" height="5" rx="1" fill="#C084FC"/><circle cx="13" cy="18" r="9" fill="#1E1B4B" stroke="#C084FC" stroke-width="1.3"/><path d="M5.5 19 A8 8 0 0 0 20.5 19 Z" fill="#10B981"/><circle cx="11" cy="15" r="1.4" fill="#6EE7B7"/><circle cx="15" cy="13" r="1.1" fill="#A7F3D0"/></svg>`;
      const moonSvg = `<svg viewBox="0 0 26 26" width="100%" height="100%"><path d="M16 3 A10 10 0 1 0 23 19 A8 8 0 1 1 16 3 Z" fill="#FDE047"/></svg>`;
      for (let i = 0; i < 11; i++) {
        const el = document.createElement("div");
        el.className = "ambient-floater ambient-princess";
        const kind = i % 3;
        const size = kind === 2 ? Math.round(rand(18, 26)) : Math.round(rand(24, 34));
        el.style.width = `${size}px`;
        el.style.height = `${Math.round(size * 0.9)}px`;
        el.style.left = `${Math.round(rand(4, 94))}vw`;
        el.style.animationDuration = `${rand(14, 26).toFixed(1)}s`;
        el.style.animationDelay = `${(-rand(0, 22)).toFixed(1)}s`;
        el.style.setProperty("--amb-op", rand(0.26, 0.44).toFixed(2));
        el.innerHTML = kind === 0 ? hatSvg : kind === 1 ? potionSvg : moonSvg;
        frag.appendChild(el);
      }
    }

    layer.appendChild(frag);
  }

  function applyThemeEffects() {
    const themeId = state.themeColor || "rosa";
    const enableCursor = state.customThemeCursor !== false && SPECIAL_AMBIENT_THEMES.has(themeId);
    document.documentElement.setAttribute("data-theme-cursor", enableCursor ? "on" : "off");

    const curToggle = document.getElementById("cfg-theme-cursor-toggle");
    if (curToggle) curToggle.checked = state.customThemeCursor !== false;
    const animToggle = document.getElementById("cfg-theme-anim-toggle");
    if (animToggle) animToggle.checked = state.themeAmbientAnimations !== false;

    buildAmbientLayerForTheme(themeId);
  }

  function initThemeEffectsEngine() {
    const curToggle = document.getElementById("cfg-theme-cursor-toggle");
    const animToggle = document.getElementById("cfg-theme-anim-toggle");

    if (curToggle) {
      curToggle.addEventListener("change", () => {
        state.customThemeCursor = !!curToggle.checked;
        applyThemeEffects();
        scheduleSave();
        showToast(state.customThemeCursor ? "Cursor temático e rastro ativados ✨" : "Cursor padrão restaurado.");
      });
    }
    if (animToggle) {
      animToggle.addEventListener("change", () => {
        state.themeAmbientAnimations = !!animToggle.checked;
        applyThemeEffects();
        scheduleSave();
        showToast(state.themeAmbientAnimations ? "Animações do tema ativadas!" : "Animações flutuantes pausadas.");
      });
    }

    // Smooth mouse trail particle spawner (only on desktop mouse + special themes + cursor toggle ON)
    let lastSpawn = 0;
    let liveParticles = 0;
    let lastX = 0;
    let lastY = 0;

    document.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType !== "mouse") return;
        if (state.customThemeCursor === false) return;
        const themeId = state.themeColor || "rosa";
        if (!SPECIAL_AMBIENT_THEMES.has(themeId)) return;
        const focusOverlay = document.getElementById("stopwatch-focus-overlay");
        if (focusOverlay && !focusOverlay.hidden) return;

        const now = performance.now();
        const dist = Math.hypot(e.clientX - lastX, e.clientY - lastY);
        if (now - lastSpawn < 44 || dist < 10 || liveParticles > 26) return;
        lastSpawn = now;
        const vx = (e.clientX - lastX) * 0.22;
        const vy = (e.clientY - lastY) * 0.22;
        lastX = e.clientX;
        lastY = e.clientY;

        const p = document.createElement("span");
        p.className = "theme-trail-particle";
        p.style.left = `${e.clientX}px`;
        p.style.top = `${e.clientY}px`;

        if (themeId === "princesas") {
          // Pozinho mágico dourado, rosa e lilás
          const glyphs = ["✦", "✨", "★", "·", "✧"];
          const colors = ["#FBBF24", "#F472B6", "#C084FC", "#FDE68A", "#EC4899"];
          p.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
          p.style.color = colors[Math.floor(Math.random() * colors.length)];
          p.style.fontSize = `${10 + Math.random() * 8}px`;
          p.style.textShadow = "0 0 8px rgba(251, 191, 36, 0.75)";
          p.style.setProperty("--tr-dx", `${(Math.random() - 0.5) * 32 - vx * 0.4}px`);
          p.style.setProperty("--tr-dy", `${8 + Math.random() * 24}px`);
          p.style.setProperty("--tr-rot", `${(Math.random() - 0.5) * 140}deg`);
          p.style.setProperty("--tr-dur", `${580 + Math.random() * 340}ms`);
        } else if (themeId === "vampiresco") {
          // Ventinho de morceguinho voando + mini morcego ocasional
          if (Math.random() < 0.28) {
            p.innerHTML = `<svg viewBox="0 0 28 16" width="16" height="10" fill="#DC2626"><path d="M14 7 L12 3 L10 7 C7 5 3 6 1 9 C4 9 6 11 7 13 C9 11 11 11 14 14 C17 11 19 11 21 13 C22 11 24 9 27 9 C25 6 21 5 18 7 L16 3 Z"/></svg>`;
          } else {
            // Subtle wind swirl SVG
            p.innerHTML = `<svg viewBox="0 0 26 12" width="18" height="9" fill="none" stroke="${Math.random() < 0.5 ? "#EF4444" : "#9F1239"}" stroke-width="1.6" stroke-linecap="round"><path d="M2 8 Q10 2 18 7 T24 4"/></svg>`;
          }
          p.style.setProperty("--tr-dx", `${-vx * 1.4 + (Math.random() - 0.5) * 20}px`);
          p.style.setProperty("--tr-dy", `${-vy * 1.1 - 10 - Math.random() * 14}px`);
          p.style.setProperty("--tr-rot", `${(Math.random() - 0.5) * 55}deg`);
          p.style.setProperty("--tr-dur", `${520 + Math.random() * 260}ms`);
        } else if (themeId === "floresta") {
          // Vaga-lumes dourados + folhinhas esmeralda
          if (Math.random() < 0.35) {
            p.innerHTML = `<svg viewBox="0 0 18 18" width="12" height="12"><path d="M2 2 C9 2 15 6 16 15 C8 16 3 11 2 2 Z" fill="#10B981"/></svg>`;
          } else {
            p.style.width = "7px";
            p.style.height = "7px";
            p.style.borderRadius = "9999px";
            p.style.background = "#FEF08A";
            p.style.boxShadow = "0 0 10px 3px rgba(251, 191, 36, 0.85)";
          }
          p.style.setProperty("--tr-dx", `${(Math.random() - 0.5) * 28}px`);
          p.style.setProperty("--tr-dy", `${-14 - Math.random() * 24}px`);
          p.style.setProperty("--tr-rot", `${(Math.random() - 0.5) * 110}deg`);
          p.style.setProperty("--tr-dur", `${650 + Math.random() * 340}ms`);
        } else if (themeId === "fofinho") {
          // Coraçõezinhos, estrelinhas e docinhos pastel (rosa, azul bebê, amarelo)
          const glyphs = ["♥", "✦", "★", "☁", "✿"];
          const colors = ["#F472B6", "#60A5FA", "#FACC15", "#F9A8D4", "#93C5FD"];
          p.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
          p.style.color = colors[Math.floor(Math.random() * colors.length)];
          p.style.fontSize = `${10 + Math.random() * 7}px`;
          p.style.setProperty("--tr-dx", `${(Math.random() - 0.5) * 28}px`);
          p.style.setProperty("--tr-dy", `${-12 - Math.random() * 22}px`);
          p.style.setProperty("--tr-rot", `${(Math.random() - 0.5) * 80}deg`);
          p.style.setProperty("--tr-dur", `${620 + Math.random() * 300}ms`);
        } else if (themeId === "bruxa") {
          // Bolhinhas borbulhantes de poção verde/roxa + faíscas místicas subindo do caldeirãozinho
          if (Math.random() < 0.65) {
            const sz = 6 + Math.random() * 6;
            const isGreen = Math.random() < 0.62;
            p.style.width = `${sz}px`;
            p.style.height = `${sz}px`;
            p.style.borderRadius = "9999px";
            p.style.border = `1.5px solid ${isGreen ? "#34D399" : "#C084FC"}`;
            p.style.background = isGreen ? "rgba(16, 185, 129, 0.35)" : "rgba(192, 132, 252, 0.35)";
            p.style.boxShadow = isGreen ? "0 0 8px rgba(52, 211, 153, 0.7)" : "0 0 8px rgba(192, 132, 252, 0.7)";
          } else {
            p.textContent = Math.random() < 0.5 ? "✦" : "☾";
            p.style.color = Math.random() < 0.5 ? "#34D399" : "#FDE047";
            p.style.fontSize = `${10 + Math.random() * 6}px`;
            p.style.textShadow = "0 0 8px rgba(168, 85, 247, 0.8)";
          }
          p.style.setProperty("--tr-dx", `${(Math.random() - 0.5) * 26}px`);
          p.style.setProperty("--tr-dy", `${-18 - Math.random() * 26}px`);
          p.style.setProperty("--tr-rot", `${(Math.random() - 0.5) * 90}deg`);
          p.style.setProperty("--tr-dur", `${640 + Math.random() * 340}ms`);
        }

        document.body.appendChild(p);
        liveParticles++;
        const cleanupMs = parseInt(p.style.getPropertyValue("--tr-dur"), 10) || 760;
        setTimeout(() => {
          p.remove();
          liveParticles = Math.max(0, liveParticles - 1);
        }, cleanupMs + 40);
      },
      { passive: true }
    );
  }

  // ==================== XP, NÍVEIS & LOJA DE RECOMPENSAS PESSOAIS ====================
  const XP_LEVEL_TITLES = [
    "Despertar", "Curiosa", "Focada", "Constante", "Estrategista",
    "Mente Ágil", "Luminosa", "Mestra Cognitiva", "Alquimista Mental",
    "Visionária", "Sábia", "Lendária"
  ];

  const XP_EARN_RULES = [
    { icon: "timer", label: "Cronômetro de Foco (Estudos, Leitura, Idiomas, Hobbies)", value: "+2 XP / min" },
    { icon: "checklist", label: "Concluir uma tarefa na Agenda", value: "+10 XP" },
    { icon: "task_alt", label: "Marcar um hábito concluído", value: "+15 XP" },
    { icon: "edit_calendar", label: "Registrar entrada no Diário", value: "+20 XP" },
    { icon: "volunteer_activism", label: "Registrar Bíblia / Devocional", value: "+20 XP" },
    { icon: "keyboard", label: "Finalizar sessão de Digitação", value: "+20 XP" },
    { icon: "fitness_center", label: "Registrar Exercício Físico", value: "+25 XP" },
    { icon: "menu_book", label: "Criar Caderno, Gravar Áudio ou Melhorar com IA", value: "+25 a +35 XP" },
    { icon: "extension", label: "Vencer um Jogo Cognitivo do dia", value: "+30 a +50 XP" }
  ];

  function getLevelTitle(lvl) {
    if (lvl <= XP_LEVEL_TITLES.length) {
      return XP_LEVEL_TITLES[Math.max(0, lvl - 1)];
    }
    return `Elo Estrela ${lvl - XP_LEVEL_TITLES.length}`;
  }

  function renderXPView() {
    const xpTotal = state.xp || 0;
    const xpSpent = getXpSpent();
    const xpAvail = getXpAvailable();
    const lvlInfo = computeLevelProgress(xpTotal);
    const { level, nextTarget, pctNext, missingNext, activePortal, isGateLocked } = lvlInfo;

    const availEl = document.getElementById("xp-view-available");
    const spentSub = document.getElementById("xp-view-spent-sub");
    const totalEl = document.getElementById("xp-view-total");
    const lvlTitleEl = document.getElementById("xp-view-level-title");
    const nextPctEl = document.getElementById("xp-view-next-pct");
    const lvlBarEl = document.getElementById("xp-view-level-bar");
    const nextLblEl = document.getElementById("xp-view-next-label");

    if (availEl) availEl.textContent = `${xpAvail.toLocaleString("pt-BR")} XP`;
    if (spentSub) spentSub.textContent = `${xpSpent.toLocaleString("pt-BR")} XP resgatados em recompensas`;
    if (totalEl) totalEl.textContent = `${xpTotal.toLocaleString("pt-BR")} XP`;
    if (lvlTitleEl) lvlTitleEl.textContent = `Nível ${level} · ${getLevelTitle(level)}`;
    if (nextPctEl) nextPctEl.textContent = isGateLocked ? "Portal 🔒" : `${pctNext}%`;
    if (lvlBarEl) lvlBarEl.style.width = `${isGateLocked ? 100 : pctNext}%`;
    if (nextLblEl) {
      nextLblEl.textContent = isGateLocked
        ? `🔒 XP pausado em ${activePortal.capXp.toLocaleString("pt-BR")} XP — conclua a Missão abaixo para destravar o Nível ${level + 1}!`
        : `Faltam ${missingNext.toLocaleString("pt-BR")} XP para o Nível ${level + 1} (${nextTarget.toLocaleString("pt-BR")} XP)`;
    }

    // 0. Active Ascension Mission Portal Card & Badges Wall
    const missionPill = document.getElementById("xp-mission-status-pill");
    const missionBadgePrev = document.getElementById("xp-mission-badge-preview");
    const missionTitle = document.getElementById("xp-mission-title");
    const missionDesc = document.getElementById("xp-mission-desc");
    const missionReqsEl = document.getElementById("xp-mission-reqs");
    const missionGateNote = document.getElementById("xp-mission-gate-note");
    const claimMissionBtn = document.getElementById("xp-claim-mission-btn");

    const allReqsMet = activePortal.reqs.every((r) => r.cur >= r.target);
    if (missionPill) {
      missionPill.textContent = isGateLocked ? "🔒 XP Pausado · Missão Obrigatória" : `Portal do Nível ${activePortal.portalLevel}`;
      missionPill.className = isGateLocked
        ? "font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-warning/20 text-warning font-semibold"
        : "font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container";
    }
    if (missionBadgePrev) missionBadgePrev.textContent = `Insígnia: ${activePortal.badgeEmoji} ${activePortal.badgeTitle}`;
    if (missionTitle) missionTitle.textContent = activePortal.title;
    if (missionDesc) missionDesc.textContent = activePortal.desc;
    if (missionReqsEl) {
      missionReqsEl.innerHTML = activePortal.reqs
        .map((r, idx) => {
          const ok = r.cur >= r.target;
          const pct = Math.min(100, Math.round((r.cur / Math.max(1, r.target)) * 100));
          const showActionBtn = r.action && (!ok || r.action.type === "quiz" || r.action.type === "learnings");
          const isPrimaryAction = !ok && r.action && (r.action.type === "quiz" || r.action.type === "learnings");
          return `<div class="p-3 rounded-lg border ${
            ok
              ? "bg-success/10 border-success/35"
              : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant"
          } flex flex-col gap-1.5">
            <div class="flex items-start justify-between gap-2 text-[12px]">
              <span class="inline-flex items-start gap-1.5 font-medium">
                <span class="material-symbols-outlined text-[16px] mt-0.5 shrink-0 ${ok ? "text-success" : "text-light-on-surface-variant"}">${ok ? "check_circle" : "radio_button_unchecked"}</span>
                <span>${escapeHtml(r.label)}</span>
              </span>
              <span class="font-mono text-[11px] font-semibold shrink-0 ${ok ? "text-success" : "text-light-primary dark:text-soft-neon-pink"}">${Math.min(r.cur, r.target)}/${r.target}</span>
            </div>
            ${r.sub ? `<p class="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant pl-5">${escapeHtml(r.sub)}</p>` : ""}
            <div class="w-full h-1.5 rounded-full bg-light-surface dark:bg-dark-surface overflow-hidden">
              <div class="h-full rounded-full ${ok ? "bg-success" : "bg-light-primary dark:bg-dark-primary"}" style="width:${pct}%"></div>
            </div>
            ${
              showActionBtn
                ? `<div class="flex items-center justify-end pt-0.5">
                    <button type="button" data-mission-action-idx="${idx}" class="px-3 py-1 rounded-full font-label text-[11px] transition-opacity cursor-pointer ${
                      isPrimaryAction
                        ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90"
                        : "border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface hover:border-vibrant-rose"
                    }">${escapeHtml(r.action.label)}</button>
                  </div>`
                : ""
            }
          </div>`;
        })
        .join("");

      missionReqsEl.querySelectorAll("[data-mission-action-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const req = activePortal.reqs[Number(btn.dataset.missionActionIdx)];
          if (!req || !req.action) return;
          if (req.action.type === "learnings") {
            openMissionLearningsModal(req.action.portalLevel || activePortal.portalLevel);
          } else if (req.action.type === "quiz") {
            openMissionQuizModal(req.action.portalLevel || activePortal.portalLevel, req.action.minScore || 3);
          } else if (req.action.type === "nav" && req.action.target) {
            navigateTo(req.action.target);
          }
        });
      });
    }
    if (missionGateNote) {
      missionGateNote.textContent = isGateLocked
        ? allReqsMet
          ? "Todos os requisitos concluídos! Clique para resgatar sua insígnia e liberar seu XP."
          : `Complete os requisitos acima para voltar a ganhar XP acima de ${activePortal.capXp.toLocaleString("pt-BR")} XP.`
        : `Você já pode adiantar os requisitos! Ao chegar em ${activePortal.capXp.toLocaleString("pt-BR")} XP, esta missão destrava o Nível ${activePortal.portalLevel + 1}.`;
    }
    if (claimMissionBtn) {
      const canClaim = allReqsMet && xpTotal >= xpRequiredForLevel(activePortal.portalLevel);
      claimMissionBtn.disabled = !canClaim;
      claimMissionBtn.textContent = canClaim
        ? `🏅 Concluir Missão & Ganhar ${activePortal.badgeEmoji}`
        : !allReqsMet
        ? "Cumpra os requisitos acima"
        : `Chegue ao Nível ${activePortal.portalLevel} (${xpRequiredForLevel(activePortal.portalLevel).toLocaleString("pt-BR")} XP)`;
      claimMissionBtn.onclick = () => {
        if (!canClaim) return;
        if (!Array.isArray(state.xpCompletedMissions)) state.xpCompletedMissions = [];
        const exists = state.xpCompletedMissions.some((x) => (typeof x === "string" ? x : x.id) === activePortal.id);
        if (!exists) {
          state.xpCompletedMissions.push({
            id: activePortal.id,
            portalLevel: activePortal.portalLevel,
            badgeEmoji: activePortal.badgeEmoji,
            badgeTitle: activePortal.badgeTitle,
            completedAt: todayKey()
          });
        }
        // Bonus celebration XP for completing the ascension mission!
        state.xp = (state.xp || 0) + 100;
        if (!Array.isArray(state.xpLog)) state.xpLog = [];
        state.xpLog.unshift({
          id: "xpl_" + uid(),
          points: 100,
          reason: `Missão de Ascensão: ${activePortal.badgeEmoji} ${activePortal.badgeTitle}`,
          date: todayKey(),
          time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
        });
        scheduleSave();
        renderHeaderAndDashboard();
        renderXPView();
        showToast(`🏅 Insígnia "${activePortal.badgeEmoji} ${activePortal.badgeTitle}" conquistada! Próximo nível destravado (+100 XP)!`);
      };
    }

    // Badges Wall (Mural de Insígnias)
    const badgesGrid = document.getElementById("xp-badges-grid");
    const badgesCountEl = document.getElementById("xp-badges-count");
    const earnedMap = new Map();
    (state.xpCompletedMissions || []).forEach((b) => {
      if (typeof b === "string") earnedMap.set(b, { id: b });
      else if (b && b.id) earnedMap.set(b.id, b);
    });
    if (badgesCountEl) badgesCountEl.textContent = `${earnedMap.size} conquistada(s)`;
    if (badgesGrid) {
      const showcaseLevels = [...FIXED_PORTAL_LEVELS, 15];
      if (activePortal.portalLevel > 15 && !showcaseLevels.includes(activePortal.portalLevel)) {
        showcaseLevels.push(activePortal.portalLevel);
      }
      badgesGrid.innerHTML = showcaseLevels
        .map((lv) => {
          const m = buildAscensionMission(lv);
          const earned = earnedMap.get(m.id);
          return `<div class="p-2.5 rounded-lg border flex items-center gap-2 ${
            earned
              ? "bg-light-primary-container/50 dark:bg-dark-primary-container/50 border-vibrant-rose/50"
              : "bg-light-surface-container/50 dark:bg-dark-surface-container/50 border-light-outline-variant dark:border-dark-outline-variant opacity-55"
          }">
            <span class="text-xl shrink-0 ${earned ? "" : "grayscale"}">${m.badgeEmoji}</span>
            <div class="min-w-0">
              <p class="font-label text-[11px] font-semibold truncate">${escapeHtml(m.badgeTitle)}</p>
              <p class="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${earned ? "Conquistada ✓" : `Portal Nível ${lv}`}</p>
            </div>
          </div>`;
        })
        .join("");
    }

    // 1. Rewards Grid (progressive unlock by level + XP cost)
    const gridEl = document.getElementById("xp-rewards-grid");
    if (gridEl) {
      const rewards = (state.xpRewards || [])
        .slice()
        .sort((a, b) => (Number(a.minLevel) || 1) - (Number(b.minLevel) || 1) || (Number(a.cost) || 0) - (Number(b.cost) || 0));
      gridEl.innerHTML = rewards.length
        ? rewards
            .map((r) => {
              const cost = Math.max(1, Number(r.cost) || 100);
              const minLvl = Math.max(1, Number(r.minLevel) || 1);
              const levelUnlocked = level >= minLvl;
              const canAfford = xpAvail >= cost;
              const canRedeem = levelUnlocked && canAfford;
              const pct = Math.min(100, Math.round((xpAvail / cost) * 100));
              const missing = Math.max(0, cost - xpAvail);
              const statusRight = !levelUnlocked
                ? `🔒 Libera no Nível ${minLvl}`
                : canAfford
                ? "Liberado! ✨"
                : `Faltam ${missing.toLocaleString("pt-BR")} XP`;
              const btnLabel = !levelUnlocked
                ? `🔒 Desbloqueia no Nível ${minLvl}`
                : canAfford
                ? "Resgatar recompensa ✨"
                : `Bloqueado (${pct}%)`;
              return `<div class="p-4 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${
                canRedeem
                  ? "bg-light-primary-container/25 dark:bg-dark-primary-container/25 border-vibrant-rose/45"
                  : !levelUnlocked
                  ? "bg-light-surface-container/60 dark:bg-dark-surface-container/60 border-light-outline-variant dark:border-dark-outline-variant opacity-80"
                  : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant"
              }">
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-start gap-2.5 min-w-0">
                    <span class="text-2xl leading-none shrink-0 mt-0.5 ${levelUnlocked ? "" : "grayscale opacity-75"}">${escapeHtml(r.emoji || "🎁")}</span>
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <span class="font-mono text-[10px] px-2 py-0.5 rounded-full ${
                          levelUnlocked
                            ? "bg-success/15 text-success"
                            : "bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant"
                        }">${levelUnlocked ? `🔓 Nível ${minLvl} ✓` : `🔒 Nível ${minLvl}`}</span>
                      </div>
                      <h3 class="font-title text-title-md leading-snug">${escapeHtml(r.title)}</h3>
                      ${r.note ? `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">${escapeHtml(r.note)}</p>` : ""}
                    </div>
                  </div>
                  <button type="button" data-del-reward="${escapeHtml(r.id)}" title="Remover recompensa" class="text-light-on-surface-variant hover:text-error cursor-pointer shrink-0">
                    <span class="material-symbols-outlined text-[16px]">close</span>
                  </button>
                </div>

                <div class="flex flex-col gap-1.5">
                  <div class="flex items-center justify-between text-[11px] font-mono">
                    <span class="font-semibold text-light-primary dark:text-soft-neon-pink">${cost.toLocaleString("pt-BR")} XP</span>
                    <span class="text-light-on-surface-variant dark:text-dark-on-surface-variant">${statusRight}</span>
                  </div>
                  <div class="w-full h-1.5 rounded-full bg-light-surface dark:bg-dark-surface overflow-hidden">
                    <div class="h-full rounded-full ${canRedeem ? "bg-success" : "bg-light-primary dark:bg-dark-primary"}" style="width:${levelUnlocked ? pct : Math.min(pct, 100)}%"></div>
                  </div>
                  <button type="button" data-redeem-reward="${escapeHtml(r.id)}" ${canRedeem ? "" : "disabled"} class="mt-1 w-full py-2 px-3 rounded-md font-label text-label-sm transition-opacity ${
                canRedeem
                  ? "bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 cursor-pointer"
                  : "bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant opacity-60 cursor-not-allowed"
              }">${btnLabel}</button>
                </div>
              </div>`;
            })
            .join("")
        : `<p class="col-span-full font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-4 text-center">Adicione acima suas recompensas pessoais (doce, compra de R$ 50, livro novo...).</p>`;

      gridEl.querySelectorAll("[data-redeem-reward]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const r = (state.xpRewards || []).find((x) => x.id === btn.dataset.redeemReward);
          if (!r) return;
          const minLvl = Math.max(1, Number(r.minLevel) || 1);
          if (level < minLvl) {
            showToast(`🔒 Esta recompensa desbloqueia ao atingir o Nível ${minLvl}!`);
            return;
          }
          const cost = Math.max(1, Number(r.cost) || 100);
          if (getXpAvailable() < cost) {
            showToast("XP disponível insuficiente para esta recompensa.");
            return;
          }
          openXpRedeemModal(r);
        });
      });

      gridEl.querySelectorAll("[data-del-reward]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.xpRewards = (state.xpRewards || []).filter((x) => x.id !== btn.dataset.delReward);
          scheduleSave();
          renderXPView();
          showToast("Recompensa removida.");
        });
      });
    }

    // 2. Levels Track (1 .. max(15, level + 4) — progressive curve & infinite Elo Estrela 13+)
    const trackEl = document.getElementById("xp-levels-track");
    if (trackEl) {
      const maxLvl = Math.max(15, level + 4);
      const isPortalLvl = (lv) => FIXED_PORTAL_LEVELS.includes(lv) || (lv >= 15 && lv % 5 === 0);
      const rewardsByLvl = new Map();
      (state.xpRewards || []).forEach((r) => {
        const ml = Math.max(1, Number(r.minLevel) || 1);
        if (!rewardsByLvl.has(ml)) rewardsByLvl.set(ml, []);
        rewardsByLvl.get(ml).push(r);
      });
      let html = "";
      for (let l = 1; l <= maxLvl; l++) {
        const req = xpRequiredForLevel(l);
        const reached = l <= level;
        const isCurrent = l === level;
        const portal = isPortalLvl(l);
        const portalDone = portal && earnedMap.has(`portal_${l}`);
        const estDays = getEstimatedDaysLabelForLevel(l);
        const lvlRewards = rewardsByLvl.get(l) || [];
        html += `<div class="p-3 rounded-lg border flex flex-col gap-1 ${
          isCurrent
            ? "bg-light-primary-container dark:bg-dark-primary-container border-vibrant-rose text-light-on-primary-container dark:text-dark-on-primary-container"
            : reached
            ? "bg-light-surface-container dark:bg-dark-surface-container border-success/40"
            : "bg-light-surface-container/50 dark:bg-dark-surface-container/50 border-light-outline-variant dark:border-dark-outline-variant opacity-75"
        }">
          <div class="flex items-center justify-between gap-1">
            <span class="font-label text-label-sm font-bold">Nível ${l}</span>
            <span class="font-mono text-[10px]">${isCurrent ? "★ Atual" : portalDone ? "🏅" : reached ? "✓" : portal ? "🔒 Portal" : "🔒"}</span>
          </div>
          <span class="font-body text-[12px] font-medium truncate">${escapeHtml(getLevelTitle(l))}</span>
          <span class="font-mono text-[11px] opacity-85">${req.toLocaleString("pt-BR")} XP · ${estDays}</span>
          ${
            lvlRewards.length
              ? `<span class="font-body text-[10px] truncate text-light-primary dark:text-soft-neon-pink">🎁 ${escapeHtml(lvlRewards[0].emoji || "")} ${escapeHtml(lvlRewards[0].title)}</span>`
              : ""
          }
        </div>`;
      }
      trackEl.innerHTML = html;
    }

    // 3. Earn Guide
    const earnEl = document.getElementById("xp-earn-guide");
    if (earnEl && !earnEl.dataset.ready) {
      earnEl.dataset.ready = "1";
      earnEl.innerHTML = XP_EARN_RULES.map(
        (rule) => `<div class="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
          <div class="flex items-center gap-2 min-w-0">
            <span class="material-symbols-outlined text-[18px] text-vibrant-rose dark:text-soft-neon-pink shrink-0">${rule.icon}</span>
            <span class="font-body text-[13px] leading-snug">${escapeHtml(rule.label)}</span>
          </div>
          <span class="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container shrink-0">${escapeHtml(rule.value)}</span>
        </div>`
      ).join("");
    }

    // 4. Redemptions History
    const redEl = document.getElementById("xp-redemptions-list");
    if (redEl) {
      const reds = state.xpRedemptions || [];
      redEl.innerHTML = reds.length
        ? reds
            .map((r) => {
              const dt = r.date ? r.date.split("-").reverse().slice(0, 2).join("/") : "";
              return `<div class="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="text-lg shrink-0">${escapeHtml(r.emoji || "🎁")}</span>
                  <div class="min-w-0">
                    <p class="font-body text-body-md font-medium truncate">${escapeHtml(r.title)}</p>
                    <p class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${dt}${r.time ? ` · ${r.time}` : ""} · -${Number(r.cost || 0).toLocaleString("pt-BR")} XP</p>
                    ${
                      r.excusedCount || r.scheduledLabel
                        ? `<p class="font-body text-[11px] text-light-primary dark:text-soft-neon-pink mt-0.5">${[
                            r.excusedCount ? `${r.excusedCount} hábito(s) dispensado(s)` : "",
                            r.scheduledLabel ? `📅 ${escapeHtml(r.scheduledLabel)}` : ""
                          ]
                            .filter(Boolean)
                            .join(" · ")}</p>`
                        : ""
                    }
                  </div>
                </div>
                <button type="button" data-refund-red="${escapeHtml(r.id)}" title="Estornar XP e cancelar resgate" class="px-2 py-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose font-label text-[11px] cursor-pointer shrink-0">Estornar</button>
              </div>`;
            })
            .join("")
        : `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-4 text-center">Nenhum resgate feito ainda. Quando liberar uma recompensa acima, ela fica registrada aqui!</p>`;

      redEl.querySelectorAll("[data-refund-red]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.xpRedemptions = (state.xpRedemptions || []).filter((x) => x.id !== btn.dataset.refundRed);
          scheduleSave();
          renderHeaderAndDashboard();
          renderXPView();
          showToast("Resgate estornado — XP devolvido ao seu saldo!");
        });
      });
    }

    // 5. Recent XP Log
    const logEl = document.getElementById("xp-history-log");
    if (logEl) {
      const logs = state.xpLog || [];
      logEl.innerHTML = logs.length
        ? logs
            .slice(0, 30)
            .map((l) => {
              const dt = l.date ? l.date.split("-").reverse().slice(0, 2).join("/") : "";
              return `<div class="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                <div class="min-w-0">
                  <p class="font-body text-[13px] truncate">${escapeHtml(l.reason || "Atividade")}</p>
                  <p class="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${dt}${l.time ? ` · ${l.time}` : ""}</p>
                </div>
                <span class="font-mono text-[12px] font-semibold text-success shrink-0">+${Number(l.points || 0)} XP</span>
              </div>`;
            })
            .join("")
        : `<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-4 text-center">Seus próximos ganhos de XP aparecerão detalhados aqui automaticamente.</p>`;
    }
  }

  function initXPRewardsView() {
    const toggleBtn = document.getElementById("xp-toggle-new-reward-btn");
    const form = document.getElementById("xp-new-reward-form");
    if (toggleBtn && form) {
      toggleBtn.addEventListener("click", () => {
        form.hidden = !form.hidden;
        if (!form.hidden) document.getElementById("xp-reward-title")?.focus();
      });
    }
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const emoji = (document.getElementById("xp-reward-emoji")?.value || "").trim() || "🎁";
        const title = (document.getElementById("xp-reward-title")?.value || "").trim();
        const cost = Math.max(10, parseInt(document.getElementById("xp-reward-cost")?.value || "800", 10) || 800);
        const minLevel = Math.max(1, parseInt(document.getElementById("xp-reward-min-level")?.value || "1", 10) || 1);
        const note = (document.getElementById("xp-reward-note")?.value || "").trim();
        if (!title) return;
        if (!Array.isArray(state.xpRewards)) state.xpRewards = [];
        state.xpRewards.push({ id: "rew_" + uid(), emoji, title, cost, minLevel, note });
        scheduleSave();
        renderXPView();
        form.reset();
        const emojiEl = document.getElementById("xp-reward-emoji");
        if (emojiEl) emojiEl.value = "🎁";
        const minLvlEl = document.getElementById("xp-reward-min-level");
        if (minLvlEl) minLvlEl.value = "2";
        form.hidden = true;
        showToast(`Recompensa "${emoji} ${title}" (${cost.toLocaleString("pt-BR")} XP · Nível ${minLevel}) criada!`);
      });
    }
  }

  // ==================== ISSUE #10: XP REDEEM MODAL (DISPENSAR HÁBITOS + AGENDAR MIMO) ====================
  let pendingRedeemReward = null;

  function isEveningHabit(h) {
    if (!h) return false;
    const ak = String(h.autoKey || "").toLowerCase();
    const nm = String(h.name || "").toLowerCase();
    if (["skincare_pm", "diario", "hobby", "exercicio", "planejar_noite"].includes(ak)) return true;
    return /noite|noturn|exerc|di[aá]rio|hobby|leitura|skincare.*noite/.test(nm);
  }

  function openXpRedeemModal(reward) {
    const modal = document.getElementById("xp-redeem-modal");
    if (!modal || !reward) return;
    pendingRedeemReward = reward;
    const cost = Math.max(1, Number(reward.cost) || 100);

    const emojiEl = document.getElementById("xp-redeem-emoji");
    const titleEl = document.getElementById("xp-redeem-title");
    const subEl = document.getElementById("xp-redeem-cost-sub");
    const listEl = document.getElementById("xp-redeem-habits-list");
    const schedCheck = document.getElementById("xp-redeem-schedule-check");
    const schedFields = document.getElementById("xp-redeem-schedule-fields");
    const actInp = document.getElementById("xp-redeem-activity-input");
    const dateInp = document.getElementById("xp-redeem-date-input");
    const timeInp = document.getElementById("xp-redeem-time-input");
    const durSel = document.getElementById("xp-redeem-duration-select");
    const hintEl = document.getElementById("xp-redeem-schedule-hint");

    if (emojiEl) emojiEl.textContent = reward.emoji || "🎁";
    if (titleEl) titleEl.textContent = reward.title || "Resgatar Recompensa";
    if (subEl) subEl.textContent = `-${cost.toLocaleString("pt-BR")} XP · Escolha como aproveitar sem culpa`;

    const today = todayKey();
    const items = (state.habits && state.habits.items) || [];
    const doneSet = new Set((state.habits && state.habits.completions && state.habits.completions[today]) || []);
    const skipMap = (state.habits && state.habits.skips && state.habits.skips[today]) || {};
    const pendingHabits = items.filter((h) => !doneSet.has(h.id) && !skipMap[h.id]);
    const isNightReward = /noite|filme|s[eé]rie|livre|descanso/i.test(`${reward.title || ""} ${reward.note || ""}`);

    if (listEl) {
      listEl.innerHTML = pendingHabits.length
        ? pendingHabits
            .map((h) => {
              const evening = isEveningHabit(h);
              const preCheck = isNightReward && evening;
              return `<label class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant cursor-pointer">
                <span class="inline-flex items-center gap-2 min-w-0">
                  <input type="checkbox" data-redeem-habit="${escapeHtml(h.id)}" data-evening-habit="${evening ? "1" : "0"}" ${preCheck ? "checked" : ""} class="w-4 h-4 rounded accent-vibrant-rose cursor-pointer">
                  <span class="font-body text-[13px] truncate">${escapeHtml(h.name)}</span>
                </span>
                ${evening ? `<span class="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-light-primary-container/70 dark:bg-dark-primary-container/70 text-light-on-primary-container dark:text-dark-on-primary-container shrink-0">🌙 noite</span>` : ""}
              </label>`;
            })
            .join("")
        : `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant py-1">Todos os seus hábitos de hoje já estão concluídos ou registrados!</p>`;
    }

    if (schedCheck) schedCheck.checked = isNightReward;
    if (schedFields) schedFields.hidden = !isNightReward;
    if (actInp) actInp.value = `${reward.emoji ? `${reward.emoji} ` : ""}${reward.title || ""}`.trim();
    if (dateInp) dateInp.value = today;
    if (timeInp) {
      const nowH = new Date().getHours();
      timeInp.value = isNightReward ? "20:00" : `${String(Math.min(22, nowH + 1)).padStart(2, "0")}:00`;
    }
    if (durSel) {
      durSel.value = isNightReward ? "120" : "60";
      if (typeof durSel._rbSyncLabel === "function") durSel._rbSyncLabel();
    }
    if (hintEl) {
      const gcalReady = !!(getGoogleCalendarToken() || state.googleRefreshToken);
      hintEl.textContent = gcalReady
        ? "✓ Google Agenda conectada: vamos criar o evento direto no seu calendário."
        : "Como a Google Agenda não está conectada agora, vamos salvar como tarefa especial em Lazer na aba Agenda.";
    }

    modal.hidden = false;
  }

  function initXpRedeemModal() {
    const modal = document.getElementById("xp-redeem-modal");
    const form = document.getElementById("xp-redeem-form");
    const closeBtn = document.getElementById("close-xp-redeem-modal-btn");
    const cancelBtn = document.getElementById("cancel-xp-redeem-btn");
    const pickEveningBtn = document.getElementById("xp-redeem-pick-evening");
    const pickAllBtn = document.getElementById("xp-redeem-pick-all");
    const pickNoneBtn = document.getElementById("xp-redeem-pick-none");
    const schedCheck = document.getElementById("xp-redeem-schedule-check");
    const schedFields = document.getElementById("xp-redeem-schedule-fields");

    const closeModal = () => {
      if (modal) modal.hidden = true;
      pendingRedeemReward = null;
    };
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (cancelBtn) cancelBtn.addEventListener("click", closeModal);
    if (modal) {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal();
      });
    }
    if (schedCheck && schedFields) {
      schedCheck.addEventListener("change", () => {
        schedFields.hidden = !schedCheck.checked;
      });
    }
    if (pickEveningBtn) {
      pickEveningBtn.addEventListener("click", () => {
        document.querySelectorAll("[data-redeem-habit]").forEach((cb) => {
          cb.checked = cb.dataset.eveningHabit === "1";
        });
      });
    }
    if (pickAllBtn) {
      pickAllBtn.addEventListener("click", () => {
        document.querySelectorAll("[data-redeem-habit]").forEach((cb) => {
          cb.checked = true;
        });
      });
    }
    if (pickNoneBtn) {
      pickNoneBtn.addEventListener("click", () => {
        document.querySelectorAll("[data-redeem-habit]").forEach((cb) => {
          cb.checked = false;
        });
      });
    }

    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const r = pendingRedeemReward;
        if (!r) return;
        const cost = Math.max(1, Number(r.cost) || 100);
        if (getXpAvailable() < cost) {
          showToast("XP disponível insuficiente para esta recompensa.");
          closeModal();
          return;
        }
        const confirmBtn = document.getElementById("confirm-xp-redeem-btn");
        if (confirmBtn) confirmBtn.disabled = true;

        try {
          const today = todayKey();
          const checkedHabitIds = Array.from(document.querySelectorAll("[data-redeem-habit]:checked")).map(
            (cb) => cb.dataset.redeemHabit
          );
          if (checkedHabitIds.length) {
            if (!state.habits.skips || typeof state.habits.skips !== "object") state.habits.skips = {};
            if (!state.habits.skips[today]) state.habits.skips[today] = {};
            const reason = `Recompensa resgatada: ${r.emoji || "🎁"} ${r.title}`;
            checkedHabitIds.forEach((hid) => {
              state.habits.skips[today][hid] = { reason, at: new Date().toISOString() };
            });
          }

          let scheduledLabel = "";
          if (schedCheck && schedCheck.checked) {
            const actTitle = (document.getElementById("xp-redeem-activity-input")?.value || "").trim() || `${r.emoji || "🎁"} ${r.title}`;
            const dateStr = (document.getElementById("xp-redeem-date-input")?.value || "").trim() || today;
            const timeStr = (document.getElementById("xp-redeem-time-input")?.value || "").trim() || "20:00";
            const durMins = Math.max(15, Number(document.getElementById("xp-redeem-duration-select")?.value) || 60);

            let createdInCalendar = false;
            const tok = await ensureValidGoogleToken(false);
            if (tok) {
              try {
                const startDt = new Date(`${dateStr}T${timeStr}:00`);
                const endDt = new Date(startDt.getTime() + durMins * 60000);
                const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo";
                const calRes = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
                  method: "POST",
                  headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
                  body: JSON.stringify({
                    summary: actTitle,
                    description: `Recompensa resgatada no Re-Brain (-${cost} XP). Aproveite sem culpa!`,
                    start: { dateTime: startDt.toISOString(), timeZone: tz },
                    end: { dateTime: endDt.toISOString(), timeZone: tz }
                  })
                });
                if (calRes.ok) {
                  createdInCalendar = true;
                  scheduledLabel = `${actTitle} (${dateStr.split("-").reverse().slice(0, 2).join("/")} às ${timeStr} · Agenda)`;
                  fetchGoogleCalendarEvents();
                }
              } catch {
                // fallback to task below
              }
            }
            if (!createdInCalendar) {
              await addAgendaTask({
                title: actTitle,
                category: "lazer",
                due: dateStr,
                dueTime: timeStr,
                notes: `Recompensa resgatada no Re-Brain (-${cost} XP)`,
                priority: 5
              });
              scheduledLabel = `${actTitle} (${dateStr.split("-").reverse().slice(0, 2).join("/")} às ${timeStr} · Tarefas)`;
            }
          }

          if (!Array.isArray(state.xpRedemptions)) state.xpRedemptions = [];
          state.xpRedemptions.unshift({
            id: "red_" + uid(),
            rewardId: r.id,
            emoji: r.emoji || "🎁",
            title: r.title,
            note: r.note || "",
            cost,
            excusedCount: checkedHabitIds.length,
            scheduledLabel,
            date: today,
            time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
          });

          scheduleSave();
          renderHabits();
          renderRoutine();
          renderHomeWeeklyHabitsOverview();
          renderHeaderAndDashboard();
          renderXPView();
          playSoftChime("done");
          closeModal();

          const extras = [
            checkedHabitIds.length ? `${checkedHabitIds.length} hábito(s) dispensado(s)` : "",
            scheduledLabel ? "agendado no lugar" : ""
          ]
            .filter(Boolean)
            .join(" + ");
          showToast(`🎉 "${r.title}" liberada!${extras ? ` (${extras})` : " Aproveite sem culpa!"}`);
        } finally {
          if (confirmBtn) confirmBtn.disabled = false;
        }
      });
    }
  }

  // ==================== ISSUE #20: TELA DE ABERTURA IMERSIVA + CLIMA + FOCO DO DIA ====================
  const WELCOME_QUOTES = [
    { text: "Pequenos gestos repetidos todos os dias constroem resultados extraordinários.", author: "Constância Diária" },
    { text: "Clareza mental nasce quando escolhemos o que realmente importa hoje.", author: "Re-Brain" },
    { text: "Você não precisa fazer tudo hoje — apenas dar o próximo passo com presença.", author: "Foco Calmo" },
    { text: "A disciplina gentil vence a motivação passageira todos os dias.", author: "Hábitos & Mente" },
    { text: "Cuide da sua mente como um jardim: regue bons pensamentos e celebre cada broto.", author: "Re-Brain" },
    { text: "Descansar também faz parte do progresso de quem constrói algo duradouro.", author: "Ritmo Sustentável" },
    { text: "Cada página lida, cada minuto de foco e cada palavra praticada somam quem você está se tornando.", author: "Evolução Contínua" },
    { text: "Comece devagar, mantenha o ritmo e confie no poder do tempo a seu favor.", author: "Re-Brain" }
  ];

  function weatherCodeToMeta(code) {
    const c = Number(code);
    if (c === 0) return { icon: "☀️", label: "Céu limpo" };
    if (c <= 3) return { icon: "⛅", label: "Parcialmente nublado" };
    if (c === 45 || c === 48) return { icon: "🌫️", label: "Neblina" };
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return { icon: "🌧️", label: "Chuva" };
    if (c >= 71 && c <= 77) return { icon: "❄️", label: "Neve" };
    if (c >= 95) return { icon: "⛈️", label: "Tempestade" };
    return { icon: "🌤️", label: "Tempo bom" };
  }

  async function fetchWelcomeWeather(askGeoIfMissing = false) {
    const txtEl = document.getElementById("welcome-weather-text");
    if (!txtEl) return;

    const loadByCoords = async (lat, lon, cityName = "") => {
      try {
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,weather_code&timezone=auto`
        );
        const data = await res.json();
        const cur = data && data.current;
        if (cur && typeof cur.temperature_2m === "number") {
          const m = weatherCodeToMeta(cur.weather_code);
          const temp = Math.round(cur.temperature_2m);
          txtEl.textContent = `${m.icon} ${temp}°C · ${cityName || m.label}`;
          return true;
        }
      } catch {
        // ignore network errors
      }
      return false;
    };

    if (state.weatherLocation && typeof state.weatherLocation.lat === "number") {
      txtEl.textContent = "🌤️ Carregando clima...";
      const ok = await loadByCoords(state.weatherLocation.lat, state.weatherLocation.lon, state.weatherLocation.city || "");
      if (!ok) txtEl.textContent = "🌤️ Atualizar clima";
      return;
    }

    if (!askGeoIfMissing) {
      txtEl.textContent = "🌤️ Ativar clima local";
      return;
    }

    if (!navigator.geolocation) {
      showToast("Geolocalização não disponível neste navegador.");
      return;
    }
    txtEl.textContent = "🌤️ Localizando...";
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = +pos.coords.latitude.toFixed(3);
        const lon = +pos.coords.longitude.toFixed(3);
        state.weatherLocation = { lat, lon, city: "" };
        scheduleSave();
        const ok = await loadByCoords(lat, lon, "");
        if (!ok) txtEl.textContent = "🌤️ Clima indisponível";
      },
      () => {
        txtEl.textContent = "🌤️ Ativar clima local";
        showToast("Permissão de localização recusada.");
      },
      { timeout: 8000 }
    );
  }

  function renderHomeDailyFocus() {
    const cfgToggle = document.getElementById("cfg-welcome-splash-toggle");
    if (cfgToggle) cfgToggle.checked = state.showWelcomeSplash !== false;
  }

  function getDailyFocusList(dateKey) {
    const raw = state.dailyFocusByDate && state.dailyFocusByDate[dateKey];
    if (!raw) return [];
    if (typeof raw === "string") {
      const t = raw.trim();
      return t ? [{ id: "df_legacy", title: t, taskId: null, isGoogle: false }] : [];
    }
    if (Array.isArray(raw)) {
      return raw
        .map((item) => {
          if (typeof item === "string") {
            const t = item.trim();
            return t ? { id: "df_" + uid().slice(-5), title: t, taskId: null, isGoogle: false } : null;
          }
          if (item && item.title && String(item.title).trim()) {
            return {
              id: item.id || "df_" + uid().slice(-5),
              title: String(item.title).trim(),
              taskId: item.taskId || null,
              isGoogle: !!item.isGoogle
            };
          }
          return null;
        })
        .filter(Boolean);
    }
    return [];
  }

  let draftTomorrowFocusList = [];

  function renderPlanTomorrowModalLists() {
    const selEl = document.getElementById("plan-tomorrow-selected-list");
    const countEl = document.getElementById("plan-tomorrow-count");
    const existEl = document.getElementById("plan-tomorrow-existing-tasks");
    const srcEl = document.getElementById("plan-tomorrow-tasks-source");

    if (countEl) {
      countEl.textContent = `${draftTomorrowFocusList.length} ${draftTomorrowFocusList.length === 1 ? "item" : "itens"}`;
    }

    if (selEl) {
      selEl.innerHTML = draftTomorrowFocusList.length
        ? draftTomorrowFocusList
            .map((item, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === draftTomorrowFocusList.length - 1;
              return `<div class="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-light-primary-container/45 dark:bg-dark-primary-container/40 border border-vibrant-rose/30">
                <div class="flex items-center gap-2 min-w-0 flex-1">
                  <span class="font-mono text-[11px] font-bold text-light-primary dark:text-soft-neon-pink shrink-0">${idx + 1}º</span>
                  <span class="font-body text-[13px] font-medium truncate">${escapeHtml(item.title)}</span>
                  ${item.taskId ? `<span class="font-mono text-[9px] px-1.5 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant shrink-0">Tarefa</span>` : ""}
                </div>
                <div class="flex items-center gap-0.5 shrink-0">
                  <button type="button" data-pt-up="${idx}" ${isFirst ? "disabled" : ""} title="Subir na lista" class="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer ${isFirst ? "opacity-30 cursor-not-allowed" : ""}">
                    <span class="material-symbols-outlined text-[16px]">keyboard_arrow_up</span>
                  </button>
                  <button type="button" data-pt-down="${idx}" ${isLast ? "disabled" : ""} title="Descer na lista" class="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer ${isLast ? "opacity-30 cursor-not-allowed" : ""}">
                    <span class="material-symbols-outlined text-[16px]">keyboard_arrow_down</span>
                  </button>
                  <button type="button" data-pt-remove="${idx}" title="Remover da lista de foco" class="p-1 rounded text-light-on-surface-variant hover:text-error cursor-pointer">
                    <span class="material-symbols-outlined text-[16px]">close</span>
                  </button>
                </div>
              </div>`;
            })
            .join("")
        : `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant py-2 text-center">Nenhum item escolhido ainda. Digite abaixo ou inclua uma tarefa pendente.</p>`;

      selEl.querySelectorAll("[data-pt-up]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.ptUp);
          if (i > 0) {
            [draftTomorrowFocusList[i - 1], draftTomorrowFocusList[i]] = [draftTomorrowFocusList[i], draftTomorrowFocusList[i - 1]];
            renderPlanTomorrowModalLists();
          }
        });
      });
      selEl.querySelectorAll("[data-pt-down]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.ptDown);
          if (i < draftTomorrowFocusList.length - 1) {
            [draftTomorrowFocusList[i], draftTomorrowFocusList[i + 1]] = [draftTomorrowFocusList[i + 1], draftTomorrowFocusList[i]];
            renderPlanTomorrowModalLists();
          }
        });
      });
      selEl.querySelectorAll("[data-pt-remove]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.ptRemove);
          draftTomorrowFocusList.splice(i, 1);
          renderPlanTomorrowModalLists();
        });
      });
    }

    if (srcEl) srcEl.textContent = gtasksEnabled ? "Google Tarefas ✓" : "Tarefas locais";
    if (existEl) {
      const pendingTasks = (gtasksEnabled
        ? gtasksCache
            .filter((t) => t && t.title && t.status !== "completed")
            .map((t) => ({
              id: t.id,
              title: String(t.title).replace(/^🎯\s*/, "").trim(),
              due: t.due ? t.due.slice(0, 10) : "",
              isGoogle: true
            }))
        : (state.agendaTasks || [])
            .filter((t) => t && !t.done)
            .map((t) => ({
              id: t.id,
              title: String(t.title || "").replace(/^🎯\s*/, "").trim(),
              due: t.due || "",
              isGoogle: false
            }))
      ).map((t) => ({ ...t, priority: getTaskMeta(t.id, t).priority }));

      pendingTasks.sort((a, b) => b.priority - a.priority);

      const pickedIds = new Set(draftTomorrowFocusList.map((x) => x.taskId).filter(Boolean));
      const pickedTitles = new Set(draftTomorrowFocusList.map((x) => x.title.toLowerCase()));
      const available = pendingTasks.filter((t) => !pickedIds.has(t.id) && !pickedTitles.has(t.title.toLowerCase()));

      existEl.innerHTML = available.length
        ? available
            .slice(0, 20)
            .map((t) => {
              const dueBadge = t.due ? `<span class="font-mono text-[10px] opacity-65 shrink-0">${t.due.split("-").reverse().slice(0, 2).join("/")}</span>` : "";
              return `<div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                <div class="flex items-center gap-2 min-w-0 flex-1">
                  <span class="font-mono text-[10px] text-light-primary dark:text-soft-neon-pink shrink-0">P${t.priority}</span>
                  <span class="font-body text-[12px] truncate">${escapeHtml(t.title)}</span>
                  ${dueBadge}
                </div>
                <button type="button" data-pt-pick-task="${escapeHtml(t.id)}" data-pt-pick-google="${t.isGoogle ? "1" : "0"}" data-pt-pick-title="${escapeHtml(t.title)}" class="px-2 py-0.5 rounded-md bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-[11px] hover:opacity-90 cursor-pointer shrink-0">+ Incluir</button>
              </div>`;
            })
            .join("")
        : `<p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant py-1 text-center">${
            pendingTasks.length ? "Todas as tarefas pendentes já estão na sua lista de foco!" : "Nenhuma tarefa pendente encontrada — adicione novas acima."
          }</p>`;

      existEl.querySelectorAll("[data-pt-pick-task]").forEach((btn) => {
        btn.addEventListener("click", () => {
          draftTomorrowFocusList.push({
            id: "df_" + uid().slice(-5),
            title: btn.dataset.ptPickTitle || "",
            taskId: btn.dataset.ptPickTask,
            isGoogle: btn.dataset.ptPickGoogle === "1"
          });
          renderPlanTomorrowModalLists();
        });
      });
    }
  }

  async function openPlanTomorrowModal() {
    const modal = document.getElementById("plan-tomorrow-modal");
    const inp = document.getElementById("plan-tomorrow-input");
    if (!modal) return;
    const tom = tomorrowKey();
    draftTomorrowFocusList = getDailyFocusList(tom).map((x) => ({ ...x }));
    if (inp) inp.value = "";
    renderPlanTomorrowModalLists();
    modal.hidden = false;
    setTimeout(() => inp?.focus(), 30);

    // Refresh Google Tasks in background if connected so the user sees their latest Google Tasks
    if (!gtasksEnabled && (getGoogleCalendarToken() || state.googleRefreshToken)) {
      try {
        await fetchGoogleTasks();
        if (!modal.hidden) renderPlanTomorrowModalLists();
      } catch {}
    }
  }

  function openWelcomeSplash(force = false) {
    const overlay = document.getElementById("welcome-splash-overlay");
    if (!overlay) return;
    if (!force) {
      if (state.showWelcomeSplash === false) return;
      try {
        if (sessionStorage.getItem("rebrain_welcome_shown") === "1") return;
      } catch {}
    }

    const now = new Date();
    const h = now.getHours();
    const greetPart = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
    const name = (state.userName || "").trim();

    const greetEl = document.getElementById("welcome-greeting-title");
    const dateEl = document.getElementById("welcome-date-pill");
    const quoteTextEl = document.getElementById("welcome-quote-text");
    const quoteAuthorEl = document.getElementById("welcome-quote-author");
    const focusDisplayEl = document.getElementById("welcome-focus-display");
    const focusHintEl = document.getElementById("welcome-focus-hint");

    if (greetEl) greetEl.textContent = name ? `${greetPart}, ${name}` : greetPart;
    if (dateEl) {
      const formatted = now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
      dateEl.textContent = formatted.charAt(0).toUpperCase() + formatted.slice(1);
    }

    const quoteBank = (Array.isArray(window.REBRAIN_DAILY_QUOTES) && window.REBRAIN_DAILY_QUOTES.length)
      ? window.REBRAIN_DAILY_QUOTES
      : WELCOME_QUOTES;
    const daySeed = Number(todayKey().replace(/-/g, "")) || 1;
    const q = quoteBank[daySeed % quoteBank.length];
    if (quoteTextEl) quoteTextEl.textContent = `"${q.text || q.quote || ""}"`;
    if (quoteAuthorEl) quoteAuthorEl.textContent = q.author ? `— ${q.author}` : "";

    const todayList = getDailyFocusList(todayKey());
    if (focusDisplayEl) {
      if (!todayList.length) {
        focusDisplayEl.innerHTML = `<p class="font-headline text-lg sm:text-xl font-medium opacity-60 italic">Dia sem foco principal definido</p>`;
      } else if (todayList.length === 1) {
        focusDisplayEl.innerHTML = `<p class="font-headline text-lg sm:text-xl font-semibold text-light-primary dark:text-soft-neon-pink">🎯 ${escapeHtml(todayList[0].title)}</p>`;
      } else {
        focusDisplayEl.innerHTML = `<ol class="flex flex-col items-center gap-1.5 w-full">${todayList
          .map(
            (item, i) =>
              `<li class="font-headline text-base sm:text-lg font-semibold text-light-primary dark:text-soft-neon-pink flex items-baseline gap-2"><span class="font-mono text-xs opacity-65">${i + 1}.</span><span>${escapeHtml(item.title)}</span></li>`
          )
          .join("")}</ol>`;
      }
    }
    if (focusHintEl) {
      focusHintEl.textContent = todayList.length
        ? "Planejado no seu ritual noturno · já priorizado nas suas Tarefas."
        : "Defina o próximo à noite pelo hábito Planejar foco de amanhã 🌙";
    }

    overlay.classList.remove("is-closing");
    overlay.hidden = false;
    fetchWelcomeWeather(false);

    try {
      sessionStorage.setItem("rebrain_welcome_shown", "1");
    } catch {}
  }

  function closeWelcomeSplash() {
    const overlay = document.getElementById("welcome-splash-overlay");
    if (!overlay || overlay.hidden) return;
    overlay.classList.add("is-closing");
    setTimeout(() => {
      overlay.hidden = true;
      overlay.classList.remove("is-closing");
    }, 260);
  }

  function refreshFreshDailyGames() {
    // Re-pick daily puzzles using the synced cloud gameStats.daily history so consecutive days never repeat!
    ["cw-diff-select", "ordena-diff-select", "expresso-diff-select", "palavra-diff-select"].forEach((id) => {
      const sel = document.getElementById(id);
      if (sel) sel.dispatchEvent(new Event("change"));
    });
  }

  function initWelcomeSplashAndDailyFocus() {
    const overlay = document.getElementById("welcome-splash-overlay");
    const enterBtn = document.getElementById("welcome-enter-btn");
    const weatherBtn = document.getElementById("welcome-weather-btn");
    const headerSplashBtn = document.getElementById("header-welcome-splash-btn");
    const cfgToggle = document.getElementById("cfg-welcome-splash-toggle");
    const cfgPreviewBtn = document.getElementById("cfg-preview-welcome-btn");

    if (enterBtn) enterBtn.addEventListener("click", closeWelcomeSplash);
    if (overlay) {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) closeWelcomeSplash();
      });
    }
    if (weatherBtn) {
      weatherBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        fetchWelcomeWeather(true);
      });
    }
    if (headerSplashBtn) headerSplashBtn.addEventListener("click", () => openWelcomeSplash(true));
    if (cfgPreviewBtn) cfgPreviewBtn.addEventListener("click", () => openWelcomeSplash(true));
    if (cfgToggle) {
      cfgToggle.addEventListener("change", () => {
        state.showWelcomeSplash = !!cfgToggle.checked;
        scheduleSave();
        showToast(state.showWelcomeSplash ? "Tela de boas-vindas ativada." : "Tela de boas-vindas desativada.");
      });
    }

    // Evening habit modal: Lista de Foco de Amanhã + Google Tarefas
    const planModal = document.getElementById("plan-tomorrow-modal");
    const planAddForm = document.getElementById("plan-tomorrow-add-form");
    const planInp = document.getElementById("plan-tomorrow-input");
    const savePlanBtn = document.getElementById("save-plan-tomorrow-btn");
    const closePlanBtn = document.getElementById("close-plan-tomorrow-modal-btn");
    const cancelPlanBtn = document.getElementById("cancel-plan-tomorrow-btn");

    const closePlanModal = () => {
      if (planModal) planModal.hidden = true;
    };
    if (closePlanBtn) closePlanBtn.addEventListener("click", closePlanModal);
    if (cancelPlanBtn) cancelPlanBtn.addEventListener("click", closePlanModal);
    if (planModal) {
      planModal.addEventListener("click", (e) => {
        if (e.target === planModal) closePlanModal();
      });
    }

    const guessCategoryForFocus = (text) => {
      const s = String(text || "").toLowerCase();
      if (/curso|estud|prova|aula|ingl[eê]s|franc[eê]s|ler|livro|faculdade|mackenzie/.test(s)) return "estudo";
      if (/trabalho|reuni[aã]o|cliente|projeto|entrega|relat[oó]rio/.test(s)) return "trabalho";
      if (/pagar|boleto|banco|conta|invest|financ|fatura/.test(s)) return "financeiro";
      if (/casa|lavar|limpar|mercado|compra|organizar/.test(s)) return "casa";
      if (/m[eé]dic|dentist|treino|academia|corrida|sa[uú]de|exame/.test(s)) return "saude";
      if (/skincare|cabelo|unha|cuidado|descanso/.test(s)) return "cuidado";
      return "outros";
    };

    if (planAddForm) {
      planAddForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const clean = (planInp?.value || "").trim();
        if (!clean) {
          planInp?.focus();
          return;
        }
        draftTomorrowFocusList.push({
          id: "df_" + uid().slice(-5),
          title: clean,
          taskId: null,
          isGoogle: false
        });
        if (planInp) planInp.value = "";
        renderPlanTomorrowModalLists();
        planInp?.focus();
      });
    }

    if (savePlanBtn) {
      savePlanBtn.addEventListener("click", async () => {
        // Also capture any text left typed in the input box without clicking "+ Incluir"
        const leftover = (planInp?.value || "").trim();
        if (leftover) {
          draftTomorrowFocusList.push({
            id: "df_" + uid().slice(-5),
            title: leftover,
            taskId: null,
            isGoogle: false
          });
          if (planInp) planInp.value = "";
        }
        if (!draftTomorrowFocusList.length) {
          showToast("Adicione pelo menos 1 atividade ou escolha uma tarefa da lista.");
          planInp?.focus();
          return;
        }

        savePlanBtn.disabled = true;
        try {
          const tom = tomorrowKey();
          if (!state.dailyFocusByDate || typeof state.dailyFocusByDate !== "object") state.dailyFocusByDate = {};

          if (!gtasksEnabled && (getGoogleCalendarToken() || state.googleRefreshToken)) {
            try {
              await fetchGoogleTasks();
            } catch {}
          }

          const savedItems = [];
          for (const item of draftTomorrowFocusList) {
            const cleanTitle = String(item.title || "").trim();
            if (!cleanTitle) continue;
            const guessedCat = guessCategoryForFocus(cleanTitle);

            if (item.taskId) {
              // Promote existing task to Priority 5 + tomorrow's date without duplicating!
              const existingMeta = getTaskMeta(item.taskId, {});
              const existingObj = item.isGoogle
                ? gtasksCache.find((t) => t.id === item.taskId)
                : (state.agendaTasks || []).find((t) => t.id === item.taskId);
              if (existingObj) {
                await updateAgendaTask(item.taskId, item.isGoogle, {
                  title: existingObj.title || cleanTitle,
                  due: tom,
                  dueTime: existingMeta.dueTime || existingObj.dueTime || "",
                  notes: existingObj.notes || "Foco principal do dia (definido no ritual noturno)",
                  priority: 5,
                  category: existingMeta.category || existingObj.category || guessedCat
                });
                savedItems.push({ ...item, title: cleanTitle });
                continue;
              }
            }

            // Create brand new task at Priority 5 for tomorrow
            const created = await addAgendaTask({
              title: `🎯 ${cleanTitle}`,
              due: tom,
              dueTime: "",
              notes: "Foco principal do dia (definido no ritual noturno)",
              priority: 5,
              category: guessedCat,
              silent: true
            });
            savedItems.push({
              id: item.id || "df_" + uid().slice(-5),
              title: cleanTitle,
              taskId: created ? created.id : null,
              isGoogle: created ? !!created.isGoogle : false
            });
          }

          state.dailyFocusByDate[tom] = savedItems;
          scheduleSave();
          const summary = savedItems.length === 1 ? savedItems[0].title : `${savedItems.length} prioridades planejadas`;
          completeHabitAuto("planejar_noite", `Foco de amanhã: ${summary}`);
          renderHabits();
          closePlanModal();
          showToast(
            savedItems.length === 1
              ? `Foco de amanhã salvo e priorizado (5/5) em Tarefas 🎯`
              : `${savedItems.length} prioridades de amanhã salvas e marcadas como P5 em Tarefas 🎯`
          );
        } finally {
          savePlanBtn.disabled = false;
        }
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && overlay && !overlay.hidden) closeWelcomeSplash();
      if (e.key === "Escape" && planModal && !planModal.hidden) closePlanModal();
    });
  }

  // ==================== INTERACTIVE MISSION CHALLENGES (3 LEARNINGS + 3-MIN NOTEBOOK QUIZ) ====================
  let missionLearningsPortalLevel = 5;
  const MISSION_QUIZ_DURATION_SEC = 180; // 3 minutos exatos, sem pausa!
  let missionQuizState = {
    portalLevel: 5,
    minScore: 3,
    notebookId: null,
    notebookTitle: "",
    questions: [],
    currentIndex: 0,
    answers: [],
    answeredCurrent: false,
    score: 0,
    startedAtMs: 0,
    timerId: null,
    finished: false
  };

  function extractNotebookQuizContent(nb) {
    if (!nb) return "";
    const parts = [];
    if (nb.notes && nb.notes.trim()) parts.push(nb.notes.trim());
    if (nb.aiSummary && nb.aiSummary.trim()) parts.push(nb.aiSummary.trim());
    if (Array.isArray(nb.recordings)) {
      nb.recordings.forEach((r) => {
        if (r && r.transcript && r.transcript.trim()) parts.push(r.transcript.trim());
      });
    }
    return parts.join("\n\n").trim();
  }

  function getNotebooksEligibleForQuiz() {
    return (state.notebooks || [])
      .map((nb) => {
        const text = extractNotebookQuizContent(nb);
        const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
        return { nb, text, words };
      })
      .filter((x) => x.text.length >= 40)
      .sort((a, b) => b.words - a.words);
  }

  function buildClientFallbackQuiz(notebookTitle, content, count = 5) {
    const general = [
      {
        question: "Qual técnica de estudo fortalece mais a memória de longo prazo?",
        options: [
          "Recordação ativa (tentar lembrar sem olhar as anotações)",
          "Apenas reler o texto várias vezes seguidas",
          "Estudar sem nenhuma pausa por 5 horas",
          "Copiar o texto inteiro sem refletir"
        ],
        correctIndex: 0,
        explanation: "A recordação ativa obriga o cérebro a buscar a informação, fortalecendo a fixação."
      },
      {
        question: "Por que responder perguntas com tempo limitado ajuda no aprendizado?",
        options: [
          "Mostra o que realmente está consolidado na memória, sem depender de consulta",
          "Serve apenas para causar pressa sem benefício cognitivo",
          "Substitui completamente a necessidade de estudar",
          "Apaga as memórias antigas para abrir espaço"
        ],
        correctIndex: 0,
        explanation: "Testar a memória sob tempo revela rapidamente o que já está sólido e o que vale revisar."
      },
      {
        question: "Na Técnica Feynman, qual é o melhor teste para saber se você dominou um assunto?",
        options: [
          "Explicá-lo em voz alta com palavras simples e claras",
          "Decorar termos difíceis sem entender o significado",
          "Apenas ler o resumo feito por outra pessoa",
          "Deixar o caderno fechado sem nunca revisar"
        ],
        correctIndex: 0,
        explanation: "Explicar de forma simples expõe exatamente onde ainda existem lacunas."
      },
      {
        question: "Qual é a essência da repetição espaçada?",
        options: [
          "Revisar em intervalos crescentes ao longo dos dias",
          "Repetir a mesma frase 40 vezes no mesmo minuto",
          "Estudar somente na véspera",
          "Nunca revisar um tema depois da primeira leitura"
        ],
        correctIndex: 0,
        explanation: "Revisões espaçadas vencem a curva do esquecimento e economizam tempo de estudo."
      },
      {
        question: "O que mais ajuda a consolidar o que você aprendeu ao longo do dia?",
        options: [
          "Sono de qualidade, quando o cérebro organiza e fixa memórias",
          "Ficar no celular até tarde sem descansar",
          "Pular todas as refeições",
          "Trocar de aba a cada 10 segundos"
        ],
        correctIndex: 0,
        explanation: "Durante o sono, o cérebro transfere aprendizados recentes para a memória de longo prazo."
      }
    ];
    const clean = String(content || "").replace(/[#*_`>]/g, " ").replace(/\s+/g, " ").trim();
    const sentences = clean.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length >= 35 && s.length <= 240);
    const wordsAll = Array.from(new Set((clean.match(/[A-Za-zÀ-ÖØ-öø-ÿ]{5,}/g) || []).map((w) => w.trim())));
    const qs = [];
    for (const s of sentences) {
      if (qs.length >= count) break;
      const ws = (s.match(/[A-Za-zÀ-ÖØ-öø-ÿ]{5,}/g) || []).sort((a, b) => b.length - a.length);
      if (!ws.length) continue;
      const target = ws[0];
      const dist = wordsAll.filter((w) => w.toLowerCase() !== target.toLowerCase()).slice(0, 3);
      if (dist.length < 3) continue;
      const masked = s.replace(target, "_______");
      const opts = [target, ...dist].sort(() => Math.random() - 0.5);
      qs.push({
        question: `No caderno "${notebookTitle}", qual termo completa esta anotação?\n"${masked}"`,
        options: opts,
        correctIndex: opts.indexOf(target),
        explanation: `Trecho original: "${s}"`
      });
    }
    while (qs.length < count && general.length) {
      const g = general.shift();
      const correctTxt = g.options[g.correctIndex];
      const opts = g.options.slice().sort(() => Math.random() - 0.5);
      qs.push({
        question: g.question,
        options: opts,
        correctIndex: opts.indexOf(correctTxt),
        explanation: g.explanation
      });
    }
    return qs.slice(0, count);
  }

  function openMissionLearningsModal(portalLevel) {
    const modal = document.getElementById("mission-learnings-modal");
    if (!modal) return;
    missionLearningsPortalLevel = Number(portalLevel) || 5;
    const pill = document.getElementById("mission-learnings-portal-pill");
    if (pill) pill.textContent = `Portal do Nível ${missionLearningsPortalLevel} · Reflexão Ativa`;

    const proofs = ensureMissionProofsObj();
    const existing = proofs.learnings.find((x) => x && Number(x.portalLevel) === missionLearningsPortalLevel);
    const f1 = document.getElementById("mission-learning-1");
    const f2 = document.getElementById("mission-learning-2");
    const f3 = document.getElementById("mission-learning-3");
    if (f1) f1.value = (existing && existing.items && existing.items[0]) || "";
    if (f2) f2.value = (existing && existing.items && existing.items[1]) || "";
    if (f3) f3.value = (existing && existing.items && existing.items[2]) || "";
    const st = document.getElementById("mission-learnings-voice-status");
    if (st) {
      st.textContent = "";
      st.hidden = true;
    }
    const submitBtn = document.getElementById("mission-learnings-submit-btn");
    if (submitBtn) {
      submitBtn.textContent = existing ? "Atualizar aprendizados ✓" : "Concluir desafio (+40 XP) ✓";
    }
    modal.hidden = false;
    setTimeout(() => f1 && f1.focus(), 40);
  }

  function closeMissionLearningsModal() {
    const modal = document.getElementById("mission-learnings-modal");
    if (recordingTarget === "mission_learnings" && mediaRecorder && mediaRecorder.state === "recording") {
      stopVoiceRecording();
    }
    if (modal) modal.hidden = true;
  }

  function stopMissionQuizTimer() {
    if (missionQuizState.timerId) {
      clearInterval(missionQuizState.timerId);
      missionQuizState.timerId = null;
    }
  }

  function openMissionQuizModal(portalLevel, minScore = 3) {
    const modal = document.getElementById("mission-quiz-modal");
    if (!modal) return;
    stopMissionQuizTimer();
    missionQuizState = {
      portalLevel: Number(portalLevel) || 5,
      minScore: Math.max(1, Math.min(5, Number(minScore) || 3)),
      notebookId: null,
      notebookTitle: "",
      questions: [],
      currentIndex: 0,
      answers: [],
      answeredCurrent: false,
      score: 0,
      startedAtMs: 0,
      timerId: null,
      finished: false
    };

    const pill = document.getElementById("mission-quiz-portal-pill");
    if (pill) pill.textContent = `Portal do Nível ${missionQuizState.portalLevel} · Quiz Relâmpago (3 min)`;
    const targetLbl = document.getElementById("mission-quiz-target-label");
    if (targetLbl) {
      targetLbl.innerHTML = `Acerte pelo menos <strong>${missionQuizState.minScore} de 5 perguntas</strong> antes do tempo acabar para concluir a missão.`;
    }

    const setupEl = document.getElementById("mission-quiz-setup");
    const activeEl = document.getElementById("mission-quiz-active");
    const resultEl = document.getElementById("mission-quiz-result");
    const loadingEl = document.getElementById("mission-quiz-loading");
    const startBtn = document.getElementById("mission-quiz-start-btn");
    if (setupEl) setupEl.hidden = false;
    if (activeEl) activeEl.hidden = true;
    if (resultEl) resultEl.hidden = true;
    if (loadingEl) loadingEl.hidden = true;
    if (startBtn) startBtn.disabled = false;

    const eligible = getNotebooksEligibleForQuiz();
    const pickerWrap = document.getElementById("mission-quiz-nb-picker-wrap");
    const emptyNote = document.getElementById("mission-quiz-empty-note");
    const sel = document.getElementById("mission-quiz-notebook-select");
    const metaEl = document.getElementById("mission-quiz-nb-meta");

    const updateNbMeta = () => {
      if (!sel || !metaEl) return;
      const found = eligible.find((x) => x.nb.id === sel.value);
      if (found) {
        metaEl.textContent = `Área: ${found.nb.category || "Geral"} · ~${found.words} palavra(s) de conteúdo`;
      } else {
        metaEl.textContent = "";
      }
    };

    if (eligible.length > 0 && sel) {
      if (pickerWrap) pickerWrap.hidden = false;
      if (emptyNote) emptyNote.hidden = true;
      sel.innerHTML = eligible
        .map((x) => `<option value="${escapeHtml(x.nb.id)}">${escapeHtml(x.nb.title)} (${x.words} palavras)</option>`)
        .join("");
      sel.value = eligible[0].nb.id;
      if (typeof sel._rbSyncLabel === "function") sel._rbSyncLabel();
      sel.onchange = updateNbMeta;
      updateNbMeta();
    } else {
      if (pickerWrap) pickerWrap.hidden = true;
      if (emptyNote) emptyNote.hidden = false;
      if (sel) sel.innerHTML = "";
    }

    modal.hidden = false;
  }

  function closeMissionQuizModal() {
    stopMissionQuizTimer();
    const modal = document.getElementById("mission-quiz-modal");
    if (modal) modal.hidden = true;
  }

  function updateMissionQuizClockUI() {
    const elapsedSec = Math.floor((Date.now() - missionQuizState.startedAtMs) / 1000);
    const remaining = Math.max(0, MISSION_QUIZ_DURATION_SEC - elapsedSec);
    const timerEl = document.getElementById("mission-quiz-timer");
    const barEl = document.getElementById("mission-quiz-timer-bar");
    if (timerEl) {
      timerEl.textContent = fmtGameSec(remaining);
      timerEl.classList.toggle("text-error", remaining <= 30);
      timerEl.classList.toggle("animate-pulse", remaining <= 20 && remaining > 0);
    }
    if (barEl) {
      const pct = Math.max(0, Math.min(100, (remaining / MISSION_QUIZ_DURATION_SEC) * 100));
      barEl.style.width = `${pct}%`;
      barEl.classList.toggle("bg-error", remaining <= 30);
    }
    if (remaining <= 0 && !missionQuizState.finished) {
      finishMissionQuiz(true);
    }
  }

  function renderMissionQuizQuestion() {
    const q = missionQuizState.questions[missionQuizState.currentIndex];
    if (!q) {
      finishMissionQuiz(false);
      return;
    }
    missionQuizState.answeredCurrent = false;
    const total = missionQuizState.questions.length;
    const nbEl = document.getElementById("mission-quiz-active-nb");
    const progEl = document.getElementById("mission-quiz-progress-label");
    const qEl = document.getElementById("mission-quiz-question");
    const optsEl = document.getElementById("mission-quiz-options");
    const fbEl = document.getElementById("mission-quiz-feedback");
    const nextBtn = document.getElementById("mission-quiz-next-btn");
    const liveScoreEl = document.getElementById("mission-quiz-live-score");

    if (nbEl) nbEl.textContent = `📓 ${missionQuizState.notebookTitle}`;
    if (progEl) progEl.textContent = `Pergunta ${missionQuizState.currentIndex + 1} de ${total}`;
    if (qEl) qEl.textContent = q.question;
    if (liveScoreEl) liveScoreEl.textContent = `Acertos: ${missionQuizState.score}/${total}`;
    if (fbEl) {
      fbEl.hidden = true;
      fbEl.textContent = "";
    }
    if (nextBtn) {
      nextBtn.hidden = true;
      nextBtn.textContent =
        missionQuizState.currentIndex + 1 >= total ? "Ver resultado 🏆" : "Próxima pergunta →";
    }

    const letters = ["A", "B", "C", "D"];
    if (optsEl) {
      optsEl.innerHTML = q.options
        .map(
          (opt, idx) => `<button type="button" data-quiz-opt="${idx}" class="w-full text-left p-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface hover:border-vibrant-rose transition-colors flex items-start gap-2.5 cursor-pointer">
            <span class="w-6 h-6 rounded-full bg-light-surface-container dark:bg-dark-surface-container font-mono text-[11px] font-bold inline-flex items-center justify-center shrink-0">${letters[idx] || idx + 1}</span>
            <span class="font-body text-[13px] leading-snug">${escapeHtml(opt)}</span>
          </button>`
        )
        .join("");

      optsEl.querySelectorAll("[data-quiz-opt]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (missionQuizState.answeredCurrent || missionQuizState.finished) return;
          missionQuizState.answeredCurrent = true;
          const picked = Number(btn.dataset.quizOpt);
          const isCorrect = picked === q.correctIndex;
          if (isCorrect) missionQuizState.score++;
          missionQuizState.answers.push({
            question: q.question,
            options: q.options,
            picked,
            correctIndex: q.correctIndex,
            isCorrect,
            explanation: q.explanation || ""
          });

          optsEl.querySelectorAll("[data-quiz-opt]").forEach((b) => {
            b.disabled = true;
            b.classList.remove("cursor-pointer", "hover:border-vibrant-rose");
            const i = Number(b.dataset.quizOpt);
            if (i === q.correctIndex) {
              b.classList.add("bg-success/15", "border-success", "text-light-on-surface", "dark:text-dark-on-surface");
            } else if (i === picked && !isCorrect) {
              b.classList.add("bg-error/15", "border-error");
            } else {
              b.classList.add("opacity-60");
            }
          });

          if (fbEl) {
            fbEl.hidden = false;
            fbEl.className = `p-3 rounded-lg border text-[13px] font-body ${
              isCorrect
                ? "bg-success/10 border-success/40 text-light-on-surface dark:text-dark-on-surface"
                : "bg-error/10 border-error/40 text-light-on-surface dark:text-dark-on-surface"
            }`;
            fbEl.innerHTML = `<strong>${isCorrect ? "✓ Resposta certa!" : "✕ Não foi dessa vez."}</strong> ${escapeHtml(q.explanation || "")}`;
          }
          if (liveScoreEl) liveScoreEl.textContent = `Acertos: ${missionQuizState.score}/${total}`;
          if (nextBtn) nextBtn.hidden = false;
        });
      });
    }
  }

  function finishMissionQuiz(timedOut = false) {
    if (missionQuizState.finished) return;
    missionQuizState.finished = true;
    stopMissionQuizTimer();

    const elapsedSec = Math.min(
      MISSION_QUIZ_DURATION_SEC,
      Math.max(1, Math.round((Date.now() - missionQuizState.startedAtMs) / 1000))
    );
    const total = missionQuizState.questions.length || 5;
    // Fill unanswered questions if time ran out
    for (let i = missionQuizState.answers.length; i < total; i++) {
      const q = missionQuizState.questions[i];
      if (q) {
        missionQuizState.answers.push({
          question: q.question,
          options: q.options,
          picked: -1,
          correctIndex: q.correctIndex,
          isCorrect: false,
          explanation: q.explanation || ""
        });
      }
    }

    const passed = missionQuizState.score >= missionQuizState.minScore && !timedOut;
    const passedEvenOnTimeout = missionQuizState.score >= missionQuizState.minScore;
    const didPass = passed || passedEvenOnTimeout;

    const activeEl = document.getElementById("mission-quiz-active");
    const resultEl = document.getElementById("mission-quiz-result");
    if (activeEl) activeEl.hidden = true;
    if (resultEl) resultEl.hidden = false;

    const emojiEl = document.getElementById("mission-quiz-result-emoji");
    const titleEl = document.getElementById("mission-quiz-result-title");
    const subEl = document.getElementById("mission-quiz-result-sub");
    const scoreEl = document.getElementById("mission-quiz-result-score");
    const timeEl = document.getElementById("mission-quiz-result-time");
    const reviewEl = document.getElementById("mission-quiz-review-list");

    if (emojiEl) emojiEl.textContent = didPass ? "🏆" : timedOut ? "⌛" : "💡";
    if (titleEl) {
      titleEl.textContent = didPass
        ? "Desafio de Quiz Concluído!"
        : timedOut
        ? "Tempo esgotado!"
        : "Quase lá — tente mais uma vez!";
    }
    if (subEl) {
      subEl.textContent = didPass
        ? `Você acertou ${missionQuizState.score} de ${total} perguntas sobre "${missionQuizState.notebookTitle}" dentro dos 3 minutos!`
        : `Você precisava de ${missionQuizState.minScore}/${total} acertos. Revise rapidinho abaixo e tente de novo com novas perguntas!`;
    }
    if (scoreEl) scoreEl.textContent = `Acertos: ${missionQuizState.score} / ${total}`;
    if (timeEl) timeEl.textContent = `Tempo: ${fmtGameSec(elapsedSec)} / 03:00`;

    if (reviewEl) {
      reviewEl.innerHTML = missionQuizState.answers
        .map((a, idx) => {
          const pickedText = a.picked >= 0 ? a.options[a.picked] : "(Sem resposta — tempo esgotado)";
          const correctText = a.options[a.correctIndex] || "";
          return `<div class="p-2.5 rounded-lg border ${
            a.isCorrect ? "bg-success/10 border-success/35" : "bg-error/5 border-error/30"
          } flex flex-col gap-1 text-[12px]">
            <p class="font-medium">${idx + 1}. ${escapeHtml(a.question)}</p>
            <p class="${a.isCorrect ? "text-success" : "text-error"}">Sua resposta: ${escapeHtml(pickedText)}</p>
            ${!a.isCorrect ? `<p class="text-success font-medium">Correta: ${escapeHtml(correctText)}</p>` : ""}
            ${a.explanation ? `<p class="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(a.explanation)}</p>` : ""}
          </div>`;
        })
        .join("");
    }

    if (didPass) {
      const proofs = ensureMissionProofsObj();
      const alreadyPassedPortal = proofs.quizzes.some(
        (x) => x && Number(x.portalLevel) === missionQuizState.portalLevel && x.passed && Number(x.score) >= missionQuizState.minScore
      );
      proofs.quizzes.unshift({
        id: "mq_" + uid(),
        portalLevel: missionQuizState.portalLevel,
        notebookId: missionQuizState.notebookId,
        notebookTitle: missionQuizState.notebookTitle,
        score: missionQuizState.score,
        total,
        timeSec: elapsedSec,
        passed: true,
        date: todayKey()
      });
      proofs.quizzes = proofs.quizzes.slice(0, 40);
      addXP(alreadyPassedPortal ? 25 : 60, Math.max(1, Math.round(elapsedSec / 60)), `Quiz Relâmpago: ${missionQuizState.notebookTitle}`);
      scheduleSave();
      renderXPView();
      renderHeaderAndDashboard();
      showToast(`🏆 Quiz concluído (${missionQuizState.score}/${total})! Requisito da missão atualizado!`);
    }
  }

  async function startMissionQuizRun() {
    const startBtn = document.getElementById("mission-quiz-start-btn");
    const loadingEl = document.getElementById("mission-quiz-loading");
    const sel = document.getElementById("mission-quiz-notebook-select");
    const eligible = getNotebooksEligibleForQuiz();
    const chosen = eligible.find((x) => sel && x.nb.id === sel.value) || eligible[0] || null;

    const nbTitle = chosen ? chosen.nb.title : "Aprendizagem & Memória";
    const nbCat = chosen ? chosen.nb.category || "Geral" : "Cognição";
    const nbContent = chosen ? chosen.text : "";

    if (startBtn) startBtn.disabled = true;
    if (loadingEl) loadingEl.hidden = false;

    let questions = null;
    try {
      const headers = { "Content-Type": "application/json" };
      if (currentAccessToken) headers["Authorization"] = `Bearer ${currentAccessToken}`;
      const res = await fetch("/api/notebook-quiz", {
        method: "POST",
        headers,
        body: JSON.stringify({
          notebookTitle: nbTitle,
          category: nbCat,
          content: nbContent,
          count: 5
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok && Array.isArray(data.questions) && data.questions.length >= 3) {
          questions = data.questions;
        }
      }
    } catch (err) {
      console.warn("Mission quiz fetch fallback:", err);
    }

    if (!questions) {
      questions = buildClientFallbackQuiz(nbTitle, nbContent, 5);
    }

    if (loadingEl) loadingEl.hidden = true;
    if (startBtn) startBtn.disabled = false;

    missionQuizState.notebookId = chosen ? chosen.nb.id : null;
    missionQuizState.notebookTitle = nbTitle;
    missionQuizState.questions = questions;
    missionQuizState.currentIndex = 0;
    missionQuizState.answers = [];
    missionQuizState.score = 0;
    missionQuizState.finished = false;
    missionQuizState.startedAtMs = Date.now();

    const setupEl = document.getElementById("mission-quiz-setup");
    const activeEl = document.getElementById("mission-quiz-active");
    if (setupEl) setupEl.hidden = true;
    if (activeEl) activeEl.hidden = false;

    const timerEl = document.getElementById("mission-quiz-timer");
    const barEl = document.getElementById("mission-quiz-timer-bar");
    if (timerEl) timerEl.classList.remove("text-error", "animate-pulse");
    if (barEl) {
      barEl.style.width = "100%";
      barEl.classList.remove("bg-error");
    }

    renderMissionQuizQuestion();
    updateMissionQuizClockUI();
    stopMissionQuizTimer();
    missionQuizState.timerId = setInterval(updateMissionQuizClockUI, 250);
  }

  function initMissionChallengeModals() {
    // 1. "3 Coisas que Você Aprendeu" modal
    const learnModal = document.getElementById("mission-learnings-modal");
    const closeLearnBtn = document.getElementById("close-mission-learnings-btn");
    const cancelLearnBtn = document.getElementById("cancel-mission-learnings-btn");
    const learnRecBtn = document.getElementById("mission-learnings-record-btn");
    const learnForm = document.getElementById("mission-learnings-form");

    if (closeLearnBtn) closeLearnBtn.addEventListener("click", closeMissionLearningsModal);
    if (cancelLearnBtn) cancelLearnBtn.addEventListener("click", closeMissionLearningsModal);
    if (learnModal) {
      learnModal.addEventListener("click", (e) => {
        if (e.target === learnModal) closeMissionLearningsModal();
      });
    }
    if (learnRecBtn) {
      learnRecBtn.addEventListener("click", () => toggleVoiceRecording("mission_learnings"));
    }
    if (learnForm) {
      learnForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const items = [
          (document.getElementById("mission-learning-1")?.value || "").trim(),
          (document.getElementById("mission-learning-2")?.value || "").trim(),
          (document.getElementById("mission-learning-3")?.value || "").trim()
        ];
        if (items.some((t) => t.length < 4)) {
          showToast("Escreva ou fale os 3 aprendizados (pelo menos uma frase curta em cada).");
          return;
        }
        const proofs = ensureMissionProofsObj();
        const existingIdx = proofs.learnings.findIndex((x) => x && Number(x.portalLevel) === missionLearningsPortalLevel);
        const record = {
          id: existingIdx >= 0 ? proofs.learnings[existingIdx].id : "ml_" + uid(),
          portalLevel: missionLearningsPortalLevel,
          items,
          date: todayKey()
        };
        const isFirstTime = existingIdx < 0;
        if (existingIdx >= 0) proofs.learnings[existingIdx] = record;
        else proofs.learnings.unshift(record);

        // Optionally append to today's Diary!
        const saveDiary = !!document.getElementById("mission-learning-save-diary")?.checked;
        if (saveDiary) {
          if (!state.journal || !state.journal.entries) state.journal = { entries: {}, customMoods: [] };
          const dk = todayKey();
          const cur = state.journal.entries[dk] || { title: "", mood: "", moods: [], body: "", highlight: "", updatedAt: "" };
          const block = `✨ 3 coisas que aprendi (Missão Nível ${missionLearningsPortalLevel}):\n1. ${items[0]}\n2. ${items[1]}\n3. ${items[2]}`;
          if (!(cur.body || "").includes(items[0])) {
            cur.body = cur.body && cur.body.trim() ? `${cur.body.trim()}\n\n${block}` : block;
          }
          cur.updatedAt = new Date().toISOString();
          state.journal.entries[dk] = cur;
          if (typeof completeHabitAuto === "function") completeHabitAuto("diario", "3 aprendizados registrados");
        }

        if (isFirstTime) {
          addXP(40, 2, `Desafio: 3 aprendizados (Nível ${missionLearningsPortalLevel})`);
        }
        scheduleSave();
        renderXPView();
        renderHeaderAndDashboard();
        closeMissionLearningsModal();
        showToast(
          isFirstTime
            ? "✨ 3 aprendizados registrados (+40 XP)! Requisito concluído!"
            : "✨ Aprendizados atualizados com sucesso!"
        );
      });
    }

    // 2. "Quiz Relâmpago dos Cadernos (3 minutos)" modal
    const quizModal = document.getElementById("mission-quiz-modal");
    const closeQuizBtn = document.getElementById("close-mission-quiz-btn");
    const cancelQuizBtn = document.getElementById("cancel-mission-quiz-btn");
    const randomNbBtn = document.getElementById("mission-quiz-random-btn");
    const goNbsBtn = document.getElementById("mission-quiz-go-notebooks-btn");
    const startQuizBtn = document.getElementById("mission-quiz-start-btn");
    const nextQuizBtn = document.getElementById("mission-quiz-next-btn");
    const retryQuizBtn = document.getElementById("mission-quiz-retry-btn");
    const doneQuizBtn = document.getElementById("mission-quiz-done-btn");

    if (closeQuizBtn) closeQuizBtn.addEventListener("click", closeMissionQuizModal);
    if (cancelQuizBtn) cancelQuizBtn.addEventListener("click", closeMissionQuizModal);
    if (doneQuizBtn) doneQuizBtn.addEventListener("click", closeMissionQuizModal);
    if (goNbsBtn) {
      goNbsBtn.addEventListener("click", () => {
        closeMissionQuizModal();
        navigateTo("cadernos");
      });
    }
    if (randomNbBtn) {
      randomNbBtn.addEventListener("click", () => {
        const eligible = getNotebooksEligibleForQuiz();
        const sel = document.getElementById("mission-quiz-notebook-select");
        if (!eligible.length || !sel) return;
        const pool = eligible.length > 1 ? eligible.filter((x) => x.nb.id !== sel.value) : eligible;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        sel.value = pick.nb.id;
        if (typeof sel._rbSyncLabel === "function") sel._rbSyncLabel();
        sel.dispatchEvent(new Event("change"));
        showToast(`🎲 Sorteado: "${pick.nb.title}"`);
      });
    }
    if (startQuizBtn) {
      startQuizBtn.addEventListener("click", startMissionQuizRun);
    }
    if (nextQuizBtn) {
      nextQuizBtn.addEventListener("click", () => {
        missionQuizState.currentIndex++;
        if (missionQuizState.currentIndex >= missionQuizState.questions.length) {
          finishMissionQuiz(false);
        } else {
          renderMissionQuizQuestion();
        }
      });
    }
    if (retryQuizBtn) {
      retryQuizBtn.addEventListener("click", () => {
        openMissionQuizModal(missionQuizState.portalLevel, missionQuizState.minScore);
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (learnModal && !learnModal.hidden) closeMissionLearningsModal();
      }
    });
  }

  // ==================== ISSUE #5: POSTHOG + OBSIDIAN GRAPH + COACH IA + MENU PERSONALIZER ====================
  let activeInsightsTab = "obsidian";
  let posthogLoaded = false;

  const CUSTOMIZABLE_MENU_ITEMS = [
    { id: "agenda", label: "Agenda", icon: "calendar_month", group: "Principal" },
    { id: "habitos", label: "Hábitos", icon: "task_alt", group: "Principal" },
    { id: "diario", label: "Diário", icon: "edit_calendar", group: "Principal" },
    { id: "cadernos", label: "Cadernos", icon: "menu_book", group: "Principal" },
    { id: "temas", label: "Temas & Oratória", icon: "record_voice_over", group: "Práticas" },
    { id: "jogos", label: "Hub de Jogos", icon: "extension", group: "Práticas" },
    { id: "idiomas", label: "Idiomas", icon: "translate", group: "Práticas" },
    { id: "leitura", label: "Leitura de Livros", icon: "auto_stories", group: "Práticas" },
    { id: "digitacao", label: "Digitação", icon: "keyboard", group: "Práticas" },
    { id: "biblia", label: "Bíblia & Devocional", icon: "volunteer_activism", group: "Rotina" },
    { id: "exercicios", label: "Exercícios", icon: "fitness_center", group: "Rotina" },
    { id: "skincare", label: "Skincare", icon: "spa", group: "Rotina" },
    { id: "hobbies", label: "Hobbies", icon: "palette", group: "Rotina" },
    { id: "financeiro", label: "Financeiro", icon: "account_balance_wallet", group: "Rotina" }
  ];

  function initPostHogClient(apiKey, apiHost) {
    if (!apiKey || posthogLoaded) return;
    posthogLoaded = true;
    try {
      const s = document.createElement("script");
      s.async = true;
      s.src = "https://us-assets.i.posthog.com/static/array.js";
      s.onload = () => {
        if (window.posthog && typeof window.posthog.init === "function") {
          window.posthog.init(apiKey, {
            api_host: apiHost || "https://us.i.posthog.com",
            person_profiles: "identified_only",
            capture_pageview: true
          });
          if (currentUser && currentUser.id) {
            window.posthog.identify(currentUser.id, { name: state.userName || "" });
          }
        }
      };
      document.head.appendChild(s);
    } catch {
      // Optional analytics
    }
  }

  function applySidebarMenuVisibility() {
    const hiddenSet = new Set(Array.isArray(state.hiddenMenuViews) ? state.hiddenMenuViews : []);
    document.querySelectorAll("#sidebar nav button[data-nav]").forEach((btn) => {
      const navId = btn.dataset.nav;
      if (!navId || navId === "visao-geral" || navId === "insights") return;
      const li = btn.closest("li");
      if (li) li.hidden = hiddenSet.has(navId);
    });
  }

  function formatCompactDurationSec(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return `${h}h ${rem}m`;
  }

  // --- Obsidian Interactive Force-Directed Graph ---
  let obsidianSim = {
    nodes: [],
    edges: [],
    rafId: null,
    draggingNode: null,
    selectedNodeId: null,
    hoveredNodeId: null,
    bound: false
  };

  function buildObsidianGraphData() {
    const enabledKinds = new Set(
      Array.from(document.querySelectorAll(".obsidian-filter-cb:checked")).map((cb) => cb.value)
    );
    const nodes = [];
    const edges = [];
    const nodeMap = new Map();

    const addNode = (n) => {
      if (nodeMap.has(n.id)) return nodeMap.get(n.id);
      nodes.push(n);
      nodeMap.set(n.id, n);
      return n;
    };
    const addEdge = (a, b, strength = 1) => {
      if (!nodeMap.has(a) || !nodeMap.has(b) || a === b) return;
      edges.push({ source: a, target: b, strength });
    };

    const viewsMap = (state.usageStats && state.usageStats.viewsByScreen) || {};
    const secsMap = (state.usageStats && state.usageStats.secondsByScreen) || {};

    // Center hub
    addNode({
      id: "hub_rebrain",
      kind: "screen",
      label: state.userName ? `Re-Brain · ${state.userName}` : "Re-Brain",
      color: "#ec4899",
      r: 18,
      nav: "visao-geral",
      desc: `Nível ${computeLevelProgress(state.xp || 0).level} · ${(state.xp || 0).toLocaleString("pt-BR")} XP acumulados.`
    });

    if (enabledKinds.has("screen")) {
      CUSTOMIZABLE_MENU_ITEMS.forEach((m) => {
        const visits = Number(viewsMap[m.id]) || 0;
        const secs = Number(secsMap[m.id]) || 0;
        if (visits > 0 || ["habitos", "diario", "cadernos", "jogos", "agenda"].includes(m.id)) {
          addNode({
            id: `scr_${m.id}`,
            kind: "screen",
            label: m.label,
            color: "#f472b6",
            r: Math.min(16, 7 + Math.round(Math.sqrt(visits) * 2.2)),
            nav: m.id,
            desc: `${visits} visita(s) registrada(s) · Tempo acumulado: ${formatCompactDurationSec(secs)}.`
          });
          addEdge("hub_rebrain", `scr_${m.id}`, 0.7);
        }
      });

      // Connect real frequent screen-to-screen transitions
      const transCount = {};
      ((state.usageStats && state.usageStats.transitions) || []).forEach((t) => {
        if (!t || !t.from || !t.to) return;
        const k = `${t.from}->${t.to}`;
        transCount[k] = (transCount[k] || 0) + 1;
      });
      Object.entries(transCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 14)
        .forEach(([k, cnt]) => {
          const [from, to] = k.split("->");
          addEdge(`scr_${from}`, `scr_${to}`, Math.min(2, 0.5 + cnt * 0.25));
        });
    }

    if (enabledKinds.has("notebook")) {
      (state.notebooks || []).slice(0, 18).forEach((nb) => {
        const nid = `nb_${nb.id}`;
        addNode({
          id: nid,
          kind: "notebook",
          label: (nb.title || "Caderno").slice(0, 22),
          color: "#a78bfa",
          r: 8 + Math.min(5, Math.floor(((nb.notes || "").length + (nb.aiSummary || "").length) / 400)),
          nav: "cadernos",
          notebookId: nb.id,
          desc: `Caderno (${nb.category || "Geral"}) · ${(nb.recordings || []).length} áudio(s).`
        });
        addEdge(nodeMap.has("scr_cadernos") ? "scr_cadernos" : "hub_rebrain", nid, 0.9);
      });
    }

    if (enabledKinds.has("habit")) {
      ((state.habits && state.habits.items) || []).slice(0, 14).forEach((h) => {
        const hid = `hab_${h.id}`;
        let checks = 0;
        Object.values((state.habits && state.habits.completions) || {}).forEach((arr) => {
          if (Array.isArray(arr) && arr.includes(h.id)) checks++;
        });
        addNode({
          id: hid,
          kind: "habit",
          label: (h.name || "Hábito").slice(0, 20),
          color: "#34d399",
          r: Math.min(14, 6 + Math.round(Math.sqrt(checks) * 1.8)),
          nav: h.nav || "habitos",
          desc: `Hábito · ${checks} dia(s) concluído(s) no histórico.`
        });
        addEdge(nodeMap.has("scr_habitos") ? "scr_habitos" : "hub_rebrain", hid, 0.8);
        if (h.nav && nodeMap.has(`scr_${h.nav}`)) {
          addEdge(hid, `scr_${h.nav}`, 0.6);
        }
      });
    }

    if (enabledKinds.has("mood")) {
      const moodCounts = {};
      Object.values((state.journal && state.journal.entries) || {}).forEach((e) => {
        if (!e) return;
        const arr = Array.isArray(e.moods) && e.moods.length ? e.moods : e.mood ? [e.mood] : [];
        arr.forEach((m) => {
          const clean = String(m || "").trim();
          if (clean) moodCounts[clean] = (moodCounts[clean] || 0) + 1;
        });
      });
      Object.entries(moodCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .forEach(([mood, cnt]) => {
          const mid = `mood_${mood}`;
          addNode({
            id: mid,
            kind: "mood",
            label: mood.slice(0, 18),
            color: "#fbbf24",
            r: Math.min(15, 7 + cnt * 1.4),
            nav: "diario",
            desc: `Emoção registrada ${cnt}x no Diário.`
          });
          addEdge(nodeMap.has("scr_diario") ? "scr_diario" : "hub_rebrain", mid, 0.85);
        });
    }

    if (enabledKinds.has("goal")) {
      ((state.reading && state.reading.books) || []).slice(0, 8).forEach((b) => {
        const bid = `book_${b.id}`;
        addNode({
          id: bid,
          kind: "goal",
          label: (b.title || "Livro").slice(0, 20),
          color: "#38bdf8",
          r: 8,
          nav: "leitura",
          desc: `Livro (${b.status === "concluido" ? "Concluído" : b.status === "lendo" ? "Lendo agora" : "Quero ler"}).`
        });
        addEdge(nodeMap.has("scr_leitura") ? "scr_leitura" : "hub_rebrain", bid, 0.8);
      });
      ((state.yearlyGoals && state.yearlyGoals.current) || []).slice(0, 6).forEach((g) => {
        const gid = `goal_${g.id}`;
        addNode({
          id: gid,
          kind: "goal",
          label: (g.title || "Meta").slice(0, 22),
          color: "#0ea5e9",
          r: 10,
          nav: "configuracoes",
          desc: `Meta anual · ${g.done ? "Concluída ✓" : "Em andamento"}`
        });
        addEdge("hub_rebrain", gid, 0.75);
      });
    }

    return { nodes, edges };
  }

  function updateObsidianInspector(node) {
    const kindEl = document.getElementById("obsidian-sel-kind");
    const titleEl = document.getElementById("obsidian-sel-title");
    const descEl = document.getElementById("obsidian-sel-desc");
    const linksEl = document.getElementById("obsidian-sel-links");
    const openBtn = document.getElementById("obsidian-sel-open-btn");
    const footerEl = document.getElementById("obsidian-stats-footer");

    if (footerEl) {
      footerEl.textContent = `${obsidianSim.nodes.length} nós · ${obsidianSim.edges.length} conexões mapeadas`;
    }
    if (!node) return;
    const kindLabels = { screen: "Tela do Sistema", notebook: "Caderno", habit: "Hábito", mood: "Emoção", goal: "Livro / Meta" };
    if (kindEl) kindEl.textContent = kindLabels[node.kind] || "Nó";
    if (titleEl) titleEl.textContent = node.label;
    if (descEl) descEl.textContent = node.desc || "";

    const neighborIds = new Set();
    obsidianSim.edges.forEach((e) => {
      if (e.source === node.id) neighborIds.add(e.target);
      else if (e.target === node.id) neighborIds.add(e.source);
    });
    const neighbors = obsidianSim.nodes.filter((n) => neighborIds.has(n.id));
    if (linksEl) {
      linksEl.innerHTML = neighbors.length
        ? neighbors
            .slice(0, 10)
            .map(
              (nb) => `<button type="button" data-obs-focus="${escapeHtml(nb.id)}" class="px-2 py-0.5 rounded-full text-[11px] bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose cursor-pointer">${escapeHtml(nb.label)}</button>`
            )
            .join("")
        : `<span class="text-[11px] text-light-on-surface-variant">Sem conexões diretas visíveis.</span>`;
      linksEl.querySelectorAll("[data-obs-focus]").forEach((b) => {
        b.addEventListener("click", () => {
          const found = obsidianSim.nodes.find((x) => x.id === b.dataset.obsFocus);
          if (found) {
            obsidianSim.selectedNodeId = found.id;
            updateObsidianInspector(found);
          }
        });
      });
    }
    if (openBtn) {
      if (node.nav) {
        openBtn.hidden = false;
        openBtn.textContent = node.notebookId ? "Abrir este caderno →" : `Ir para ${node.label} →`;
        openBtn.onclick = () => {
          if (node.notebookId) activeNotebookId = node.notebookId;
          navigateTo(node.nav);
        };
      } else {
        openBtn.hidden = true;
      }
    }
  }

  function startObsidianGraph() {
    const canvas = document.getElementById("obsidian-graph-canvas");
    if (!canvas) return;
    if (obsidianSim.rafId) {
      cancelAnimationFrame(obsidianSim.rafId);
      obsidianSim.rafId = null;
    }

    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width || 640));
    const h = Math.max(320, Math.round(rect.height || 440));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { nodes, edges } = buildObsidianGraphData();
    const cx = w / 2;
    const cy = h / 2;
    nodes.forEach((n, idx) => {
      if (n.id === "hub_rebrain") {
        n.x = cx;
        n.y = cy;
      } else {
        const angle = (idx / Math.max(1, nodes.length - 1)) * Math.PI * 2;
        const rad = Math.min(w, h) * (0.22 + (idx % 3) * 0.11);
        n.x = cx + Math.cos(angle) * rad + (Math.random() - 0.5) * 24;
        n.y = cy + Math.sin(angle) * rad + (Math.random() - 0.5) * 24;
      }
      n.vx = 0;
      n.vy = 0;
    });

    obsidianSim.nodes = nodes;
    obsidianSim.edges = edges;
    const nodeById = new Map(nodes.map((n) => [n.id, n]));
    if (!obsidianSim.selectedNodeId || !nodeById.has(obsidianSim.selectedNodeId)) {
      obsidianSim.selectedNodeId = nodes[0] ? nodes[0].id : null;
    }
    if (obsidianSim.selectedNodeId) updateObsidianInspector(nodeById.get(obsidianSim.selectedNodeId));

    const getPointerPos = (ev) => {
      const r = canvas.getBoundingClientRect();
      const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
      const clientY = ev.touches ? ev.touches[0].clientY : ev.clientY;
      return { x: clientX - r.left, y: clientY - r.top };
    };
    const hitNode = (px, py) => {
      for (let i = obsidianSim.nodes.length - 1; i >= 0; i--) {
        const n = obsidianSim.nodes[i];
        const dx = px - n.x;
        const dy = py - n.y;
        if (dx * dx + dy * dy <= (n.r + 7) * (n.r + 7)) return n;
      }
      return null;
    };

    if (!obsidianSim.bound) {
      obsidianSim.bound = true;
      canvas.addEventListener("pointerdown", (ev) => {
        const { x, y } = getPointerPos(ev);
        const hit = hitNode(x, y);
        if (hit) {
          obsidianSim.draggingNode = hit;
          obsidianSim.selectedNodeId = hit.id;
          updateObsidianInspector(hit);
        }
      });
      canvas.addEventListener("pointermove", (ev) => {
        const { x, y } = getPointerPos(ev);
        if (obsidianSim.draggingNode) {
          obsidianSim.draggingNode.x = Math.max(20, Math.min(w - 20, x));
          obsidianSim.draggingNode.y = Math.max(20, Math.min(h - 20, y));
          obsidianSim.draggingNode.vx = 0;
          obsidianSim.draggingNode.vy = 0;
        } else {
          const hit = hitNode(x, y);
          obsidianSim.hoveredNodeId = hit ? hit.id : null;
          canvas.style.cursor = hit ? "pointer" : "grab";
        }
      });
      window.addEventListener("pointerup", () => {
        obsidianSim.draggingNode = null;
      });
    }

    let ticks = 0;
    const step = () => {
      if (activeView !== "insights" || activeInsightsTab !== "obsidian") {
        obsidianSim.rafId = null;
        return;
      }
      ticks++;
      const ns = obsidianSim.nodes;
      const es = obsidianSim.edges;
      const map = new Map(ns.map((n) => [n.id, n]));

      // Gentle force simulation (cools down smoothly while still reacting to drag)
      const alpha = obsidianSim.draggingNode ? 0.35 : Math.max(0.02, 0.38 * Math.pow(0.985, ticks));
      for (let i = 0; i < ns.length; i++) {
        const a = ns[i];
        for (let j = i + 1; j < ns.length; j++) {
          const b = ns[j];
          const dx = b.x - a.x || 0.1;
          const dy = b.y - a.y || 0.1;
          const dist2 = dx * dx + dy * dy + 120;
          const force = (1300 / dist2) * alpha;
          const fx = dx * force * 0.04;
          const fy = dy * force * 0.04;
          if (a !== obsidianSim.draggingNode) { a.vx -= fx; a.vy -= fy; }
          if (b !== obsidianSim.draggingNode) { b.vx += fx; b.vy += fy; }
        }
      }
      es.forEach((e) => {
        const a = map.get(e.source);
        const b = map.get(e.target);
        if (!a || !b) return;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const ideal = a.id === "hub_rebrain" || b.id === "hub_rebrain" ? 115 : 85;
        const diff = (dist - ideal) * 0.018 * alpha;
        const fx = (dx / dist) * diff;
        const fy = (dy / dist) * diff;
        if (a !== obsidianSim.draggingNode) { a.vx += fx; a.vy += fy; }
        if (b !== obsidianSim.draggingNode) { b.vx -= fx; b.vy -= fy; }
      });
      ns.forEach((n) => {
        if (n === obsidianSim.draggingNode) return;
        // Soft pull to center
        n.vx += (cx - n.x) * 0.0022 * alpha;
        n.vy += (cy - n.y) * 0.0022 * alpha;
        n.vx *= 0.82;
        n.vy *= 0.82;
        n.x = Math.max(24, Math.min(w - 24, n.x + n.vx));
        n.y = Math.max(24, Math.min(h - 24, n.y + n.vy));
      });

      // Draw frame
      ctx.clearRect(0, 0, w, h);
      const focusId = obsidianSim.hoveredNodeId || obsidianSim.selectedNodeId;
      const connected = new Set();
      if (focusId) {
        connected.add(focusId);
        es.forEach((e) => {
          if (e.source === focusId) connected.add(e.target);
          if (e.target === focusId) connected.add(e.source);
        });
      }

      es.forEach((e) => {
        const a = map.get(e.source);
        const b = map.get(e.target);
        if (!a || !b) return;
        const active = !focusId || (e.source === focusId || e.target === focusId);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = active ? "rgba(196, 181, 253, 0.55)" : "rgba(148, 163, 184, 0.14)";
        ctx.lineWidth = active ? 1.4 : 0.8;
        ctx.stroke();
      });

      ns.forEach((n) => {
        const isFocus = n.id === focusId;
        const isAdj = !focusId || connected.has(n.id);
        ctx.save();
        ctx.globalAlpha = isAdj ? 1 : 0.25;
        if (isFocus) {
          ctx.shadowColor = n.color;
          ctx.shadowBlur = 16;
        }
        ctx.beginPath();
        ctx.arc(n.x, n.y, isFocus ? n.r + 2.5 : n.r, 0, Math.PI * 2);
        ctx.fillStyle = n.color;
        ctx.fill();
        ctx.lineWidth = isFocus ? 2 : 1;
        ctx.strokeStyle = isFocus ? "#ffffff" : "rgba(255,255,255,0.4)";
        ctx.stroke();
        ctx.restore();

        if (isAdj || n.r >= 11) {
          ctx.save();
          ctx.globalAlpha = isAdj ? 0.95 : 0.3;
          ctx.font = `${isFocus ? "600 12px" : "500 10.5px"} "Plus Jakarta Sans", system-ui, sans-serif`;
          ctx.fillStyle = "#f1f5f9";
          ctx.textAlign = "center";
          ctx.fillText(n.label, n.x, n.y + n.r + 13);
          ctx.restore();
        }
      });

      obsidianSim.rafId = requestAnimationFrame(step);
    };
    obsidianSim.rafId = requestAnimationFrame(step);
  }

  // --- Coach IA & Sidebar Menu Personalizer ---
  function buildUsageBehaviorSummary() {
    const viewsMap = (state.usageStats && state.usageStats.viewsByScreen) || {};
    const secsMap = (state.usageStats && state.usageStats.secondsByScreen) || {};
    const ranked = CUSTOMIZABLE_MENU_ITEMS.map((m) => ({
      id: m.id,
      label: m.label,
      visits: Number(viewsMap[m.id]) || 0,
      seconds: Number(secsMap[m.id]) || 0
    })).sort((a, b) => b.visits - a.visits || b.seconds - a.seconds);

    const last7 = getLast7DateKeysSet();
    const habitItems = (state.habits && state.habits.items) || [];
    let checks7 = 0;
    last7.forEach((dk) => {
      checks7 += ((state.habits && state.habits.completions && state.habits.completions[dk]) || []).length;
    });
    const habitRate7d = habitItems.length ? Math.min(100, Math.round((checks7 / (habitItems.length * 7)) * 100)) : 0;

    return {
      userName: state.userName || "",
      level: computeLevelProgress(state.xp || 0).level,
      topScreens: ranked.filter((x) => x.visits > 0).slice(0, 6),
      unusedScreens: ranked.filter((x) => x.visits <= 1),
      habitRate7d,
      journalCount: Object.keys((state.journal && state.journal.entries) || {}).length,
      notebooksCount: (state.notebooks || []).length,
      gamesCount: ((state.gameStats && state.gameStats.history) || []).length,
      booksCount: ((state.reading && state.reading.books) || []).length,
      hiddenMenus: state.hiddenMenuViews || []
    };
  }

  function renderCoachAnalysisHTML(analysis) {
    const out = document.getElementById("coach-ai-output");
    if (!out || !analysis) return;
    const strengths = Array.isArray(analysis.strengths) ? analysis.strengths : [];
    const underused = Array.isArray(analysis.underusedSuggestions) ? analysis.underusedSuggestions : [];
    const menuRecs = Array.isArray(analysis.menuRecommendations) ? analysis.menuRecommendations : [];

    out.innerHTML = `
      <div class="p-3.5 rounded-xl bg-light-primary-container/35 dark:bg-dark-primary-container/30 border border-vibrant-rose/35">
        <p class="font-headline text-headline-md text-light-primary dark:text-soft-neon-pink">${escapeHtml(analysis.headline || "Diagnóstico Comportamental")}</p>
        ${analysis.nextStep ? `<p class="font-body text-[13px] mt-1"><strong>Próximo passo sugerido:</strong> ${escapeHtml(analysis.nextStep)}</p>` : ""}
      </div>
      ${
        strengths.length
          ? `<div class="flex flex-col gap-1.5">
              <p class="font-label text-label-sm">✨ O que já está funcionando muito bem</p>
              <ul class="list-disc pl-5 text-[13px] flex flex-col gap-1 text-light-on-surface dark:text-dark-on-surface">
                ${strengths.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}
              </ul>
            </div>`
          : ""
      }
      ${
        underused.length
          ? `<div class="flex flex-col gap-1.5">
              <p class="font-label text-label-sm">🧭 Recursos que podem te ajudar mais</p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${underused
                  .map(
                    (u) => `<div class="p-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col justify-between gap-1.5">
                      <div>
                        <p class="font-label text-[12px] font-semibold">${escapeHtml(u.label || u.viewId)}</p>
                        <p class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(u.why || "")}</p>
                      </div>
                      ${u.viewId ? `<button type="button" data-coach-open="${escapeHtml(u.viewId)}" class="self-start text-[11px] font-label text-light-primary dark:text-soft-neon-pink hover:underline cursor-pointer">Testar agora →</button>` : ""}
                    </div>`
                  )
                  .join("")}
              </div>
            </div>`
          : ""
      }
      ${
        menuRecs.length
          ? `<div class="flex flex-col gap-1.5">
              <p class="font-label text-label-sm">🧹 Sugestão de limpeza do menu lateral</p>
              <div class="flex flex-wrap gap-2">
                ${menuRecs
                  .map(
                    (r) => `<button type="button" data-coach-hide="${escapeHtml(r.viewId)}" title="${escapeHtml(r.reason || "")}" class="px-2.5 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container hover:border-vibrant-rose text-[11px] font-label cursor-pointer">Ocultar "${escapeHtml(r.label || r.viewId)}"</button>`
                  )
                  .join("")}
              </div>
            </div>`
          : ""
      }
    `;

    out.querySelectorAll("[data-coach-open]").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.dataset.coachOpen));
    });
    out.querySelectorAll("[data-coach-hide]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const vid = btn.dataset.coachHide;
        if (!Array.isArray(state.hiddenMenuViews)) state.hiddenMenuViews = [];
        if (!state.hiddenMenuViews.includes(vid)) {
          state.hiddenMenuViews.push(vid);
          applySidebarMenuVisibility();
          scheduleSave();
          renderCoachAndMenusTab();
          showToast("Tela ocultada do menu lateral (você pode reativar abaixo quando quiser).");
        }
      });
    });
  }

  function renderCoachAndMenusTab() {
    const summary = buildUsageBehaviorSummary();
    const barsEl = document.getElementById("coach-usage-bars");
    if (barsEl) {
      const viewsMap = (state.usageStats && state.usageStats.viewsByScreen) || {};
      const secsMap = (state.usageStats && state.usageStats.secondsByScreen) || {};
      const all = CUSTOMIZABLE_MENU_ITEMS.map((m) => ({
        ...m,
        visits: Number(viewsMap[m.id]) || 0,
        secs: Number(secsMap[m.id]) || 0
      })).sort((a, b) => b.visits - a.visits || b.secs - a.secs);
      const maxV = Math.max(1, all[0] ? all[0].visits : 1);

      barsEl.innerHTML = all
        .slice(0, 10)
        .map((item) => {
          const pct = Math.round((item.visits / maxV) * 100);
          return `<div class="flex flex-col gap-1">
            <div class="flex items-center justify-between text-[12px]">
              <span class="font-medium inline-flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[15px] text-light-primary dark:text-soft-neon-pink">${item.icon}</span>
                <span>${escapeHtml(item.label)}</span>
              </span>
              <span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${item.visits}x · ${formatCompactDurationSec(item.secs)}</span>
            </div>
            <div class="w-full h-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
              <div class="h-full rounded-full bg-light-primary dark:bg-dark-primary" style="width:${Math.max(item.visits ? 6 : 0, pct)}%"></div>
            </div>
          </div>`;
        })
        .join("");
    }

    if (state.lastCoachAnalysis) {
      renderCoachAnalysisHTML(state.lastCoachAnalysis);
    }

    // Sidebar Menu Visibility toggles
    const gridEl = document.getElementById("menu-visibility-grid");
    if (gridEl) {
      const hiddenSet = new Set(Array.isArray(state.hiddenMenuViews) ? state.hiddenMenuViews : []);
      const viewsMap = (state.usageStats && state.usageStats.viewsByScreen) || {};
      gridEl.innerHTML = CUSTOMIZABLE_MENU_ITEMS.map((item) => {
        const visible = !hiddenSet.has(item.id);
        const visits = Number(viewsMap[item.id]) || 0;
        return `<label class="flex items-center justify-between gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
          visible
            ? "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant"
            : "bg-light-surface-container/40 dark:bg-dark-surface-container/40 border-light-outline-variant/60 opacity-65"
        }">
          <span class="flex items-center gap-2 min-w-0">
            <span class="material-symbols-outlined text-[18px] text-light-primary dark:text-soft-neon-pink shrink-0">${item.icon}</span>
            <span class="min-w-0">
              <span class="block font-label text-[13px] truncate">${escapeHtml(item.label)}</span>
              <span class="block font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${item.group} · ${visits} visita(s)</span>
            </span>
          </span>
          <input type="checkbox" data-menu-vis="${escapeHtml(item.id)}" ${visible ? "checked" : ""} class="rounded text-vibrant-rose focus:ring-vibrant-rose shrink-0">
        </label>`;
      }).join("");

      gridEl.querySelectorAll("[data-menu-vis]").forEach((cb) => {
        cb.addEventListener("change", () => {
          const vid = cb.dataset.menuVis;
          if (!Array.isArray(state.hiddenMenuViews)) state.hiddenMenuViews = [];
          if (cb.checked) {
            state.hiddenMenuViews = state.hiddenMenuViews.filter((x) => x !== vid);
          } else if (!state.hiddenMenuViews.includes(vid)) {
            state.hiddenMenuViews.push(vid);
          }
          applySidebarMenuVisibility();
          scheduleSave();
          renderCoachAndMenusTab();
        });
      });
    }
  }

  async function runBehaviorCoachAI() {
    const btn = document.getElementById("coach-run-ai-btn");
    const out = document.getElementById("coach-ai-output");
    if (btn) btn.disabled = true;
    if (out) {
      out.innerHTML = `<div class="p-4 rounded-lg bg-light-surface-container dark:bg-dark-surface-container flex items-center gap-2 text-[13px]"><span class="material-symbols-outlined animate-spin text-light-primary">progress_activity</span><span>Analisando seu comportamento e padrões no Re-Brain...</span></div>`;
    }
    try {
      const summary = buildUsageBehaviorSummary();
      const headers = { "Content-Type": "application/json" };
      if (currentAccessToken) headers["Authorization"] = `Bearer ${currentAccessToken}`;
      const res = await fetch("/api/behavior-coach", {
        method: "POST",
        headers,
        body: JSON.stringify({ summary })
      });
      const data = await res.json();
      if (data && data.ok && data.analysis) {
        state.lastCoachAnalysis = data.analysis;
        scheduleSave();
        renderCoachAnalysisHTML(data.analysis);
        showToast("Análise do Coach IA atualizada! ✨");
      } else {
        showToast("Não foi possível atualizar a análise agora. Tente novamente em instantes.");
      }
    } catch (err) {
      console.warn("Behavior coach error:", err);
      showToast("Não foi possível atualizar a análise agora. Tente novamente.");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // ==================== ISSUE #15: RELATÓRIO DE DESENVOLVIMENTO & SAÚDE EMOCIONAL (PSICÓLOGA) ====================
  function getDateKeysWithinDays(daysCount) {
    const set = new Set();
    const now = new Date();
    for (let i = 0; i < daysCount; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const d = String(dt.getDate()).padStart(2, "0");
      set.add(`${y}-${m}-${d}`);
    }
    return set;
  }

  function buildTherapyStatsPayload(daysCount = 30) {
    const dateSet = getDateKeysWithinDays(daysCount);
    const entries = Object.entries((state.journal && state.journal.entries) || {})
      .filter(([dk]) => dateSet.has(dk))
      .sort((a, b) => b[0].localeCompare(a[0]));

    const moodMap = {};
    const diaryHighlights = [];
    entries.forEach(([dk, e]) => {
      if (!e) return;
      const moods = Array.isArray(e.moods) && e.moods.length ? e.moods : e.mood ? [e.mood] : [];
      moods.forEach((m) => {
        const clean = String(m || "").trim();
        if (clean) moodMap[clean] = (moodMap[clean] || 0) + 1;
      });
      const snippet = (e.highlight || e.title || (e.body || "").slice(0, 140)).trim();
      if (snippet) diaryHighlights.push({ date: dk, moods, text: snippet });
    });

    const topMoods = Object.entries(moodMap)
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);

    // Habits consistency + skip justifications
    const habitItems = (state.habits && state.habits.items) || [];
    const habitById = new Map(habitItems.map((h) => [h.id, h.name]));
    const doneByHabit = {};
    const skippedByHabit = {};
    const skipJustifications = [];
    let totalChecks = 0;
    let activeDays = 0;

    dateSet.forEach((dk) => {
      const doneArr = (state.habits && state.habits.completions && state.habits.completions[dk]) || [];
      if (doneArr.length > 0) activeDays++;
      totalChecks += doneArr.length;
      doneArr.forEach((hid) => {
        doneByHabit[hid] = (doneByHabit[hid] || 0) + 1;
      });
      const skipObj = (state.habits && state.habits.skips && state.habits.skips[dk]) || {};
      Object.entries(skipObj).forEach(([hid, info]) => {
        skippedByHabit[hid] = (skippedByHabit[hid] || 0) + 1;
        const reason = typeof info === "string" ? info : info && info.reason ? info.reason : "";
        if (reason && reason.trim()) {
          skipJustifications.push({
            date: dk,
            habit: habitById.get(hid) || "Atividade",
            reason: reason.trim()
          });
        }
      });
    });

    const strongestHabits = habitItems
      .map((h) => ({ name: h.name, count: doneByHabit[h.id] || 0 }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count);

    const mostSkippedHabits = habitItems
      .map((h) => ({ name: h.name, skips: skippedByHabit[h.id] || 0, done: doneByHabit[h.id] || 0 }))
      .filter((x) => x.skips > 0 || x.done === 0)
      .sort((a, b) => b.skips - a.skips || a.done - b.done);

    const denom = Math.max(1, habitItems.length * Math.max(1, activeDays || Math.min(daysCount, 7)));
    const habitCompletionPct = Math.min(100, Math.round((totalChecks / denom) * 100));

    const workoutsCount = ((state.workouts && state.workouts.entries) || []).filter((w) => w && dateSet.has(w.date)).length;
    const gamesWon = ((state.gameStats && state.gameStats.history) || []).filter((g) => g && dateSet.has(g.date) && g.won !== false).length;
    const behavior = buildUsageBehaviorSummary();

    const readMins = ((state.reading && state.reading.weeklyMinutes) || []).reduce((a, b) => a + (Number(b) || 0), 0);
    const studyMins = (state.weeklyMinutes || []).reduce((a, b) => a + (Number(b) || 0), 0);
    const langMins = ((state.languages && state.languages.profiles) || []).reduce(
      (s, p) => s + ((p && Array.isArray(p.weeklyMinutes) ? p.weeklyMinutes.reduce((a, b) => a + (Number(b) || 0), 0) : 0)),
      0
    );

    return {
      daysCount,
      journalDays: entries.length,
      activeHabitDays: activeDays,
      habitCompletionPct,
      totalChecks,
      topMoods,
      strongestHabits: strongestHabits.slice(0, 6),
      mostSkippedHabits: mostSkippedHabits.slice(0, 5),
      skipJustifications: skipJustifications.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15),
      diaryHighlights: diaryHighlights.slice(0, 10),
      workoutsCount,
      gamesWon,
      totalFocusMinutes: Math.round(readMins + studyMins + langMins),
      topScreens: behavior.topScreens.slice(0, 5)
    };
  }

  function renderTherapyAIHTML(report) {
    const bodyEl = document.getElementById("therapy-ai-body");
    const badgeEl = document.getElementById("therapy-ai-badge");
    if (!bodyEl || !report) return;
    if (badgeEl) badgeEl.textContent = "Síntese atualizada ✓";
    const topics = Array.isArray(report.therapyTopics) ? report.therapyTopics : [];
    bodyEl.innerHTML = `
      <div>
        <p class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink mb-0.5">Panorama Geral do Período</p>
        <p>${escapeHtml(report.executiveSummary || "")}</p>
      </div>
      <div>
        <p class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink mb-0.5">Padrões Emocionais</p>
        <p>${escapeHtml(report.emotionalPatterns || "")}</p>
      </div>
      <div>
        <p class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink mb-0.5">Gatilhos, Barreiras &amp; Pausas</p>
        <p>${escapeHtml(report.triggersAndBarriers || "")}</p>
      </div>
      <div>
        <p class="font-label text-label-sm text-light-primary dark:text-soft-neon-pink mb-0.5">Pontos Fortes &amp; Evolução</p>
        <p>${escapeHtml(report.strengthsAndGrowth || "")}</p>
      </div>
      ${
        topics.length
          ? `<div class="p-3 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
              <p class="font-label text-label-sm mb-1.5">💬 Tópicos &amp; Perguntas Sugeridas para a Sessão</p>
              <ul class="list-disc pl-5 flex flex-col gap-1">
                ${topics.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}
              </ul>
            </div>`
          : ""
      }
    `;
  }

  function renderTherapyReportTab() {
    const sel = document.getElementById("therapy-period-select");
    const days = Number(sel && sel.value) || 30;
    const periodLabel = days === 7 ? "Últimos 7 dias" : days === 90 ? "Últimos 90 dias" : days === 365 ? "Último ano" : "Últimos 30 dias";
    const stats = buildTherapyStatsPayload(days);

    const metaEl = document.getElementById("therapy-report-meta");
    if (metaEl) {
      const todayStr = new Date().toLocaleDateString("pt-BR");
      metaEl.textContent = `${state.userName || "Paciente"} · Período: ${periodLabel} · Gerado em ${todayStr}`;
    }

    const kpiEl = document.getElementById("therapy-kpi-row");
    if (kpiEl) {
      const cards = [
        { lbl: "Dias no Diário", val: `${stats.journalDays}`, sub: "registros emocionais" },
        { lbl: "Constância Hábitos", val: `${stats.habitCompletionPct}%`, sub: `${stats.activeHabitDays} dia(s) ativos` },
        { lbl: "Exercícios", val: `${stats.workoutsCount}`, sub: "treinos no período" },
        { lbl: "Jogos Cognitivos", val: `${stats.gamesWon}`, sub: "partidas concluídas" }
      ];
      kpiEl.innerHTML = cards
        .map(
          (c) => `<div class="p-3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <p class="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${c.lbl}</p>
            <p class="font-headline text-headline-md text-light-primary dark:text-soft-neon-pink">${c.val}</p>
            <p class="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${c.sub}</p>
          </div>`
        )
        .join("");
    }

    const emoEl = document.getElementById("therapy-emotions-bars");
    if (emoEl) {
      const maxM = Math.max(1, stats.topMoods[0] ? stats.topMoods[0].count : 1);
      emoEl.innerHTML = stats.topMoods.length
        ? stats.topMoods
            .slice(0, 7)
            .map((m) => {
              const pct = Math.round((m.count / maxM) * 100);
              return `<div class="flex flex-col gap-0.5">
                <div class="flex justify-between text-[12px]">
                  <span class="font-medium">${escapeHtml(m.label)}</span>
                  <span class="font-mono text-[11px]">${m.count}x</span>
                </div>
                <div class="w-full h-1.5 rounded-full bg-light-surface dark:bg-dark-surface overflow-hidden">
                  <div class="h-full rounded-full bg-light-primary dark:bg-dark-primary" style="width:${pct}%"></div>
                </div>
              </div>`;
            })
            .join("")
        : `<p class="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Nenhuma emoção registrada no Diário neste período.</p>`;
    }

    const behEl = document.getElementById("therapy-behavior-summary");
    if (behEl) {
      const strongHtml = stats.strongestHabits.length
        ? stats.strongestHabits.slice(0, 4).map((h) => `${escapeHtml(h.name)} (${h.count}x)`).join(" · ")
        : "Sem marcações ainda";
      const screensHtml = stats.topScreens.length
        ? stats.topScreens.slice(0, 4).map((s) => `${escapeHtml(s.label)} (${s.visits}x)`).join(" · ")
        : "Começando a mapear uso";
      behEl.innerHTML = `
        <p><strong>Hábitos mais consistentes:</strong> ${strongHtml}</p>
        <p><strong>Áreas mais acessadas no app:</strong> ${screensHtml}</p>
        <p><strong>Tempo de foco recente:</strong> ~${stats.totalFocusMinutes} min (estudos, leitura e idiomas)</p>
      `;
    }

    const skipsEl = document.getElementById("therapy-skips-list");
    if (skipsEl) {
      skipsEl.innerHTML = stats.skipJustifications.length
        ? stats.skipJustifications
            .slice(0, 8)
            .map((s) => {
              const dt = s.date ? s.date.split("-").reverse().slice(0, 2).join("/") : "";
              return `<div class="p-2 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                <span class="font-mono text-[10px] text-light-primary dark:text-soft-neon-pink">${dt} · ${escapeHtml(s.habit)}</span>
                <p class="text-[12px] mt-0.5">"${escapeHtml(s.reason)}"</p>
              </div>`;
            })
            .join("")
        : `<p class="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Nenhuma justificativa de "não feito" registrada neste período.</p>`;
    }

    const highEl = document.getElementById("therapy-diary-highlights");
    if (highEl) {
      highEl.innerHTML = stats.diaryHighlights.length
        ? stats.diaryHighlights
            .slice(0, 6)
            .map((d) => {
              const dt = d.date ? d.date.split("-").reverse().slice(0, 2).join("/") : "";
              return `<div class="p-2 rounded-md bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant">
                <span class="font-mono text-[10px] text-light-on-surface-variant">${dt}${d.moods.length ? ` · ${escapeHtml(d.moods.join(", "))}` : ""}</span>
                <p class="text-[12px] mt-0.5">${escapeHtml(d.text)}</p>
              </div>`;
            })
            .join("")
        : `<p class="text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Sem destaques salvos no Diário neste período.</p>`;
    }

    if (state.lastTherapyReport) {
      renderTherapyAIHTML(state.lastTherapyReport);
    }
  }

  async function generateTherapyReportAI() {
    const btn = document.getElementById("therapy-generate-ai-btn");
    const bodyEl = document.getElementById("therapy-ai-body");
    const sel = document.getElementById("therapy-period-select");
    const days = Number(sel && sel.value) || 30;
    const periodLabel = days === 7 ? "Últimos 7 dias" : days === 90 ? "Últimos 90 dias" : days === 365 ? "Último ano" : "Últimos 30 dias";
    const stats = buildTherapyStatsPayload(days);

    if (btn) btn.disabled = true;
    if (bodyEl) {
      bodyEl.innerHTML = `<div class="flex items-center gap-2 text-[13px]"><span class="material-symbols-outlined animate-spin text-light-primary">progress_activity</span><span>Consolidando emoções, justificativas e padrões comportamentais...</span></div>`;
    }
    try {
      const headers = { "Content-Type": "application/json" };
      if (currentAccessToken) headers["Authorization"] = `Bearer ${currentAccessToken}`;
      const res = await fetch("/api/therapy-report", {
        method: "POST",
        headers,
        body: JSON.stringify({
          periodLabel,
          userName: state.userName || "Paciente",
          stats
        })
      });
      const data = await res.json();
      if (data && data.ok && data.report) {
        state.lastTherapyReport = data.report;
        scheduleSave();
        renderTherapyAIHTML(data.report);
        showToast("Relatório para Psicóloga gerado com sucesso! ✨");
      } else {
        showToast("Não foi possível gerar a síntese agora. Tente novamente.");
      }
    } catch (err) {
      console.warn("Therapy report error:", err);
      showToast("Não foi possível gerar a síntese agora. Tente novamente.");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function copyTherapyReportText() {
    const sel = document.getElementById("therapy-period-select");
    const days = Number(sel && sel.value) || 30;
    const periodLabel = days === 7 ? "Últimos 7 dias" : days === 90 ? "Últimos 90 dias" : days === 365 ? "Último ano" : "Últimos 30 dias";
    const stats = buildTherapyStatsPayload(days);
    const ai = state.lastTherapyReport;
    const lines = [
      `RELATÓRIO DE DESENVOLVIMENTO & SAÚDE EMOCIONAL — RE-BRAIN`,
      `Nome: ${state.userName || "Paciente"} | Período: ${periodLabel} | Data: ${new Date().toLocaleDateString("pt-BR")}`,
      ``,
      `📊 INDICADORES`,
      `- Dias registrados no Diário: ${stats.journalDays}`,
      `- Constância em hábitos: ${stats.habitCompletionPct}% (${stats.activeHabitDays} dias ativos)`,
      `- Exercícios: ${stats.workoutsCount} | Jogos cognitivos: ${stats.gamesWon}`,
      `- Emoções mais frequentes: ${stats.topMoods.slice(0, 5).map((m) => `${m.label} (${m.count}x)`).join(", ") || "Sem registros"}`,
      ``
    ];
    if (stats.skipJustifications.length) {
      lines.push(`📝 JUSTIFICATIVAS DE PAUSAS / NÃO FEITO`);
      stats.skipJustifications.slice(0, 8).forEach((s) => lines.push(`- [${s.date}] ${s.habit}: ${s.reason}`));
      lines.push(``);
    }
    if (ai) {
      lines.push(`✨ SÍNTESE REFLEXIVA`);
      lines.push(`Resumo: ${ai.executiveSummary || ""}`);
      lines.push(`Padrões Emocionais: ${ai.emotionalPatterns || ""}`);
      lines.push(`Barreiras & Gatilhos: ${ai.triggersAndBarriers || ""}`);
      lines.push(`Pontos Fortes: ${ai.strengthsAndGrowth || ""}`);
      if (Array.isArray(ai.therapyTopics) && ai.therapyTopics.length) {
        lines.push(``, `💬 TÓPICOS PARA A SESSÃO`);
        ai.therapyTopics.forEach((t, i) => lines.push(`${i + 1}. ${t}`));
      }
    }
    navigator.clipboard
      .writeText(lines.join("\n"))
      .then(() => showToast("Relatório copiado! Pronto para colar ou enviar 📋"))
      .catch(() => showToast("Não foi possível copiar automaticamente."));
  }

  function setInsightsSubtab(tab) {
    activeInsightsTab = tab || "obsidian";
    ["obsidian", "coach", "terapia"].forEach((t) => {
      const panel = document.getElementById(`insights-panel-${t}`);
      if (panel) panel.hidden = t !== activeInsightsTab;
    });
    document.querySelectorAll(".insights-tab-btn").forEach((btn) => {
      const active = btn.dataset.insightsTab === activeInsightsTab;
      btn.className = active
        ? "insights-tab-btn px-3.5 py-2 rounded-lg font-label text-label-sm bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary cursor-pointer"
        : "insights-tab-btn px-3.5 py-2 rounded-lg font-label text-label-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer";
    });
    if (activeInsightsTab === "obsidian") {
      setTimeout(startObsidianGraph, 30);
    } else if (activeInsightsTab === "coach") {
      renderCoachAndMenusTab();
    } else if (activeInsightsTab === "terapia") {
      renderTherapyReportTab();
    }
  }

  function renderInsightsView(forcedTab) {
    const pill = document.getElementById("insights-telemetry-pill");
    if (pill) {
      const phActive = Boolean(lastServerStatus && lastServerStatus.integrations && lastServerStatus.integrations.posthog);
      const totalVisits = Object.values((state.usageStats && state.usageStats.viewsByScreen) || {}).reduce(
        (s, v) => s + (Number(v) || 0),
        0
      );
      pill.textContent = phActive
        ? `PostHog + Telemetria ativa (${totalVisits} acessos)`
        : `Telemetria ativa (${totalVisits} acessos mapeados)`;
    }
    setInsightsSubtab(forcedTab || activeInsightsTab || "obsidian");
  }

  // ==================== ISSUE #18: PAINEL ADMINISTRATIVO INTEGRADO ====================
  const ADMIN_LINK_BLOCKS = [
    {
      title: "1. Banco, Usuários & Storage",
      icon: "database",
      links: [
        { label: "Supabase Dashboard", url: "https://supabase.com/dashboard", hint: "Projeto, Tabelas, Auth e Storage" },
        { label: "Uso & Limites (500MB DB / 1GB Storage)", url: "https://supabase.com/dashboard/org/_/usage", hint: "Cota gratuita mensal" }
      ]
    },
    {
      title: "2. Hospedagem, Logs & Performance",
      icon: "rocket_launch",
      links: [
        { label: "Vercel · Visão Geral & Deploys", url: "https://vercel.com/me-56cf/re-brain", hint: "Deploys automáticos da main" },
        { label: "Vercel · Logs em Tempo Real", url: "https://vercel.com/me-56cf/re-brain/logs", hint: "Erros nas APIs /api/*" },
        { label: "Vercel · Uso do Plano Gratuito", url: "https://vercel.com/me-56cf/~/usage", hint: "Banda e execuções" },
        { label: "Vercel · Variáveis de Ambiente", url: "https://vercel.com/me-56cf/re-brain/settings/environment-variables", hint: "Chaves e segredos" },
        { label: "Google PageSpeed / Lighthouse", url: "https://pagespeed.web.dev/analysis?url=https%3A%2F%2Fre-brain-eight.vercel.app%2F", hint: "Auditoria de velocidade e PWA" }
      ]
    },
    {
      title: "3. Consumo da IA (Gemini)",
      icon: "auto_awesome",
      links: [
        { label: "Google AI Studio · Chaves", url: "https://aistudio.google.com/apikey", hint: "Gerenciar GEMINI_API_KEY" },
        { label: "Google AI Studio · Cotas & Uso", url: "https://aistudio.google.com/usage", hint: "Limites por minuto e dia" }
      ]
    },
    {
      title: "4. Integrações Google (Agenda & Tarefas)",
      icon: "calendar_month",
      links: [
        { label: "Google Cloud · Painel de APIs", url: "https://console.cloud.google.com/apis/dashboard", hint: "Tráfego Calendar + Tasks" },
        { label: "Credenciais OAuth", url: "https://console.cloud.google.com/apis/credentials", hint: "Client ID e Secret" },
        { label: "Público / Usuários de Teste OAuth", url: "https://console.cloud.google.com/auth/audience", hint: "Liberar novos e-mails" }
      ]
    },
    {
      title: "5. Código, Roadmap & Produção",
      icon: "code",
      links: [
        { label: "App em Produção", url: "https://re-brain-eight.vercel.app/", hint: "re-brain-eight.vercel.app" },
        { label: "Repositório GitHub", url: "https://github.com/h3lp3rd3v-dot/RE-BRAIN", hint: "h3lp3rd3v-dot/RE-BRAIN" },
        { label: "Issues & Roadmap", url: "https://github.com/h3lp3rd3v-dot/RE-BRAIN/issues", hint: "Pendências e ideias" }
      ]
    },
    {
      title: "6. Expansão (PostHog, Resend & R2)",
      icon: "hub",
      links: [
        { label: "PostHog Analytics", url: "https://posthog.com", hint: "Env: POSTHOG_KEY (1M eventos grátis)" },
        { label: "Resend (E-mail de Bugs #9)", url: "https://resend.com", hint: "Env: RESEND_API_KEY + BUG_REPORT_EMAIL" },
        { label: "Cloudflare R2 (Storage Extra)", url: "https://dash.cloudflare.com", hint: "10 GB/mês grátis sem custo de saída" }
      ]
    }
  ];

  async function renderAdminView(forceRefresh = false) {
    if (forceRefresh || !lastServerStatus) {
      try {
        const res = await fetch("/api/status");
        if (res.ok) lastServerStatus = await res.json();
      } catch {
        // ignore
      }
    }

    const st = lastServerStatus || {};
    const integ = st.integrations || {};

    const healthEl = document.getElementById("admin-health-grid");
    if (healthEl) {
      const checks = [
        {
          name: "Supabase (Banco & Auth)",
          ok: Boolean(integ.supabase || st.supabaseConfigured),
          detail: currentUser && currentUser.email ? `Logado: ${currentUser.email}` : "Modo nuvem / local"
        },
        {
          name: "IA Gemini (Voz, Quiz, Coach)",
          ok: Boolean(integ.gemini || st.geminiConfigured),
          detail: st.geminiModel ? `Modelo: ${st.geminiModel}` : "Fallback local ativo"
        },
        {
          name: "Google Agenda & Tarefas",
          ok: Boolean(integ.googleRefresh || getGoogleCalendarToken()),
          detail: integ.googleRefresh ? "Renovação automática ativa ✓" : "Configurar Client ID/Secret na Vercel"
        },
        {
          name: "E-mail Automático de Bugs (#9)",
          ok: Boolean(integ.resendEmail),
          detail: integ.resendEmail ? "Resend conectado ✓" : "Opcional: adicione RESEND_API_KEY na Vercel"
        },
        {
          name: "Issue Automática no GitHub (#9)",
          ok: Boolean(integ.githubAutoIssue),
          detail: integ.githubAutoIssue ? "GitHub Token ativo ✓" : "Opcional: adicione GITHUB_TOKEN na Vercel"
        },
        {
          name: "Analytics Comportamental (#5)",
          ok: true,
          detail: integ.posthog ? "PostHog + Telemetria interna ativos ✓" : "Telemetria interna ativa (PostHog opcional)"
        }
      ];
      healthEl.innerHTML = checks
        .map(
          (c) => `<div class="p-3 rounded-lg border flex items-start justify-between gap-2 ${
            c.ok
              ? "bg-success/10 border-success/35"
              : "bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant"
          }">
            <div class="min-w-0">
              <p class="font-label text-[13px] font-semibold">${escapeHtml(c.name)}</p>
              <p class="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">${escapeHtml(c.detail)}</p>
            </div>
            <span class="font-mono text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
              c.ok ? "bg-success/20 text-success font-semibold" : "bg-warning/20 text-warning"
            }">${c.ok ? "Ativo ✓" : "Pendente"}</span>
          </div>`
        )
        .join("");
    }

    // Account & Storage Snapshot
    const metricsEl = document.getElementById("admin-account-metrics");
    if (metricsEl) {
      const nbCount = (state.notebooks || []).length;
      const audioCount = (state.notebooks || []).reduce((s, n) => s + ((n && Array.isArray(n.recordings) ? n.recordings.length : 0)), 0);
      const bookCovers = ((state.reading && state.reading.books) || []).filter((b) => b && b.coverStoragePath).length;
      const skinPhotos = ((state.skincare && state.skincare.products) || []).filter((p) => p && p.imageStoragePath).length;
      const imgCount = bookCovers + skinPhotos + (state.profile && state.profile.avatarStoragePath ? 1 : 0);
      const stateKb = Math.max(1, Math.round(JSON.stringify(state).length / 1024));
      const estMediaMb = ((audioCount * 0.35) + (imgCount * 0.09)).toFixed(1);
      const journalCount = Object.keys((state.journal && state.journal.entries) || {}).length;
      const totalViews = Object.values((state.usageStats && state.usageStats.viewsByScreen) || {}).reduce((s, v) => s + (Number(v) || 0), 0);

      const items = [
        { k: "JSON do Estado", v: `${stateKb} KB`, s: "Limite DB: 500 MB" },
        { k: "Mídia estimada", v: `~${estMediaMb} MB`, s: `${audioCount} áudios · ${imgCount} fotos` },
        { k: "Cadernos", v: `${nbCount}`, s: "estudos & hobbies" },
        { k: "Diário", v: `${journalCount}`, s: "dias registrados" },
        { k: "Jogos jogados", v: `${((state.gameStats && state.gameStats.history) || []).length}`, s: "histórico total" },
        { k: "Acessos mapeados", v: `${totalViews}`, s: "eventos de navegação" }
      ];
      metricsEl.innerHTML = items
        .map(
          (i) => `<div class="p-3 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <p class="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${i.k}</p>
            <p class="font-headline text-headline-md text-light-primary dark:text-soft-neon-pink">${i.v}</p>
            <p class="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${i.s}</p>
          </div>`
        )
        .join("");
    }

    // Bug Reports summary
    const bugsEl = document.getElementById("admin-bugs-summary");
    if (bugsEl) {
      const localBugs = Array.isArray(state.bugReports) ? state.bugReports : [];
      const openCount = localBugs.filter((b) => b && b.status !== "resolved").length;
      bugsEl.innerHTML = `
        <p><strong>Relatos locais em cache:</strong> ${localBugs.length} (${openCount} em aberto) — clique em <strong>Abrir relatos</strong> para ver também todos os relatos compartilhados do Supabase.</p>
        <div class="p-2.5 rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-[12px] flex flex-col gap-1">
          <p class="font-label">Para ativar alertas automáticos (Issue #9) na Vercel:</p>
          <p class="font-mono text-[11px]">• E-mail: <code>RESEND_API_KEY</code> + <code>BUG_REPORT_EMAIL</code></p>
          <p class="font-mono text-[11px]">• GitHub Issue: <code>GITHUB_TOKEN</code> (permissão <em>Issues: Write</em>)</p>
        </div>
      `;
    }

    // 6 Admin Link Blocks
    const linksEl = document.getElementById("admin-links-grid");
    if (linksEl) {
      linksEl.innerHTML = ADMIN_LINK_BLOCKS.map(
        (blk) => `<div class="p-4 rounded-xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2.5">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-[20px] text-light-primary dark:text-soft-neon-pink">${blk.icon}</span>
            <h3 class="font-title text-title-md">${escapeHtml(blk.title)}</h3>
          </div>
          <div class="flex flex-col gap-1.5">
            ${blk.links
              .map(
                (lk) => `<a href="${escapeHtml(lk.url)}" target="_blank" rel="noopener noreferrer" class="group flex items-start justify-between gap-2 p-2 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-vibrant-rose transition-colors">
                  <span class="min-w-0">
                    <span class="block font-label text-[12px] group-hover:text-light-primary dark:group-hover:text-soft-neon-pink">${escapeHtml(lk.label)}</span>
                    <span class="block font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">${escapeHtml(lk.hint)}</span>
                  </span>
                  <span class="material-symbols-outlined text-[15px] text-light-on-surface-variant shrink-0 mt-0.5">open_in_new</span>
                </a>`
              )
              .join("")}
          </div>
        </div>`
      ).join("");
    }
  }

  function initInsightsAndAdmin() {
    document.querySelectorAll(".insights-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => setInsightsSubtab(btn.dataset.insightsTab));
    });
    document.querySelectorAll(".obsidian-filter-cb").forEach((cb) => {
      cb.addEventListener("change", () => {
        if (activeView === "insights" && activeInsightsTab === "obsidian") startObsidianGraph();
      });
    });
    const relayoutBtn = document.getElementById("obsidian-relayout-btn");
    if (relayoutBtn) relayoutBtn.addEventListener("click", startObsidianGraph);

    const coachBtn = document.getElementById("coach-run-ai-btn");
    if (coachBtn) coachBtn.addEventListener("click", runBehaviorCoachAI);

    const restoreMenusBtn = document.getElementById("menu-restore-all-btn");
    if (restoreMenusBtn) {
      restoreMenusBtn.addEventListener("click", () => {
        state.hiddenMenuViews = [];
        applySidebarMenuVisibility();
        scheduleSave();
        renderCoachAndMenusTab();
        showToast("Todas as telas foram restauradas no menu lateral!");
      });
    }

    const therapyPeriod = document.getElementById("therapy-period-select");
    if (therapyPeriod) therapyPeriod.addEventListener("change", renderTherapyReportTab);

    const therapyAiBtn = document.getElementById("therapy-generate-ai-btn");
    if (therapyAiBtn) therapyAiBtn.addEventListener("click", generateTherapyReportAI);

    const therapyCopyBtn = document.getElementById("therapy-copy-btn");
    if (therapyCopyBtn) therapyCopyBtn.addEventListener("click", copyTherapyReportText);

    const therapyPrintBtn = document.getElementById("therapy-print-btn");
    if (therapyPrintBtn) therapyPrintBtn.addEventListener("click", () => window.print());

    const adminRefreshBtn = document.getElementById("admin-refresh-health-btn");
    if (adminRefreshBtn) {
      adminRefreshBtn.addEventListener("click", async () => {
        await renderAdminView(true);
        showToast("Status das integrações atualizado ✓");
      });
    }

    const adminBugsBtn = document.getElementById("admin-open-bugs-btn");
    if (adminBugsBtn) {
      adminBugsBtn.addEventListener("click", () => {
        const trigger = document.getElementById("header-bug-report-btn");
        if (trigger) trigger.click();
      });
    }
  }

  // Boot
  populateCategoryDatalist();
  bindEvents();
  initPWA();
  initBugReportDrawer();
  initGlobalThemedPickers();
  initThemeEffectsEngine();
  initXPRewardsView();
  initXpRedeemModal();
  initMissionChallengeModals();
  initInsightsAndAdmin();
  initWelcomeSplashAndDailyFocus();
  initTypingTrainer();
  initSudoku();
  initStroop();
  initMemoryGame();
  initConexoes();
  initPalavra();
  initWordSearch();
  initOrdena();
  initCruzadinha();
  initExpresso();
  initContexto();
  initRazzle();
  loadInitialData();
})();
