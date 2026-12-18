/**
 * REBRAIN — Catálogo de Jogos Cognitivos & Mini-jogos Nativos
 * Nota técnica verificada:
 * - Murdoku permite incorporação direta via <iframe>!
 * - Contexto, Conexo, Letroso, Expresso, Ordeno, Sudoku.com, Coquetel, Racha Cuca, Razzle Puzzles e VocaType
 *   enviam cabeçalhos de segurança (CSP frame-ancestors 'none' ou X-Frame-Options SAMEORIGIN/DENY),
 *   por isso abrem em janela dedicada lado a lado com cronômetro e registro de progresso no REBRAIN,
 *   além dos jogos cognitivos nativos integrados (Sudoku, Atenção Seletiva Stroop, Memória Visual e Digitação).
 */

window.REBRAIN_GAMES = [
  {
    id: "murdoku",
    name: "Murdoku",
    pillar: "Dedução & Lógica",
    description: "Quebra-cabeça de dedução lógica inspirado em mistérios e grades estilo Sudoku.",
    url: "https://murdoku.com/play/?lang=pt",
    icon: "search_insights",
    embeddable: true,
    xp: 45
  },
  {
    id: "contexto",
    name: "Contexto",
    pillar: "Semântica & Vocabulário",
    description: "Descubra a palavra secreta do dia pela proximidade de significado (disponível nativo aqui sem login!).",
    url: "https://contexto.me/br/",
    icon: "hub",
    embeddable: false,
    hasNative: true,
    nativeTab: "contexto",
    xp: 35
  },
  {
    id: "conexo",
    name: "Conexo",
    pillar: "Associação & Padrões",
    description: "Agrupe 16 palavras em 4 conjuntos conectados por temas ocultos (disponível nativo aqui sem login!).",
    url: "https://conexo.ws/br/",
    icon: "category",
    embeddable: false,
    hasNative: true,
    nativeTab: "conexoes",
    xp: 35
  },
  {
    id: "letroso",
    name: "Letroso / Palavra",
    pillar: "Vocabulário & Estratégia",
    description: "Adivinhe a palavra secreta usando pistas de letras e posição (disponível nativo aqui sem login!).",
    url: "https://letroso.com/br/",
    icon: "spellcheck",
    embeddable: false,
    hasNative: true,
    nativeTab: "palavra",
    xp: 35
  },
  {
    id: "expresso",
    name: "Expresso",
    pillar: "Agilidade Verbal",
    description: "Desembaralhe letras e forme palavras com agilidade verbal (disponível nativo aqui sem login!).",
    url: "https://expresso.ac/br/",
    icon: "speed",
    embeddable: false,
    hasNative: true,
    nativeTab: "expresso",
    xp: 30
  },
  {
    id: "ordeno",
    name: "Ordeno",
    pillar: "Sequência & Lógica",
    description: "Coloque fatos, eventos e grandezas na ordem correta (disponível nativo aqui sem login!).",
    url: "https://ordeno.ws/br/",
    icon: "swap_vert",
    embeddable: false,
    hasNative: true,
    nativeTab: "ordena",
    xp: 30
  },
  {
    id: "sudoku",
    name: "Sudoku",
    pillar: "Lógica Numérica",
    description: "Clássico treino de raciocínio lógico com anotações, teclado 1–9 e níveis (disponível nativo aqui!).",
    url: "https://sudoku.com/br",
    icon: "grid_on",
    embeddable: false,
    hasNative: true,
    nativeTab: "sudoku-nativo",
    xp: 45
  },
  {
    id: "coquetel",
    name: "Palavras Cruzadas",
    pillar: "Conhecimento Geral",
    description: "Palavras cruzadas interativas em português com 3 níveis de dificuldade (sem login!).",
    url: "https://www.coquetel.com.br/jogos/palavras-cruzadas",
    icon: "border_all",
    embeddable: false,
    hasNative: true,
    nativeTab: "cruzadinha",
    xp: 40
  },
  {
    id: "rachacuca",
    name: "Caça-Palavras",
    pillar: "Atenção Visual",
    description: "Varredura visual e foco seletivo com tabuleiros gerados automaticamente aqui dentro (sem login!).",
    url: "https://rachacuca.com.br/palavras/caca-palavras/",
    icon: "manage_search",
    embeddable: false,
    hasNative: true,
    nativeTab: "cacapalavras",
    xp: 30
  },
  {
    id: "razzle",
    name: "Razzle Puzzles",
    pillar: "Raciocínio Misto",
    description: "Quebra-cabeça lógico de Somas Mágicas por linha e coluna (disponível nativo aqui sem login!).",
    url: "https://api.razzlepuzzles.com/?locale=pt",
    icon: "extension",
    embeddable: false,
    hasNative: true,
    nativeTab: "razzle",
    xp: 35
  },
  {
    id: "stroop",
    name: "Atenção Seletiva",
    pillar: "Foco & Controle Inibitório",
    description: "Efeito Stroop em 12 rodadas: clique na cor da tinta ignorando a palavra escrita (100% nativo!).",
    url: "",
    icon: "palette",
    embeddable: false,
    hasNative: true,
    nativeTab: "stroop",
    xp: 30
  },
  {
    id: "memoria",
    name: "Memória Visual",
    pillar: "Memória de Trabalho",
    description: "Observe os padrões iluminados e reproduza corretamente em 5 níveis progressivos (100% nativo!).",
    url: "",
    icon: "grid_view",
    embeddable: false,
    hasNative: true,
    nativeTab: "memoria",
    xp: 35
  }
];

window.REBRAIN_EXTERNAL_REFERENCES = [
  {
    id: "empauta",
    name: "Em Pauta (original)",
    url: "https://empauta.co/",
    icon: "auto_stories"
  },
  {
    id: "unprompted",
    name: "Unprompted (original)",
    url: "https://www.unprompted.cool/",
    icon: "record_voice_over"
  }
];

// Curated valid Sudoku puzzles (0 = blank) with exact solutions for calm built-in play
window.REBRAIN_SUDOKU_PUZZLES = [
  {
    level: "Leve",
    puzzle: [
      5,3,0,0,7,0,0,0,0,
      6,0,0,1,9,5,0,0,0,
      0,9,8,0,0,0,0,6,0,
      8,0,0,0,6,0,0,0,3,
      4,0,0,8,0,3,0,0,1,
      7,0,0,0,2,0,0,0,6,
      0,6,0,0,0,0,2,8,0,
      0,0,0,4,1,9,0,0,5,
      0,0,0,0,8,0,0,7,9
    ],
    solution: [
      5,3,4,6,7,8,9,1,2,
      6,7,2,1,9,5,3,4,8,
      1,9,8,3,4,2,5,6,7,
      8,5,9,7,6,1,4,2,3,
      4,2,6,8,5,3,7,9,1,
      7,1,3,9,2,4,8,5,6,
      9,6,1,5,3,7,2,8,4,
      2,8,7,4,1,9,6,3,5,
      3,4,5,2,8,6,1,7,9
    ]
  },
  {
    level: "Moderado",
    puzzle: [
      0,0,0,2,6,0,7,0,1,
      6,8,0,0,7,0,0,9,0,
      1,9,0,0,0,4,5,0,0,
      8,2,0,1,0,0,0,4,0,
      0,0,4,6,0,2,9,0,0,
      0,5,0,0,0,3,0,2,8,
      0,0,9,3,0,0,0,7,4,
      0,4,0,0,5,0,0,3,6,
      7,0,3,0,1,8,0,0,0
    ],
    solution: [
      4,3,5,2,6,9,7,8,1,
      6,8,2,5,7,1,4,9,3,
      1,9,7,8,3,4,5,6,2,
      8,2,6,1,9,5,3,4,7,
      3,7,4,6,8,2,9,1,5,
      9,5,1,7,4,3,6,2,8,
      5,1,9,3,2,6,8,7,4,
      2,4,8,9,5,7,1,3,6,
      7,6,3,4,1,8,2,5,9
    ]
  }
];

