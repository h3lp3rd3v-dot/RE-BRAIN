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
    description: "Agrupe 16 palavras em 4 conjuntos conectados por temas ocultos.",
    url: "https://conexo.ws/br/",
    icon: "category",
    embeddable: false,
    xp: 35
  },
  {
    id: "letroso",
    name: "Letroso",
    pillar: "Vocabulário & Estratégia",
    description: "Adivinhe a palavra do dia sem saber o tamanho exato, usando pistas de ordem.",
    url: "https://letroso.com/br/",
    icon: "spellcheck",
    embeddable: false,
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
    description: "Varredura visual e foco seletivo com caça-palavras do Racha Cuca.",
    url: "https://rachacuca.com.br/palavras/caca-palavras/",
    icon: "manage_search",
    embeddable: false,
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
