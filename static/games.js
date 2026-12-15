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
    description: "Descubra a palavra secreta do dia pela proximidade de significado usando IA.",
    url: "https://contexto.me/br/",
    icon: "hub",
    embeddable: false,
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
    description: "Forme palavras conectadas rapidamente estimulando fluência lexical.",
    url: "https://expresso.ac/br/",
    icon: "speed",
    embeddable: false,
    xp: 30
  },
  {
    id: "ordeno",
    name: "Ordeno",
    pillar: "Sequência & Lógica",
    description: "Coloque itens e eventos na ordem correta exercitando memória e raciocínio.",
    url: "https://ordeno.ws/br/",
    icon: "swap_vert",
    embeddable: false,
    xp: 30
  },
  {
    id: "sudoku",
    name: "Sudoku",
    pillar: "Lógica Numérica",
    description: "Clássico treino de raciocínio lógico (disponível nativo aqui ou no Sudoku.com).",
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
    description: "Palavras cruzadas clássicas da Coquetel para memória semântica.",
    url: "https://www.coquetel.com.br/jogos/palavras-cruzadas",
    icon: "border_all",
    embeddable: false,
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
    description: "Coleção variada de quebra-cabeças lógicos e verbais em português.",
    url: "https://api.razzlepuzzles.com/?locale=pt",
    icon: "extension",
    embeddable: false,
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

window.generateConexoesBoard = function () {
  const pool = [...window.REBRAIN_CONEXOES_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = [];
  const usedWords = new Set();
  for (const cat of pool) {
    if (chosen.length === 4) break;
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
  return { groups: chosen, cards };
};

// ==================== PALAVRA SECRETA (estilo Letroso / Termo em PT-BR) ====================
window.REBRAIN_PALAVRA_WORDS = [
  "MENTE", "CALMA", "RITMO", "LIVRO", "SONHO", "IDEIA", "FOCAR", "SABER",
  "PLENO", "NOBRE", "FORÇA", "SORTE", "CLARO", "PAUSA", "CANTO", "TAROT",
  "PLANO", "TEMPO", "VIVER", "FLUIR", "VERBO", "VOZES", "NOITE", "MANHÃ",
  "BRISA", "FLORA", "LUZES", "TERRA", "VENTO", "MARES", "CHUVA", "ASTRO",
  "PODER", "CRIAR", "FALAR", "ORDEM", "LOGOS", "ÉTICA", "SÁBIO", "FÉRIA",
  "POEMA", "VERSO", "PROSA", "LETRA", "TEXTO", "FRASE", "NOTAS", "LINHA",
  "CHAVE", "PORTA", "PONTE", "NORTE", "SULCO", "CAMPO", "MONTE", "PRAIA",
  "SERRA", "GRAÇA", "VIGOR", "SAÚDE", "CORPO", "ALMAS", "PULSO", "PELE",
  "CORES", "VERDE", "PRETO", "CINZA", "LILÁS", "ROSAS", "FRUTO", "FOLHA",
  "DOCES", "CAFÉS", "TRIGO", "MELÃO", "LIMÃO", "CACAU", "AMORA", "MANGA",
  "PENSAR", "LEVAR", "ANDAR", "OLHAR", "OUVIR", "SORRIR", "AMIGO", "MUNDO"
].filter((w) => w.length === 5);

// ==================== CAÇA-PALAVRAS AUTOMÁTICO (gerador procedural 10x10) ====================
window.REBRAIN_WORDSEARCH_THEMES = [
  { name: "Cognição & Foco", words: ["MENTE", "FOCO", "CALMA", "IDEIA", "RITMO", "LOGICA"] },
  { name: "Natureza & Paz", words: ["FLORA", "BRISA", "CHUVA", "MONTE", "FOLHA", "SOLAR"] },
  { name: "Idiomas & Estudo", words: ["LIVRO", "VERBO", "FRASE", "NOTAS", "VOZES", "ESTUDO"] },
  { name: "Arte & Hobbies", words: ["CANTO", "TAROT", "CORES", "POEMA", "PIANO", "TRAÇO"] },
  { name: "Rotina & Autocuidado", words: ["SAUDE", "SONO", "PELE", "AGUA", "CORPO", "TREINO"] },
  { name: "Astronomia", words: ["MARTE", "VENUS", "ASTRO", "COMETA", "ORBITA", "LUAR"] },
  { name: "Sabores & Café", words: ["CAFE", "CACAU", "LIMAO", "MANGA", "MELAO", "AMORA"] },
  { name: "Palavras de Sabedoria", words: ["SABER", "ETICA", "ORDEM", "TEMPO", "PAUSA", "CLARO"] }
];

window.generateWordSearch = function (themeIndex) {
  const themes = window.REBRAIN_WORDSEARCH_THEMES;
  const idx = typeof themeIndex === "number" ? themeIndex % themes.length : Math.floor(Math.random() * themes.length);
  const theme = themes[idx];
  const size = 10;
  const grid = Array.from({ length: size }, () => Array(size).fill(""));
  const dirs = [
    [0, 1],  // horizontal →
    [1, 0],  // vertical ↓
    [1, 1],  // diagonal ↘
    [0, -1], // horizontal ←
    [-1, 0]  // vertical ↑
  ];
  const placed = [];

  const cleanWord = (w) =>
    w.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z]/g, "");

  for (const raw of theme.words) {
    const word = cleanWord(raw);
    let ok = false;
    for (let attempt = 0; attempt < 160 && !ok; attempt++) {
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
  return { themeIndex: idx, themeName: theme.name, size, grid, placed };
};