// ==================== CONEXÕES (estilo Conexo — gerador automático de tabuleiros) ====================
window.REBRAIN_CONEXOES_POOL = [
  { theme: "Planetas do Sistema Solar", words: ["MARTE", "VÊNUS", "SATURNO", "MERCÚRIO"] },
  { theme: "Instrumentos de Corda", words: ["VIOLÃO", "HARPA", "VIOLINO", "CAVACO"] },
  { theme: "Frutas Cítricas", words: ["LIMÃO", "LARANJA", "TANGERINA", "TORANJA"] },
  { theme: "Capitais Europeias", words: ["LISBOA", "PARIS", "MADRI", "VIENA"] },
  { theme: "Cores Quentes", words: ["VERMELHO", "LARANJA", "AMARELO", "CORAL"] },
  { theme: "Elementos da Natureza", words: ["FOGO", "ÁGUA", "TERRA", "AR"] },
  { theme: "Estações do Ano", words: ["VERÃO", "INVERNO", "OUTONO", "PRIMAVERA"] },
  { theme: "Sentidos Humanos", words: ["VISÃO", "AUDIÇÃO", "OLFATO", "PALADAR"] },
  { theme: "Biomas Brasileiros", words: ["CERRADO", "CAATINGA", "PANTANAL", "PAMPAS"] },
  { theme: "Esportes com Bola", words: ["TÊNIS", "VÔLEI", "BASQUETE", "GOLFE"] },
  { theme: "Bebidas Quentes", words: ["CAFÉ", "CHÁ", "CAPPUCCINO", "CHOCOLATE"] },
  { theme: "Metais Preciosos", words: ["OURO", "PRATA", "PLATINA", "PALÁDIO"] },
  { theme: "Notas Musicais", words: ["DÓ", "RÉ", "FÁ", "SOL"] },
  { theme: "Arcanos do Tarot", words: ["ESTRELA", "TORRE", "EREMITA", "SOL"] },
  { theme: "Ativos de Skincare", words: ["RETINOL", "NIACINAMIDA", "CERAMIDA", "VITAMINA C"] },
  { theme: "Gêneros Literários", words: ["ROMANCE", "CRÔNICA", "POESIA", "FÁBULA"] },
  { theme: "Sabores Básicos", words: ["DOCE", "SALGADO", "AZEDO", "AMARGO"] },
  { theme: "Fases da Lua", words: ["NOVA", "CRESCENTE", "CHEIA", "MINGUANTE"] },
  { theme: "Temas de Filosofia", words: ["ÉTICA", "LÓGICA", "ESTÉTICA", "RAZÃO"] },
  { theme: "Peças de Xadrez", words: ["PEÃO", "BISPO", "CAVALO", "RAINHA"] },
  { theme: "Idiomas Latinos", words: ["FRANCÊS", "ESPANHOL", "ITALIANO", "ROMENO"] },
  { theme: "Partes de uma Flor", words: ["PÉTALA", "CAULE", "PÓLEN", "RAIZ"] },
  { theme: "Temperos Aromáticos", words: ["ALECRIM", "ORÉGANO", "TOMILHO", "MANJERICÃO"] },
  { theme: "Fenômenos Climáticos", words: ["CHUVA", "NEBLINA", "GEADA", "TROVÃO"] },
  { theme: "Movimentos Artísticos", words: ["BARROCO", "CUBISMO", "GÓTICO", "REALISMO"] },
  { theme: "Objetos de Estudo", words: ["CADERNO", "CANETA", "MARCADOR", "RÉGUA"] }
];

window.generateConexoesBoard = function (difficulty = "medium") {
  const groupCount = difficulty === "easy" ? 3 : 4;
  const pool = [...window.REBRAIN_CONEXOES_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = [];
  const usedWords = new Set();
  for (const cat of pool) {
    if (chosen.length === groupCount) break;
    if (cat.words.some((w) => usedWords.has(w))) continue;
    cat.words.forEach((w) => usedWords.add(w));
    chosen.push(cat);
  }
  const cards = [];
  chosen.forEach((cat, idx) => {
    cat.words.forEach((w) => cards.push({ word: w, groupIdx: idx }));
  });
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return { groups: chosen, cards, difficulty, maxMistakes: difficulty === "hard" ? 4 : null };
};

// ==================== PALAVRA SECRETA (Fácil 4, Médio 5, Difícil 6 letras) ====================
window.REBRAIN_PALAVRA_BY_DIFF = {
  easy: [
    "FOCO", "ALMA", "VIDA", "LUAR", "AMOR", "PAZO".replace("PAZO", "PATO"), "FLOR", "CASA",
    "LAGO", "MARÉ", "SOIS", "SOLO", "VENT", "NOTA", "SOMO", "ARTE",
    "VOAR", "CAIR", "LIDO", "REAL", "VELA", "SEDA", "OURO", "PELE",
    "CAFÉ", "DOCE", "FRIO", "LEVE", "PURO", "SINO", "RAIO", "GOTA"
  ].filter((w) => w.length === 4 && !["VENT", "SOMO", "SOIS"].includes(w)),
  medium: [
    "MENTE", "CALMA", "RITMO", "LIVRO", "SONHO", "IDEIA", "FOCAR", "SABER",
    "PLENO", "NOBRE", "FORÇA", "SORTE", "CLARO", "PAUSA", "CANTO", "TAROT",
    "PLANO", "TEMPO", "VIVER", "FLUIR", "VERBO", "VOZES", "NOITE", "MANHÃ",
    "BRISA", "FLORA", "LUZES", "TERRA", "VENTO", "MARES", "CHUVA", "ASTRO",
    "PODER", "CRIAR", "FALAR", "ORDEM", "LOGOS", "ÉTICA", "SÁBIO", "FÉRIA",
    "POEMA", "VERSO", "PROSA", "LETRA", "TEXTO", "FRASE", "NOTAS", "LINHA",
    "CHAVE", "PORTA", "PONTE", "NORTE", "SULCO", "CAMPO", "MONTE", "PRAIA",
    "SERRA", "GRAÇA", "VIGOR", "SAÚDE", "CORPO", "ALMAS", "PULSO", "CORES",
    "VERDE", "PRETO", "CINZA", "LILÁS", "ROSAS", "FRUTO", "FOLHA", "DOCES",
    "TRIGO", "MELÃO", "LIMÃO", "CACAU", "AMORA", "MANGA", "AMIGO", "MUNDO"
  ].filter((w) => w.length === 5),
  hard: [
    "ESTUDO", "ESCRITA".slice(0, 6), "PENSAR", "SENTIR", "SÉCULO", "MÚSICA", "HÁBITO", "AGENDA",
    "DIÁRIO", "CLAREZ", "SERENO", "ESCURO", "BRILHO", "QUENTE", "JARDIM", "CAMPO",
    "CIDADE", "CAMINH", "SONHAR", "FLORES", "NUVENS", "PLANET", "ÓRBITA", "COMETA",
    "ESPELH", "VIOLÃO", "CANETA", "FOLHAS", "VERÃO", "OUTONO", "TECLAD", "IDIOMA",
    "LÍNGUA", "POESIA", "FÁBULA", "LÓGICA", "ESCOLH", "FORÇAS", "TREINO", "CORRER",
    "DANÇAR", "PINTAR", "CANTAR", "LEITOR", "AUTORA", "SÁBIOS", "PALMAS", "FRUTAS"
  ].filter((w) => w.length === 6 && !["ESCRIT", "CLAREZ", "CAMINH", "PLANET", "ESPELH", "TECLAD", "ESCOLH"].includes(w))
};
window.REBRAIN_PALAVRA_WORDS = window.REBRAIN_PALAVRA_BY_DIFF.medium;

// ==================== CAÇA-PALAVRAS AUTOMÁTICO (Fácil 8x8, Médio 10x10, Difícil 12x12) ====================
window.REBRAIN_WORDSEARCH_THEMES = [
  { name: "Cognição & Foco", words: ["MENTE", "FOCO", "CALMA", "IDEIA", "RITMO", "LOGICA", "SABER", "CLARO"] },
  { name: "Natureza & Paz", words: ["FLORA", "BRISA", "CHUVA", "MONTE", "FOLHA", "SOLAR", "VENTO", "TERRA"] },
  { name: "Idiomas & Estudo", words: ["LIVRO", "VERBO", "FRASE", "NOTAS", "VOZES", "ESTUDO", "TEXTO", "LETRA"] },
  { name: "Arte & Hobbies", words: ["CANTO", "TAROT", "CORES", "POEMA", "PIANO", "TRACO", "HARPA", "ARTE"] },
  { name: "Rotina & Autocuidado", words: ["SAUDE", "SONO", "PELE", "AGUA", "CORPO", "TREINO", "PAUSA", "VIGOR"] },
  { name: "Astronomia", words: ["MARTE", "VENUS", "ASTRO", "COMETA", "ORBITA", "LUAR", "TERRA", "SOLAR"] },
  { name: "Sabores & Café", words: ["CAFE", "CACAU", "LIMAO", "MANGA", "MELAO", "AMORA", "DOCE", "TRIGO"] },
  { name: "Palavras de Sabedoria", words: ["SABER", "ETICA", "ORDEM", "TEMPO", "PAUSA", "CLARO", "RAZAO", "PLENO"] }
];

window.generateWordSearch = function (themeIndex, difficulty = "medium") {
  const themes = window.REBRAIN_WORDSEARCH_THEMES;
  const idx = typeof themeIndex === "number" ? themeIndex % themes.length : Math.floor(Math.random() * themes.length);
  const theme = themes[idx];
  const size = difficulty === "easy" ? 8 : difficulty === "hard" ? 12 : 10;
  const wordLimit = difficulty === "easy" ? 5 : difficulty === "hard" ? 8 : 6;
  const grid = Array.from({ length: size }, () => Array(size).fill(""));
  const dirs =
    difficulty === "easy"
      ? [[0, 1], [1, 0]]
      : difficulty === "hard"
      ? [[0, 1], [1, 0], [1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1], [-1, 1]]
      : [[0, 1], [1, 0], [1, 1], [0, -1], [-1, 0]];
  const placed = [];

  const cleanWord = (w) =>
    w.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z]/g, "");

  for (const raw of theme.words.slice(0, wordLimit)) {
    const word = cleanWord(raw);
    let ok = false;
    for (let attempt = 0; attempt < 200 && !ok; attempt++) {
      const [dr, dc] = dirs[Math.floor(Math.random() * dirs.length)];
      const r0 = Math.floor(Math.random() * size);
      const c0 = Math.floor(Math.random() * size);
      const rEnd = r0 + dr * (word.length - 1);
      const cEnd = c0 + dc * (word.length - 1);
      if (rEnd < 0 || rEnd >= size || cEnd < 0 || cEnd >= size) continue;
      let fits = true;
      for (let k = 0; k < word.length; k++) {
        const ch = grid[r0 + dr * k][c0 + dc * k];
        if (ch && ch !== word[k]) {
          fits = false;
          break;
        }
      }
      if (!fits) continue;
      const cells = [];
      for (let k = 0; k < word.length; k++) {
        const r = r0 + dr * k;
        const c = c0 + dc * k;
        grid[r][c] = word[k];
        cells.push(`${r},${c}`);
      }
      placed.push({ word, display: raw, cells });
      ok = true;
    }
  }

  const alphabet = "ABCDEEFGHIIJLMNOOOPQRSTUUVXZ";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!grid[r][c]) {
        grid[r][c] = alphabet[Math.floor(Math.random() * alphabet.length)];
      }
    }
  }
  return { themeIndex: idx, themeName: theme.name, difficulty, size, grid, placed };
};

// ==================== SUDOKU PROCEDURAL GENERATOR (Fácil / Médio / Difícil) ====================
window.generateSudokuPuzzle = function (difficulty = "easy") {
  // Base valid complete 9x9 Sudoku solution
  const base = [
    5,3,4,6,7,8,9,1,2,
    6,7,2,1,9,5,3,4,8,
    1,9,8,3,4,2,5,6,7,
    8,5,9,7,6,1,4,2,3,
    4,2,6,8,5,3,7,9,1,
    7,1,3,9,2,4,8,5,6,
    9,6,1,5,3,7,2,8,4,
    2,8,7,4,1,9,6,3,5,
    3,4,5,2,8,6,1,7,9
  ];
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  // 1) Random digit relabeling
  const digitMap = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  // 2) Random row order within bands + band order
  const rowBands = shuffle([0, 1, 2]);
  const rowOrder = [];
  rowBands.forEach((b) => shuffle([0, 1, 2]).forEach((r) => rowOrder.push(b * 3 + r)));
  // 3) Random col order within stacks + stack order
  const colStacks = shuffle([0, 1, 2]);
  const colOrder = [];
  colStacks.forEach((s) => shuffle([0, 1, 2]).forEach((c) => colOrder.push(s * 3 + c)));
  const transpose = Math.random() < 0.5;

  const solution = Array(81).fill(0);
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const sr = rowOrder[r];
      const sc = colOrder[c];
      const val = digitMap[base[sr * 9 + sc] - 1];
      const idx = transpose ? c * 9 + r : r * 9 + c;
      solution[idx] = val;
    }
  }

  const clues = difficulty === "hard" ? 26 : difficulty === "medium" ? 33 : 42;
  const puzzle = [...solution];
  const removeOrder = shuffle(Array.from({ length: 81 }, (_, i) => i));
  const toRemove = 81 - clues;
  for (let i = 0; i < toRemove; i++) {
    puzzle[removeOrder[i]] = 0;
  }
  return { difficulty, puzzle, solution };
};

// ==================== ORDENA (estilo Ordeno — Fácil 4, Médio 5, Difícil 6 itens) ====================
window.REBRAIN_ORDENA_CHALLENGES = [
  {
    title: "Planetas do mais próximo ao mais distante do Sol",
    unit: "",
    items: [
      { label: "Mercúrio", value: 1, hint: "1º planeta" },
      { label: "Vênus", value: 2, hint: "2º planeta" },
      { label: "Terra", value: 3, hint: "3º planeta" },
      { label: "Marte", value: 4, hint: "4º planeta" },
      { label: "Júpiter", value: 5, hint: "5º planeta" },
      { label: "Saturno", value: 6, hint: "6º planeta" }
    ]
  },
  {
    title: "Invenções da mais antiga para a mais recente",
    items: [
      { label: "Imprensa de Gutenberg", value: 1440, hint: "1440" },
      { label: "Máquina a vapor", value: 1712, hint: "1712" },
      { label: "Telefone", value: 1876, hint: "1876" },
      { label: "Avião (14-Bis)", value: 1906, hint: "1906" },
      { label: "Chegada à Lua", value: 1969, hint: "1969" },
      { label: "World Wide Web", value: 1989, hint: "1989" }
    ]
  },
  {
    title: "Países do menor para o maior em território",
    items: [
      { label: "Portugal", value: 92, hint: "92 mil km²" },
      { label: "Japão", value: 378, hint: "378 mil km²" },
      { label: "França", value: 551, hint: "551 mil km²" },
      { label: "Argentina", value: 2780, hint: "2,78 mi km²" },
      { label: "Brasil", value: 8516, hint: "8,51 mi km²" },
      { label: "Rússia", value: 17100, hint: "17,1 mi km²" }
    ]
  },
  {
    title: "Livros da Bíblia na ordem em que aparecem",
    items: [
      { label: "Gênesis", value: 1, hint: "1º livro" },
      { label: "Êxodo", value: 2, hint: "2º livro" },
      { label: "Salmos", value: 19, hint: "19º livro" },
      { label: "Provérbios", value: 20, hint: "20º livro" },
      { label: "Mateus", value: 40, hint: "40º livro" },
      { label: "Apocalipse", value: 66, hint: "66º livro" }
    ]
  },
  {
    title: "Ordem ideal de uma rotina de Skincare (do 1º ao último passo)",
    items: [
      { label: "Demaquilante / Cleansing Oil", value: 1, hint: "Passo 1" },
      { label: "Sabonete facial", value: 2, hint: "Passo 2" },
      { label: "Tônico / Essência", value: 3, hint: "Passo 3" },
      { label: "Sérum de tratamento", value: 4, hint: "Passo 4" },
      { label: "Hidratante", value: 5, hint: "Passo 5" },
      { label: "Protetor solar", value: 6, hint: "Passo 6" }
    ]
  },
  {
    title: "Escala musical das notas (do grave ao agudo)",
    items: [
      { label: "Dó (C)", value: 1, hint: "1ª nota" },
      { label: "Ré (D)", value: 2, hint: "2ª nota" },
      { label: "Mi (E)", value: 3, hint: "3ª nota" },
      { label: "Fá (F)", value: 4, hint: "4ª nota" },
      { label: "Sol (G)", value: 5, hint: "5ª nota" },
      { label: "Lá (A)", value: 6, hint: "6ª nota" }
    ]
  },
  {
    title: "Unidades de tempo da menor para a maior",
    items: [
      { label: "Milissegundo", value: 1, hint: "0,001s" },
      { label: "Segundo", value: 2, hint: "1s" },
      { label: "Minuto", value: 3, hint: "60s" },
      { label: "Hora", value: 4, hint: "60 min" },
      { label: "Semana", value: 5, hint: "7 dias" },
      { label: "Século", value: 6, hint: "100 anos" }
    ]
  }
];

// ==================== EXPRESSO VERBAL (estilo Expresso — anagrama rápido) ====================
window.REBRAIN_EXPRESSO_BY_DIFF = {
  easy: [
    { word: "CALMA", hint: "Tranquilidade, paz interior" },
    { word: "LIVRO", hint: "Objeto cheio de páginas e histórias" },
    { word: "RITMO", hint: "Cadência na música ou na rotina" },
    { word: "CANTO", hint: "Arte de usar a voz musicalmente" },
    { word: "FLORA", hint: "Conjunto de plantas de uma região" },
    { word: "IDEIA", hint: "Pensamento criativo ou solução" },
    { word: "SONHO", hint: "O que imaginamos dormindo ou desejamos realizar" },
    { word: "CHUVA", hint: "Água que cai das nuvens" },
    { word: "BRISA", hint: "Vento suave e agradável" },
    { word: "FAROL", hint: "Torre com luz que guia navios" },
    { word: "NOTAS", hint: "Sinais musicais ou anotações rápidas" },
    { word: "PRATA", hint: "Metal precioso de brilho claro" },
    { word: "TERRA", hint: "Planeta onde vivemos ou solo fértil" },
    { word: "VENTO", hint: "Ar em movimento na atmosfera" },
    { word: "PONTE", hint: "Construção que liga duas margens" },
    { word: "NUANCE", hint: "Diferença sutil de cor, som ou sentido" },
    { word: "PLENA", hint: "Completa, inteira, satisfeita" },
    { word: "CAMPO", hint: "Área aberta com natureza ou esportes" },
    { word: "VERSO", hint: "Cada linha de um poema" },
    { word: "NOITE", hint: "Período entre o pôr do sol e o amanhecer" },
    { word: "CLARO", hint: "Luminoso ou fácil de entender" },
    { word: "MUNDO", hint: "Conjunto da Terra e da humanidade" },
    { word: "PEIXE", hint: "Animal aquático com nadadeiras" },
    { word: "CORAL", hint: "Grupo de cantores ou formação marinha" },
    { word: "FOLHA", hint: "Parte verde das plantas ou página de papel" },
    { word: "LINHA", hint: "Traço contínuo ou fio usado na costura" },
    { word: "PEDRA", hint: "Fragmento sólido de rocha" },
    { word: "VALOR", hint: "Importância ou preço de algo" },
    { word: "LIMAO", display: "LIMÃO", hint: "Fruta cítrica verde e azeda" },
    { word: "NUVEM", hint: "Conjunto de gotículas suspensas no céu" }
  ],
  medium: [
    { word: "HABITO", display: "HÁBITO", hint: "Ação repetida que constrói constância" },
    { word: "DIARIO", display: "DIÁRIO", hint: "Caderno de reflexões pessoais" },
    { word: "ESTUDO", display: "ESTUDO", hint: "Dedicação para aprender algo novo" },
    { word: "SERENO", display: "SERENO", hint: "Calmo, tranquilo, sem agitação" },
    { word: "MUSICA", display: "MÚSICA", hint: "Arte dos sons e melodias" },
    { word: "IDIOMA", display: "IDIOMA", hint: "Língua falada por um povo" },
    { word: "JARDIM", display: "JARDIM", hint: "Espaço cultivado com flores e plantas" },
    { word: "ORBITA", display: "ÓRBITA", hint: "Trajetória de um planeta ao redor do Sol" },
    { word: "AURORA", display: "AURORA", hint: "Claridade no céu antes do nascer do sol" },
    { word: "ROTEIRO", display: "ROTEIRO", hint: "Sequência planejada de viagem ou filme" },
    { word: "ENIGMA", display: "ENIGMA", hint: "Mistério que exige raciocínio para decifrar" },
    { word: "POESIA", display: "POESIA", hint: "Expressão literária em versos e ritmo" },
    { word: "ESBOCO", display: "ESBOÇO", hint: "Primeiro desenho ou rascunho de uma ideia" },
    { word: "ESPELHO", display: "ESPELHO", hint: "Superfície que reflete imagens" },
    { word: "TRILHA", display: "TRILHA", hint: "Caminho estreito em meio à natureza" },
    { word: "BALSAMO", display: "BÁLSAMO", hint: "Algo que traz alívio, conforto ou cura" },
    { word: "FLAUTA", display: "FLAUTA", hint: "Instrumento musical de sopro" },
    { word: "CRISTAL", display: "CRISTAL", hint: "Mineral transparente com faces geométricas" },
    { word: "LEGADO", display: "LEGADO", hint: "Herança cultural ou exemplo deixado" },
    { word: "ORIGEM", display: "ORIGEM", hint: "Ponto inicial ou começo de algo" },
    { word: "BRILHO", display: "BRILHO", hint: "Luz refletida com intensidade" },
    { word: "VIAGEM", display: "VIAGEM", hint: "Deslocamento para conhecer novos lugares" },
    { word: "TEMPLO", display: "TEMPLO", hint: "Lugar dedicado à espiritualidade ou estudo" },
    { word: "ESCUTA", display: "ESCUTA", hint: "Ato de ouvir com atenção verdadeira" },
    { word: "SINTESE", display: "SÍNTESE", hint: "Resumo essencial que reúne ideias principais" },
    { word: "REFLEXO", display: "REFLEXO", hint: "Resposta rápida ou imagem refletida" },
    { word: "ATALHO", display: "ATALHO", hint: "Caminho mais curto até um destino" },
    { word: "COMETA", display: "COMETA", hint: "Corpo celeste com cauda luminosa" },
    { word: "FAGULHA", display: "FAGULHA", hint: "Pequena faísca que pode iniciar um fogo" },
    { word: "SILENCIO", display: "SILÊNCIO", hint: "Ausência de ruído, ideal para concentração" }
  ],
  hard: [
    { word: "CADERNO", display: "CADERNO", hint: "Onde guardamos anotações e resumos" },
    { word: "LEITURA", display: "LEITURA", hint: "Prática de interpretar textos e livros" },
    { word: "MEMORIA", display: "MEMÓRIA", hint: "Capacidade do cérebro de guardar lembranças" },
    { word: "FOCANDO", display: "FOCANDO", hint: "Mantendo atenção total no presente" },
    { word: "PALAVRA", display: "PALAVRA", hint: "Unidade básica da linguagem" },
    { word: "ENERGIA", display: "ENERGIA", hint: "Disposição física e mental" },
    { word: "ORATORIA", display: "ORATÓRIA", hint: "Arte de falar bem em público" },
    { word: "EXERCICIO", display: "EXERCÍCIO", hint: "Movimento corporal para saúde" },
    { word: "HORIZONTE", display: "HORIZONTE", hint: "Linha onde o céu parece tocar a terra ou o mar" },
    { word: "LABIRINTO", display: "LABIRINTO", hint: "Conjunto complexo de caminhos difíceis de sair" },
    { word: "SABEDORIA", display: "SABEDORIA", hint: "Conhecimento profundo unido ao bom senso" },
    { word: "HARMONIA", display: "HARMONIA", hint: "Combinação equilibrada de sons ou elementos" },
    { word: "DISCIPLINA", display: "DISCIPLINA", hint: "Constância para cumprir combinados consigo" },
    { word: "CRIATIVO", display: "CRIATIVO", hint: "Capaz de imaginar soluções originais" },
    { word: "CLAREZA", display: "CLAREZA", hint: "Qualidade do que é nítido e bem estruturado" },
    { word: "EQUILIBRIO", display: "EQUILÍBRIO", hint: "Estabilidade entre corpo, mente e rotina" },
    { word: "CONSTANCIA", display: "CONSTÂNCIA", hint: "Firmeza em manter uma prática ao longo do tempo" },
    { word: "INSPIRAR", display: "INSPIRAR", hint: "Puxar o ar ou despertar ideias em alguém" },
    { word: "DESCOBERTA", display: "DESCOBERTA", hint: "Ato de encontrar algo novo ou revelador" },
    { word: "MELODIAS", display: "MELODIAS", hint: "Sequências musicais que ficam na cabeça" },
    { word: "ALQUIMIA", display: "ALQUIMIA", hint: "Antiga arte de transformar elementos" },
    { word: "ESTRELAS", display: "ESTRELAS", hint: "Astros luminosos que pontilham o céu noturno" },
    { word: "UNIVERSO", display: "UNIVERSO", hint: "Totalidade do espaço, tempo e galáxias" },
    { word: "DEVOCIONAL", display: "DEVOCIONAL", hint: "Momento diário de leitura espiritual e oração" },
    { word: "CONEXAO", display: "CONEXÃO", hint: "Vínculo ou relação entre ideias e pessoas" },
    { word: "VOCABULO", display: "VOCÁBULO", hint: "Termo ou palavra de um idioma" },
    { word: "PRATICAR", display: "PRATICAR", hint: "Executar repetidamente para aperfeiçoar" },
    { word: "ESTRATEGIA", display: "ESTRATÉGIA", hint: "Plano inteligente para alcançar um objetivo" },
    { word: "SERENIDADE", display: "SERENIDADE", hint: "Estado de calma profunda mesmo sob pressão" },
    { word: "EVOLUCAO", display: "EVOLUÇÃO", hint: "Processo contínuo de crescimento e melhoria" }
  ]
};

// ==================== CRUZADINHA NATIVA (Fácil / Médio / Difícil — 18 grades verificadas) ====================
window.REBRAIN_CROSSWORDS_BY_DIFF = {
  easy: [
    {
      title: "Mente & Calma",
      rows: 5,
      cols: 6,
      words: [
        { num: 1, dir: "H", r: 0, c: 1, answer: "CALMA", clue: "Tranquilidade, ausência de pressa" },
        { num: 2, dir: "V", r: 0, c: 2, answer: "ARTE", clue: "Expressão criativa como canto ou pintura" },
        { num: 3, dir: "H", r: 2, c: 0, answer: "RITMO", clue: "Cadência constante na rotina" },
        { num: 4, dir: "V", r: 2, c: 4, answer: "ORO", clue: "Forma do verbo orar na 1ª pessoa" }
      ]
    },
    {
      title: "Estudo & Luz",
      rows: 5,
      cols: 6,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "LIVRO", clue: "Companheiro de leitura diária" },
        { num: 2, dir: "V", r: 0, c: 0, answer: "LUAR", clue: "Brilho suave da lua à noite" },
        { num: 3, dir: "H", r: 3, c: 0, answer: "RAIO", clue: "Feixe de luz ou descarga elétrica" },
        { num: 4, dir: "V", r: 0, c: 3, answer: "RIO", clue: "Curso natural de água doce" }
      ]
    },
    {
      title: "Manhã Serena",
      rows: 5,
      cols: 6,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "SOLAR", clue: "Relativo ao Sol ou protetor da pele" },
        { num: 2, dir: "V", r: 0, c: 0, answer: "SONHO", clue: "Desejo grande ou visão dormindo" },
        { num: 3, dir: "H", r: 2, c: 0, answer: "NOTAS", clue: "Pequenos registros no caderno" },
        { num: 4, dir: "V", r: 0, c: 4, answer: "ROSA", clue: "Flor aromática e cor clássica" }
      ]
    },
    {
      title: "Brisa & Mar",
      rows: 5,
      cols: 6,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "BRISA", clue: "Vento leve e fresco" },
        { num: 2, dir: "V", r: 0, c: 1, answer: "RIO", clue: "Água doce que corre para o mar" },
        { num: 3, dir: "H", r: 2, c: 1, answer: "ONDA", clue: "Movimento da água no oceano" },
        { num: 4, dir: "V", r: 0, c: 4, answer: "ARARA", clue: "Ave colorida da fauna brasileira" }
      ]
    },
    {
      title: "Som & Poesia",
      rows: 5,
      cols: 6,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "CANTO", clue: "Arte de expressar melodia com a voz" },
        { num: 2, dir: "V", r: 0, c: 0, answer: "CORAL", clue: "Grupo de vozes cantando juntas" },
        { num: 3, dir: "H", r: 2, c: 0, answer: "RIMA", clue: "Combinação sonora no fim dos versos" },
        { num: 4, dir: "V", r: 0, c: 3, answer: "TRAMA", clue: "Enredo de um livro ou filme" }
      ]
    },
    {
      title: "Jardim Vivo",
      rows: 5,
      cols: 6,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "TERRA", clue: "Solo fértil ou nosso planeta" },
        { num: 2, dir: "V", r: 0, c: 2, answer: "RAIZ", clue: "Base que sustenta a planta" },
        { num: 3, dir: "H", r: 2, c: 1, answer: "VIDA", clue: "Existência e energia vital" },
        { num: 4, dir: "V", r: 0, c: 4, answer: "AMADA", clue: "Querida, muito estimada" }
      ]
    }
  ],
  medium: [
    {
      title: "Rotina Cognitiva",
      rows: 6,
      cols: 7,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "MENTE", clue: "Centro do pensamento e cognição" },
        { num: 2, dir: "V", r: 0, c: 4, answer: "ESTUDO", clue: "Prática dedicada ao aprendizado" },
        { num: 3, dir: "H", r: 2, c: 2, answer: "NOTAS", clue: "Registros escritos no caderno" },
        { num: 4, dir: "H", r: 4, c: 2, answer: "VIDA", clue: "Existência e vitalidade" },
        { num: 5, dir: "H", r: 5, c: 1, answer: "FOCO", clue: "Atenção plena em uma tarefa" }
      ]
    },
    {
      title: "Natureza & Criatividade",
      rows: 6,
      cols: 7,
      words: [
        { num: 1, dir: "H", r: 0, c: 1, answer: "FLORA", clue: "Conjunto das plantas e flores" },
        { num: 2, dir: "V", r: 0, c: 1, answer: "FALAR", clue: "Treinar expressão oral" },
        { num: 3, dir: "H", r: 2, c: 1, answer: "LUZ", clue: "Clareza que ilumina" },
        { num: 4, dir: "V", r: 0, c: 5, answer: "AGUA", clue: "Essencial para hidratação" },
        { num: 5, dir: "H", r: 3, c: 1, answer: "AMORA", clue: "Fruta roxa doce e antioxidante" },
        { num: 6, dir: "H", r: 4, c: 1, answer: "RITMO", clue: "Cadência musical ou constância" }
      ]
    },
    {
      title: "Estante & Sabedoria",
      rows: 6,
      cols: 7,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "LIVROS", clue: "Obras guardadas na biblioteca" },
        { num: 2, dir: "V", r: 0, c: 0, answer: "LEITOR", clue: "Quem aprecia boas histórias" },
        { num: 3, dir: "H", r: 2, c: 0, answer: "IDEIA", clue: "Pensamento criativo ou insight" },
        { num: 4, dir: "V", r: 0, c: 4, answer: "ORAR", clue: "Conversar com Deus em silêncio" },
        { num: 5, dir: "H", r: 5, c: 0, answer: "ROTA", clue: "Caminho planejado até a meta" }
      ]
    },
    {
      title: "Céu & Horizonte",
      rows: 6,
      cols: 7,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "AURORA", clue: "Primeira luz do amanhecer" },
        { num: 2, dir: "V", r: 0, c: 0, answer: "ASTRO", clue: "Corpo celeste brilhante no céu" },
        { num: 3, dir: "H", r: 2, c: 0, answer: "TEMPO", clue: "Recurso precioso medido em horas" },
        { num: 4, dir: "V", r: 0, c: 2, answer: "RIMA", clue: "Harmonia sonora no final dos versos" },
        { num: 5, dir: "H", r: 4, c: 0, answer: "ORBE", clue: "Esfera ou globo celeste" }
      ]
    },
    {
      title: "Diário & Equilíbrio",
      rows: 6,
      cols: 7,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "DIARIO", clue: "Caderno de memórias e gratidão" },
        { num: 2, dir: "V", r: 0, c: 0, answer: "DORMIR", clue: "Descanso essencial da mente" },
        { num: 3, dir: "H", r: 2, c: 0, answer: "RITMO", clue: "Compassos constantes da semana" },
        { num: 4, dir: "V", r: 0, c: 3, answer: "REMAR", clue: "Impulsionar um barco na água" },
        { num: 5, dir: "H", r: 5, c: 0, answer: "RUMO", clue: "Direção escolhida para seguir" }
      ]
    },
    {
      title: "Voz & Harmonia",
      rows: 7,
      cols: 7,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "MUSICA", clue: "Arte que combina ritmo e melodia" },
        { num: 2, dir: "V", r: 0, c: 0, answer: "MELODIA", clue: "Sequência cantável de notas" },
        { num: 3, dir: "H", r: 2, c: 0, answer: "LETRA", clue: "Texto cantado em uma canção" },
        { num: 4, dir: "V", r: 0, c: 4, answer: "CLARA", clue: "Nítida, luminosa ou fácil de ouvir" },
        { num: 5, dir: "H", r: 4, c: 0, answer: "DANCA", clue: "Movimento corporal seguindo o compasso" }
      ]
    }
  ],
  hard: [
    {
      title: "Desafio Re-Brain",
      rows: 6,
      cols: 8,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "CADERNO", clue: "Espaço para notas e transcrições" },
        { num: 2, dir: "V", r: 0, c: 0, answer: "CANTO", clue: "Prática vocal e melodia" },
        { num: 3, dir: "V", r: 0, c: 3, answer: "ETICA", clue: "Ramo da filosofia sobre valores" },
        { num: 4, dir: "V", r: 0, c: 6, answer: "ORDEM", clue: "Organização sequencial" },
        { num: 5, dir: "H", r: 2, c: 3, answer: "IDADE", clue: "Tempo de vida em anos" },
        { num: 6, dir: "H", r: 4, c: 0, answer: "OBRAS", clue: "Livros ou criações artísticas" }
      ]
    },
    {
      title: "Mente & Alquimia",
      rows: 6,
      cols: 8,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "MEMORIA", clue: "Arquivo vivo das nossas lembranças" },
        { num: 2, dir: "V", r: 0, c: 0, answer: "MAGIA", clue: "Encanto presente em histórias" },
        { num: 3, dir: "V", r: 0, c: 3, answer: "ORDEM", clue: "Organização clara das ideias" },
        { num: 4, dir: "H", r: 2, c: 0, answer: "GRADE", clue: "Tabuleiro de linhas e colunas" },
        { num: 5, dir: "H", r: 4, c: 0, answer: "AROMA", clue: "Cheiro suave de café ou flor" },
        { num: 6, dir: "V", r: 0, c: 6, answer: "ARTE", clue: "Criação estética e sensível" }
      ]
    },
    {
      title: "Idiomas & Fluência",
      rows: 6,
      cols: 8,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "PALAVRA", clue: "Unidade essencial de toda língua" },
        { num: 2, dir: "V", r: 0, c: 0, answer: "PROSA", clue: "Escrita corrida, oposto de verso" },
        { num: 3, dir: "V", r: 0, c: 3, answer: "ATIVO", clue: "Praticante participativo ou ingrediente" },
        { num: 4, dir: "H", r: 2, c: 0, answer: "OUVIR", clue: "Treinar a escuta ativa" },
        { num: 5, dir: "V", r: 0, c: 6, answer: "AULAS", clue: "Encontros para aprender algo novo" },
        { num: 6, dir: "H", r: 4, c: 0, answer: "ANJO", clue: "Ser celestial mensageiro" }
      ]
    },
    {
      title: "Foco & Estratégia",
      rows: 6,
      cols: 8,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "CLAREZA", clue: "Nitidez nas ideias e escolhas" },
        { num: 2, dir: "V", r: 0, c: 0, answer: "CALMA", clue: "Serenidade diante de desafios" },
        { num: 3, dir: "V", r: 0, c: 3, answer: "RITMO", clue: "Pulso regular de hábitos ou música" },
        { num: 4, dir: "H", r: 2, c: 0, answer: "LISTA", clue: "Sequência organizada de tarefas" },
        { num: 5, dir: "V", r: 0, c: 6, answer: "AGIR", clue: "Transformar plano em prática" },
        { num: 6, dir: "H", r: 4, c: 0, answer: "ALVOS", clue: "Metas claras que queremos atingir" }
      ]
    },
    {
      title: "Leitura & Mistério",
      rows: 6,
      cols: 8,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "LEITURA", clue: "Viagem mental através das páginas" },
        { num: 2, dir: "V", r: 0, c: 0, answer: "LENDA", clue: "Narrativa antiga cheia de fantasia" },
        { num: 3, dir: "V", r: 0, c: 3, answer: "TRAMA", clue: "Enredo que prende a atenção" },
        { num: 4, dir: "H", r: 2, c: 0, answer: "NOTAS", clue: "Anotações feitas durante a leitura" },
        { num: 5, dir: "V", r: 0, c: 6, answer: "AUTOR", clue: "Quem escreve a obra" },
        { num: 6, dir: "H", r: 4, c: 0, answer: "ATUAL", clue: "Do tempo presente" }
      ]
    },
    {
      title: "Saúde & Constância",
      rows: 6,
      cols: 8,
      words: [
        { num: 1, dir: "H", r: 0, c: 0, answer: "ENERGIA", clue: "Disposição física e mental" },
        { num: 2, dir: "V", r: 0, c: 0, answer: "ETAPA", clue: "Cada passo de uma jornada" },
        { num: 3, dir: "V", r: 0, c: 3, answer: "RITMO", clue: "Cadência diária de treinos" },
        { num: 4, dir: "H", r: 2, c: 0, answer: "AFETO", clue: "Carinho e cuidado genuíno" },
        { num: 5, dir: "V", r: 0, c: 6, answer: "ATIVO", clue: "Em movimento ou princípio de skincare" },
        { num: 6, dir: "H", r: 4, c: 0, answer: "ARCO", clue: "Curva luminosa no céu após a chuva" }
      ]
    }
  ]
};

// ==================== CONTEXTO SEMÂNTICO NATIVO (PT-BR — proximidade por significado) ====================
window.REBRAIN_CONTEXTO_PUZZLES = [
  {
    secret: "CAFÉ",
    hintCategory: "Bebida & Rotina",
    close: ["EXPRESSO", "CAFEINA", "XICARA", "GRAO", "CAPPUCCINO", "CANECA", "AROMA", "TORRADO", "COADOR", "LATTE", "PADARIA", "MANHA", "ACUCAR", "LEITE", "CHA", "BEBIDA", "QUENTE", "BULE", "BARISTA", "ENERGIA"],
    medium: ["COZINHA", "MESA", "PAO", "BOLO", "ACORDAR", "TRABALHO", "PAUSA", "AGUA", "COPO", "CHEIRO", "AMARGOR", "AMARGO", "DOCE", "CHOCOLATE", "MOEDOR", "PO", "GARRAFA", "CAFETERIA", "ALMOCO", "LANCHE"],
    far: ["CASA", "DIA", "ROTINA", "TEMPO", "CALOR", "PLANTA", "FAZENDA", "BRASIL", "ESTUDO", "LIVRO", "GENTE", "AMIGO", "CONVERSA", "TARDE", "NOITE"]
  },
  {
    secret: "OCEANO",
    hintCategory: "Natureza & Água",
    close: ["MAR", "ONDA", "PRAIA", "AGUA", "SALGADO", "PEIXE", "BALEIA", "AREIA", "CORAL", "PROFUNDO", "ATLANTICO", "PACIFICO", "COSTA", "LITORAL", "MARES", "NAVIO", "BARCO", "MERGULHO", "GOLFINHO", "AZUL"],
    medium: ["RIO", "LAGO", "ILHA", "VENTO", "BRISA", "SOL", "VERAO", "CONCHA", "TUBARAO", "ALGA", "FAROL", "PORTO", "PESCA", "NADAR", "CHUVA", "PLANETA", "TERRA", "HORIZONTE", "ESPUMO", "TARTARUGA"],
    far: ["CEU", "NUVEM", "NATUREZA", "VIAGEM", "FERIAS", "CALOR", "ANIMAL", "VIDA", "MUNDO", "FRIO", "NOITE", "LUAR", "TEMPO", "COR"]
  },
  {
    secret: "MÚSICA",
    hintCategory: "Arte & Som",
    close: ["MELODIA", "CANCAO", "RITMO", "SOM", "CANTO", "VOZ", "VIOLAO", "PIANO", "NOTA", "HARMONIA", "CANTAR", "SHOW", "BANDA", "INSTRUMENTO", "ALBUM", "LETRA", "OUVIR", "RADIO", "ORQUESTRA", "ACORDE"],
    medium: ["ARTE", "DANCA", "PALCO", "TEATRO", "MICROFONE", "FONE", "SILENCIO", "VIOLINO", "BATERIA", "FLAUTA", "CORAL", "POESIA", "EMOCAO", "OUVIDO", "FESTIVAL", "COMPOSITOR", "CANTOR", "ESTUDIO", "SOMBRIO", "CLIMA"],
    far: ["CULTURA", "HISTORIA", "TEMPO", "ALEGRIA", "CALMA", "NOITE", "AMIGO", "FESTA", "ESTUDO", "PRATICA", "HOBBY", "MENTE", "VIDA", "SONHO"]
  },
  {
    secret: "BIBLIOTECA",
    hintCategory: "Leitura & Conhecimento",
    close: ["LIVRO", "ESTANTE", "LEITURA", "LER", "PAGINA", "AUTOR", "SILENCIO", "ACERvo".toUpperCase(), "ESTUDO", "CADERNO", "ROMANCE", "CAPITULO", "CATALOGO", "EMPRESTIMO", "LEITOR", "TEXTO", "LITERATURA", "PAPEL", "BIBLIOTECARIO", "DICIONARIO"],
    medium: ["ESCOLA", "FACULDADE", "UNIVERSIDADE", "PESQUISA", "CONHECIMENTO", "SABER", "MESA", "CADEIRA", "CANETA", "HISTORIA", "POEMA", "JORNAL", "REVISTA", "ARQUIVO", "MUSEU", "CULTURA", "ESCRITA", "LETRA", "PALAVRA", "TINTA"],
    far: ["PREDIO", "SALA", "CIDADE", "TEMPO", "MENTE", "IDEIA", "FOCO", "CALMA", "TRABALHO", "AULA", "PROFESSOR", "ALUNO", "CASA", "MUNDO"]
  },
  {
    secret: "FLORESTA",
    hintCategory: "Natureza & Vida",
    close: ["ARVORE", "MATA", "SELVA", "FOLHA", "VERDE", "AMAZONIA", "NATUREZA", "PLANTA", "FLORA", "FAUNA", "TRONCO", "GALHO", "RAIZ", "TRILHA", "BOSQUE", "PASSARO", "ANIMAL", "ECOLOGIA", "CLIMA", "OXIGENIO"],
    medium: ["CHUVA", "RIO", "TERRA", "SOLO", "FLOR", "FRUTO", "SEMENTE", "SOMBRA", "VENTO", "MONTANHA", "PARQUE", "JARDIM", "CAMPO", "BIOMA", "MACACO", "ONCA", "BORBOLETA", "INSETO", "AR", "AGUA"],
    far: ["MUNDO", "PLANETA", "VIDA", "PAZ", "CALMA", "SILENCIO", "VIAGEM", "DIA", "NOITE", "LUZ", "COR", "TEMPO", "SOL", "CEU"]
  },
  {
    secret: "ASTRONOMIA",
    hintCategory: "Espaço & Ciência",
    close: ["PLANETA", "ESTRELA", "UNIVERSO", "GALAXIA", "TELESCOPIO", "ESPACO", "COSMOS", "LUA", "SOL", "ORBITA", "COMETA", "MARTE", "SATURNO", "CONSTELACAO", "ECLIPSE", "GRAVIDADE", "ASTEROIDE", "NEBULOSA", "FOGUETE", "SATELITE"],
    medium: ["CEU", "NOITE", "CIENCIA", "FISICA", "TERRA", "LUAR", "LUZ", "ESCURO", "DISTANCIA", "TEMPO", "OBSERVATORIO", "ASTRONAUTA", "VENUS", "JUPITER", "MERCURIO", "INFINITO", "BRILHO", "ENERGIA", "MATEMATICA", "ESTUDO"],
    far: ["MUNDO", "VIDA", "HISTORIA", "LIVRO", "SONHO", "OLHAR", "ALTO", "AR", "VENTO", "NUVEM", "DIA", "COR", "IDEIA", "MENTE"]
  },
  {
    secret: "JARDIM",
    hintCategory: "Flores & Casa",
    close: ["FLOR", "PLANTA", "GRAMA", "FOLHA", "ROSA", "VASO", "TERRA", "REGADOR", "QUINTAL", "PARQUE", "SEMENTE", "RAIZ", "PETALA", "ARBUSTO", "ARVORE", "BORBOLETA", "ABELHA", "ADUBO", "PAISAGEM", "BOTANICA"],
    medium: ["CASA", "SOL", "AGUA", "VERDE", "PRIMAVERA", "CHEIRO", "AROMA", "COR", "BANCO", "CAMINHO", "PASSARO", "CHUVA", "NATUREZA", "SOMBRA", "CALMA", "CUIDADO", "PODA", "ORQUIDEA", "GIRASSOL", "FLORA"],
    far: ["VIDA", "DIA", "MANHA", "TARDE", "PAZ", "TEMPO", "AR", "VENTO", "CEU", "MUNDO", "BELEZA", "ARTE", "LIVRO", "DESCANSO"]
  },
  {
    secret: "INVERNO",
    hintCategory: "Clima & Estações",
    close: ["FRIO", "NEVE", "GELO", "CASACO", "COBERTOR", "LAREIRA", "GEADA", "CACHECOL", "ESTACAO", "TEMPERATURA", "CHUVA", "VENTO", "NEBLINA", "SOPA", "CHOCOLATE", "MEIA", "LUVA", "BLUSA", "JUNHO", "JULHO"],
    medium: ["OUTONO", "VERAO", "PRIMAVERA", "CLIMA", "TEMPO", "NOITE", "CASA", "CAMA", "QUENTE", "CAFE", "CHA", "NUVEM", "CEU", "CINZA", "MONTANHA", "AR", "AGUA", "SOL", "ANO", "MES"],
    far: ["ROUPA", "DIA", "MANHA", "CORPO", "PELE", "SAUDE", "VIAGEM", "CIDADE", "MUNDO", "NATUREZA", "CALMA", "LIVRO", "FILME", "SONO"]
  }
];

// ==================== RAZZLE SOMA MÁGICA (Gerador procedural Fácil 3x3, Médio 4x4, Difícil 5x5) ====================
window.generateRazzleSumPuzzle = function (difficulty = "medium") {
  const size = difficulty === "easy" ? 3 : difficulty === "hard" ? 5 : 4;
  const maxVal = difficulty === "easy" ? 6 : 9;
  const solution = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => Math.floor(Math.random() * maxVal) + 1)
  );
  const rowSums = solution.map((row) => row.reduce((a, b) => a + b, 0));
  const colSums = Array.from({ length: size }, (_, c) =>
    solution.reduce((acc, row) => acc + row[c], 0)
  );

  // Pre-fill enough clues so the puzzle is calm, fair & solvable
  const total = size * size;
  const clueCount = difficulty === "easy" ? 4 : difficulty === "hard" ? 10 : 7;
  const fixed = Array.from({ length: size }, () => Array(size).fill(false));
  const indices = Array.from({ length: total }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  for (let k = 0; k < clueCount; k++) {
    const r = Math.floor(indices[k] / size);
    const c = indices[k] % size;
    fixed[r][c] = true;
  }
  return { difficulty, size, maxVal, solution, fixed, rowSums, colSums };
};
