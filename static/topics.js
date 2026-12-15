/**
 * REBRAIN — Catálogo completo de temas
 * Combina:
 * 1) Aprofundamento pessoal (História da Humanidade, Arqueologia, Astrologia, Filosofia, Oceanologia, Biologia, Literatura)
 * 2) Em Pauta (Moda, Beleza, Entretenimento, Cultura Pop, Arte, Arquitetura, Psicologia, História, Em alta)
 * 3) Unprompted (Geral, Finanças Pessoais, Empreendedorismo, Startups, Tech / IA, Fitness, Nutrição, Produtividade, Pesquisa Profunda)
 */

window.REBRAIN_TOPIC_GROUPS = [
  {
    id: "aprofundamento",
    label: "Seus Temas de Aprofundamento",
    categories: [
      {
        id: "historia-humanidade",
        name: "História da Humanidade",
        icon: "history_edu",
        topics: [
          "A Revolução Neolítica e o nascimento da agricultura",
          "A Rota da Seda como rede de troca cultural",
          "A Biblioteca de Alexandria e a memória do mundo antigo",
          "A invenção da imprensa de Gutenberg",
          "A civilização do Vale do Indo e seu planejamento urbano",
          "O Império Inca e o sistema de quipus",
          "A Queda de Constantinopla em 1453",
          "A Casa da Sabedoria em Bagdá na Idade de Ouro Islâmica",
          "A Era das Grandes Navegações e o intercâmbio colombiano",
          "A escrita cuneiforme na Mesopotâmia",
          "O código de Hamurabi e as primeiras leis escritas",
          "O comércio transaariano e o Império do Mali (Timbuktu)"
        ]
      },
      {
        id: "arqueologia",
        name: "Arqueologia",
        icon: "temple_hindu",
        topics: [
          "Göbekli Tepe e os templos anteriores à agricultura",
          "A Pedra de Roseta e a decifração dos hieróglifos",
          "Pompeia e a preservação do cotidiano romano",
          "O Exército de Terracota de Qin Shi Huang",
          "Os Manuscritos do Mar Morto em Qumran",
          "Sambaquis e a arqueologia pré-colonial no Brasil",
          "Datação por Carbono-14 e estratigrafia arqueológica",
          "O uso do LiDAR na descoberta de cidades maias",
          "A cidade subterrânea de Derinkuyu na Capadócia",
          "A Serra da Capivara e o povoamento das Américas",
          "O mecanismo de Anticítera: o computador da Antiguidade",
          "Machu Picchu e a engenharia antissísmica inca"
        ]
      },
      {
        id: "astrologia",
        name: "Astrologia",
        icon: "auto_awesome",
        topics: [
          "As 12 Casas Astrológicas e os campos da experiência",
          "O Retorno de Saturno e os ciclos de amadurecimento",
          "Modalidades: signos Cardinais, Fixos e Mutáveis",
          "Astrologia Helenística e a origem das técnicas tradicionais",
          "Lua Natal: memória emocional e necessidades afetivas",
          "Ascendente, Descendente, Meio do Céu e Fundo do Céu",
          "Aspectos planetários: conjunção, quadratura, trígono e oposição",
          "Os quatro elementos (Fogo, Terra, Ar e Água) no mapa natal",
          "Nodos Lunares e a simbologia dos eclipses",
          "Mercúrio retrógrado: astronomia aparente e leitura simbólica",
          "Planetas geracionais: Urano, Netuno e Plutão",
          "A relação histórica entre astronomia e astrologia na Antiguidade"
        ]
      },
      {
        id: "filosofia",
        name: "Filosofia",
        icon: "psychology_alt",
        topics: [
          "A Alegoria da Caverna de Platão",
          "Estoicismo e as Meditações de Marco Aurélio",
          "A Ética a Nicômaco e a eudaimonia em Aristóteles",
          "Existencialismo: a existência precede a essência (Sartre)",
          "O Eterno Retorno e a vontade de potência em Nietzsche",
          "A banalidade do mal em Hannah Arendt",
          "O Contrato Social em Hobbes, Locke e Rousseau",
          "Fenomenologia da percepção e o corpo no mundo",
          "O imperativo categórico de Immanuel Kant",
          "Epistemologia: como sabemos o que sabemos?",
          "A Sociedade do Cansaço de Byung-Chul Han",
          "O mito de Sísifo e o absurdo em Albert Camus"
        ]
      },
      {
        id: "oceanologia",
        name: "Oceanologia",
        icon: "water",
        topics: [
          "Zona abissal, zona hadal e bioluminescência marinha",
          "Fontes hidrotermais e a vida baseada em quimiossíntese",
          "Fitoplâncton: o pulmão invisível do planeta",
          "A circulação termohalina e a Corrente do Golfo",
          "Recifes de coral, simbiose e branqueamento",
          "A Fossa das Marianas e a pressão extrema",
          "Acidificação dos oceanos e o ciclo do carbono marinho",
          "Marés, ressonância oceânica e a gravidade lunar",
          "O fenômeno El Niño e La Niña no clima global",
          "Migração vertical diária: a maior migração animal da Terra",
          "Montanhas submarinas e ilhas vulcânicas oceânicas",
          "A comunicação acústica das baleias nas profundezas"
        ]
      },
      {
        id: "biologia",
        name: "Biologia",
        icon: "biotech",
        topics: [
          "Neuroplasticidade: como o cérebro se reorganiza ao aprender",
          "Teoria Endossimbiótica e a origem das mitocôndrias",
          "Epigenética: o ambiente modulando a expressão gênica",
          "O microbioma humano e o eixo intestino-cérebro",
          "Ritmo circadiano e relógios biológicos celulares",
          "CRISPR-Cas9 e os limites éticos da edição genética",
          "Simbiose micorrízica: a rede subterrânea das florestas",
          "Seleção natural, seleção sexual e coevolução",
          "Autofagia celular e longevidade",
          "Fotossíntese e o Grande Evento de Oxigenação",
          "Mimicria, camuflagem e adaptações evolutivas",
          "Inteligência distribuída em polvos e cefalópodes"
        ]
      },
      {
        id: "literatura",
        name: "Literatura",
        icon: "menu_book",
        topics: [
          "O narrador não confiável em Machado de Assis",
          "Realismo Mágico na literatura latino-americana",
          "Fluxo de consciência em Virginia Woolf e Clarice Lispector",
          "A tragédia grega e o conceito de catarse",
          "Distopias clássicas: 1984, Admirável Mundo Novo e Fahrenheit 451",
          "A Jornada do Herói e os arquétipos narrativos",
          "O conto fantástico em Jorge Luis Borges",
          "Poesia concreta brasileira e a materialidade da palavra",
          "Romantismo, Realismo e a construção do romance moderno",
          "A biblioteca como metáfora do universo na ficção",
          "Literatura oral, mitologia e transmissão cultural",
          "Cartas, diários e o romance epistolar"
        ]
      }
    ]
  },
  {
    id: "empauta",
    label: "Em Pauta",
    categories: [
      {
        id: "moda",
        name: "Moda",
        icon: "checkroom",
        topics: [
          "Quiet luxury vs. logomania na cultura contemporânea",
          "História do pretinho básico e a emancipação no vestir",
          "Fast fashion, ciclos curtos e moda circular",
          "O papel dos arquivos históricos na alta-costura",
          "Semiótica do vestir: o que as silhuetas comunicam",
          "A influência do cinema nas tendências de moda",
          "Upcycling e artesanato brasileiro na moda autoral",
          "A estética utilitária e o futuro dos tecidos técnicos"
        ]
      },
      {
        id: "beleza",
        name: "Beleza",
        icon: "spa",
        topics: [
          "A história cultural dos rituais de cuidado no Egito Antigo",
          "Skincare minimalista vs. rotinas de dez passos",
          "Perfumaria de nicho e memória olfativa",
          "Padrões de beleza através dos séculos",
          "A química dos cosméticos e o mito do '100% natural'",
          "Estética clean girl e ciclos de microtendências"
        ]
      },
      {
        id: "entretenimento",
        name: "Entretenimento",
        icon: "movie",
        topics: [
          "A era dos streamings e a fragmentação da cultura compartilhada",
          "Cinema independente e a ascensão de estúdios autorais",
          "Narrativas em videogames como nova forma de arte",
          "A nostalgia como produto nos remakes e continuações",
          "O formato de séries semanais vs. maratona",
          "A importância da trilha sonora na memória afetiva de um filme"
        ]
      },
      {
        id: "cultura-pop",
        name: "Cultura Pop",
        icon: "podcasts",
        topics: [
          "A economia dos influenciadores e a atenção como moeda",
          "Fandoms digitais e a construção de identidade coletiva",
          "Memes como linguagem cultural contemporânea",
          "O retorno das mídias físicas: vinil, câmeras analógicas e livros",
          "Cancelamento, reputação e memória curta na internet",
          "Subculturas digitais e estética de nicho"
        ]
      },
      {
        id: "arte",
        name: "Arte",
        icon: "palette",
        topics: [
          "Impressionismo: a ruptura com a academia e o estudo da luz",
          "O Movimento Antropofágico e a Semana de Arte Moderna de 1922",
          "Arte conceitual: quando a ideia importa mais que o objeto",
          "O uso do claro-escuro (chiaroscuro) em Caravaggio",
          "Mulheres artistas apagadas e redescobertas pela história da arte",
          "Museus como espaços de poder, restituição e memória",
          "Surrealismo e o diálogo com o inconsciente"
        ]
      },
      {
        id: "arquitetura",
        name: "Arquitetura",
        icon: "apartment",
        topics: [
          "Bauhaus e a união entre forma, função e cotidiano",
          "Brutalismo na arquitetura paulista e latino-americana",
          "Cidades caminháveis e o conceito de cidade de 15 minutos",
          "Arquitetura biofílica e bem-estar cognitivo nos espaços",
          "A geometria sagrada nas catedrais góticas",
          "Habitação vernácula: soluções climáticas tradicionais"
        ]
      },
      {
        id: "psicologia",
        name: "Psicologia",
        icon: "psychology",
        topics: [
          "Estado de Flow (Mihaly Csikszentmihalyi) e foco profundo",
          "Viés de confirmação e como defendemos nossas crenças",
          "Memória de trabalho, atenção seletiva e sobrecarga cognitiva",
          "Teoria do apego e vínculos na vida adulta",
          "O efeito do tédio na criatividade e na consolidação da memória",
          "Síndrome do impostor e perfeccionismo paralisante",
          "Dissonância cognitiva nas decisões do dia a dia"
        ]
      },
      {
        id: "em-alta",
        name: "Em alta",
        icon: "trending_up",
        topics: [
          "Minimalismo digital e o direito à desconexão",
          "Longevidade saudável: ciência do sono e cognição",
          "A crise da leitura profunda na era dos vídeos curtos",
          "Terceiros lugares: a importância de espaços comunitários",
          "Trabalho assíncrono e a redefinição do tempo livre",
          "Curadoria humana em tempos de conteúdo infinito"
        ]
      }
    ]
  },
  {
    id: "unprompted",
    label: "Unprompted",
    categories: [
      {
        id: "geral",
        name: "Geral",
        icon: "explore",
        topics: [
          "Um objeto antigo passado de geração em geração",
          "O que torna uma conversa verdadeiramente memorável",
          "A diferença entre estar ocupado e fazer progresso real",
          "Por que esquecemos grande parte do que consumimos",
          "O valor de mudar de opinião em público",
          "O que uma rotina matinal diz sobre nossas prioridades",
          "Pequenos rituais que ancoram o dia"
        ]
      },
      {
        id: "financas-pessoais",
        name: "Finanças Pessoais",
        icon: "savings",
        topics: [
          "Juros compostos aplicados ao dinheiro e ao conhecimento",
          "Inflação de estilo de vida e liberdade de escolha",
          "Reserva de emergência como tranquilidade cognitiva",
          "Custo de oportunidade nas decisões cotidianas",
          "A psicologia do consumo por impulso"
        ]
      },
      {
        id: "empreendedorismo",
        name: "Empreendedorismo",
        icon: "storefront",
        topics: [
          "Construir audiência vs. construir produto primeiro",
          "Como precificar trabalho criativo e intelectual",
          "O papel da confiança em negócios de longo prazo",
          "Aprender com clientes que disseram não",
          "Simplicidade como vantagem competitiva"
        ]
      },
      {
        id: "startups",
        name: "Startups",
        icon: "rocket_launch",
        topics: [
          "Product-market fit: sinal real vs. vaidade",
          "Efeitos de rede e por que algumas plataformas vencem",
          "MVP: o equilíbrio entre velocidade e qualidade",
          "Cultura de pequenas equipes de alta autonomia",
          "Inovação incremental vs. mudança de paradigma"
        ]
      },
      {
        id: "tech-ia",
        name: "Tech / IA",
        icon: "memory",
        topics: [
          "Caixa-preta em modelos de IA e explicabilidade",
          "IA como prótese cognitiva vs. terceirização do pensamento",
          "Privacidade local-first e soberania sobre nossos dados",
          "A evolução das interfaces: do texto à voz natural",
          "Algoritmos de recomendação e bolhas de gosto",
          "Código aberto como bem público digital"
        ]
      },
      {
        id: "fitness",
        name: "Fitness",
        icon: "fitness_center",
        topics: [
          "Exercício aeróbico e liberação de BDNF no cérebro",
          "Treino de força como seguro para a autonomia futura",
          "Consistência moderada vs. intensidade esporádica",
          "Mobilidade articular e postura para quem trabalha sentado",
          "Descanso ativo e recuperação do sistema nervoso"
        ]
      },
      {
        id: "nutricao",
        name: "Nutrição",
        icon: "nutrition",
        topics: [
          "Ultraprocessados e seus impactos na saciedade e no foco",
          "Hidratação leve e desempenho cognitivo imediato",
          "Fibras alimentares, fermentação e saúde intestinal",
          "Cafeína, adenosina e a arquitetura do sono",
          "Alimentação como cultura e convivência, não só nutrientes"
        ]
      },
      {
        id: "produtividade",
        name: "Produtividade",
        icon: "bolt",
        topics: [
          "Trabalho profundo (Deep Work) em um mundo fragmentado",
          "Método Feynman: ensinar para descobrir o que não sabe",
          "Repetição espaçada e recordação ativa na aprendizagem",
          "Capturar notas vs. realmente conectar ideias (Zettelkasten)",
          "Limitar trabalho em progresso para terminar mais coisas"
        ]
      },
      {
        id: "pesquisa-profunda",
        name: "Pesquisa Profunda",
        icon: "science",
        topics: [
          "Sinalização custosa (Costly signaling) na biologia e na cultura",
          "A ilusão do fim da história (The end-of-history illusion)",
          "O Navio de Teseu e a continuidade da identidade",
          "O Paradoxo de Jevons e eficiência energética",
          "Viés de sobrevivência: os dados invisíveis que distorcem conclusões",
          "A Tragédia dos Comuns e modelos de cooperação",
          "Efeito Lindy: por que ideias antigas tendem a durar mais",
          "Lei de Goodhart: quando uma métrica vira meta, deixa de ser boa métrica",
          "A Janela de Overton e a mudança do aceitável na sociedade",
          "O Paradoxo de Fermi e o silêncio cósmico"
        ]
      }
    ]
  }
];

window.REBRAIN_TYPING_LESSONS = [
  {
    id: "quotes-diario",
    title: "✨ Quotes & Frases Inspiradoras",
    language: "Português",
    level: "Todos",
    isQuotePool: true,
    texts: []
  },
  {
    id: "en-basics-1",
    title: "Inglês · Cognição & Foco",
    language: "Inglês",
    level: "B1",
    texts: [
      "Deep learning requires calm focus, active recall, and the patience to explain complex ideas in simple words every single day.",
      "Attention is a quiet muscle: every time you return gently from a distraction, you strengthen your clarity and memory.",
      "Writing down what you just studied in your own voice turns passive reading into durable understanding.",
      "Consistency beats intensity when building mental agility, especially when your study ritual feels peaceful and welcoming.",
      "Curiosity turns routine practice into exploration, helping your brain connect ideas across languages, books, and daily life."
    ]
  },
  {
    id: "en-history-2",
    title: "Inglês · História & Arqueologia",
    language: "Inglês",
    level: "B1/B2",
    texts: [
      "Archaeology reveals how ancient civilizations organized cities, preserved memory in stone, and traded knowledge across vast oceans.",
      "The Library of Alexandria symbolized the dream of gathering every manuscript, map, and astronomical observation under one roof.",
      "Along the Silk Road, merchants carried not only silk and spices, but also paper making, mathematics, music, and stories.",
      "Every clay tablet and painted vessel offers a quiet conversation with people who lived thousands of years before us."
    ]
  },
  {
    id: "en-science-3",
    title: "Inglês · Biologia & Oceanos",
    language: "Inglês",
    level: "B2",
    texts: [
      "Beneath the sunlit surface, deep ocean ecosystems thrive around hydrothermal vents while phytoplankton quietly sustain global oxygen.",
      "Coral reefs occupy less than one percent of the ocean floor, yet they shelter nearly a quarter of all known marine species.",
      "In the midnight zone of the sea, bioluminescent creatures craft their own soft light to communicate, hide, and navigate the dark.",
      "From tiny tardigrades to migrating whales, nature solves survival puzzles with astonishing elegance and adaptability."
    ]
  },
  {
    id: "en-daily-4",
    title: "Inglês · Conversação & Hábitos",
    language: "Inglês",
    level: "A2/B1",
    texts: [
      "Whenever I learn a new expression in my speaking classes, I write an example sentence and read it aloud twice.",
      "Small consistent habits practiced with kindness create deeper transformation than intense bursts of motivation that fade after a week.",
      "Speaking a second language feels lighter when you focus on sharing a clear thought rather than chasing perfection.",
      "Recording one minute of voice notes every day builds pronunciation confidence faster than silently reading grammar rules."
    ]
  },
  {
    id: "en-creativity-11",
    title: "Inglês · Criatividade & Arte",
    language: "Inglês",
    level: "B1/B2",
    texts: [
      "Creativity grows when we allow space for curiosity, play without pressure, and listen carefully to the quiet patterns in everyday life.",
      "Great notebooks are not meant to look spotless; they are living gardens where half-formed ideas meet unexpected questions.",
      "When you read widely across fiction, philosophy, and history, your imagination gains richer colors to paint new thoughts.",
      "Rest and quiet walks often unlock the exact solution that hours of forced concentration could not find."
    ]
  },
  {
    id: "fr-basics-5",
    title: "Francês · Cotidiano & Aprendizado",
    language: "Francês",
    level: "A1/A2",
    texts: [
      "Apprendre le français chaque matin avec calme, curiosité et régularité ouvre la porte à une nouvelle façon de penser et de lire le monde.",
      "Un matin paisible commence par une respiration profonde, quelques pages d'un bon livre et le plaisir simple de prendre soin de soi.",
      "Chaque nouveau mot appris aujourd'hui devient une petite clé pour comprendre une chanson, un film ou une conversation.",
      "Prendre quinze minutes par jour pour écouter, répéter et écrire en français crée une habitude douce et durable."
    ]
  },
  {
    id: "fr-culture-6",
    title: "Francês · História & Cultura",
    language: "Francês",
    level: "A2/B1",
    texts: [
      "Les bibliothèques, la philosophie et la littérature nous invitent à ralentir, observer les détails et mieux comprendre notre histoire.",
      "Dans les petits cafés de Paris, les carnets ouverts et les conversations tranquilles rappellent le goût du temps bien vécu.",
      "L'architecture, la peinture et la musique racontent les rêves de chaque époque bien mieux que de simples dates sur une carte.",
      "Lire un roman dans sa langue originale permet d'entendre la musique secrète cachée derrière chaque phrase."
    ]
  },
  {
    id: "pt-philosophy-7",
    title: "Português · Acentuação & Filosofia",
    language: "Português",
    level: "Avançado",
    texts: [
      "A atenção plena transforma o estudo cotidiano em descoberta: refletir, anotar com clareza e articular em voz alta fortalece a memória.",
      "O cérebro se reorganiza a cada desafio novo: aprender idiomas, resolver lógica e escrever reflexões mantém as conexões vivas e flexíveis.",
      "A serenidade não significa ausência de movimento, mas a escolha consciente de direcionar energia ao que realmente importa.",
      "Fazer boas perguntas costuma abrir mais horizontes do que colecionar respostas rápidas sem tempo para digeri-las."
    ]
  },
  {
    id: "pt-reading-9",
    title: "Português · Leitura & Imaginário",
    language: "Português",
    level: "Intermediário",
    texts: [
      "Cada capítulo lido com presença expande o vocabulário, acalma o ritmo da mente e cria pontes entre mundos que antes pareciam distantes.",
      "Um livro bem escolhido funciona como uma conversa íntima com outra mente, atravessando séculos sem perder o frescor.",
      "Anotar trechos favoritos no caderno transforma a leitura em memória viva que acompanha suas próprias ideias no dia a dia.",
      "Ler um pouco antes de dormir desacelera o pensamento, silencia o ruído das telas e devolve espaço à imaginação."
    ]
  }
];

window.REBRAIN_LANGUAGE_PROMPTS_BY_CODE = {
  en: [
    "Describe something fascinating you learned this week in 60 seconds.",
    "Explain the difference between a habit you enjoy and one you are trying to build.",
    "Talk about a book, movie, or historical period that made you curious recently.",
    "Summarize today's Duolingo, Fluency Academy, or Open English lesson in your own words.",
    "Imagine explaining your favorite topic to a friend over coffee in English."
  ],
  fr: [
    "Présente-toi en une minute et parle de ce que tu aimes apprendre en ce moment.",
    "Décris ta routine du matin ou un petit rituel calme que tu apprécies.",
    "Parle d'un livre, d'un film ou d'un sujet d'histoire qui t'a récemment intéressé(e).",
    "Résume avec tes propres mots ce que tu as pratiqué aujourd'hui sur Duolingo ou Fluency.",
    "Raconte un lieu que tu aimerais visiter et explique pourquoi il t'attire."
  ],
  default: [
    "Fale por 1 minuto no idioma escolhido sobre algo novo que você aprendeu esta semana.",
    "Descreva sua rotina de hoje usando frases simples e claras no idioma que está estudando.",
    "Resuma em voz alta o vocabulário ou expressão nova que praticou hoje nos seus flashcards."
  ]
};
window.REBRAIN_LANGUAGE_PROMPTS = window.REBRAIN_LANGUAGE_PROMPTS_BY_CODE.en;

window.REBRAIN_JOURNAL_PROMPTS = [
  "O que despertou sua curiosidade hoje que vale a pena aprofundar com calma?",
  "Qual foi um pequeno momento de paz ou clareza que você viveu hoje?",
  "Se você pudesse guardar apenas um aprendizado de hoje para lembrar daqui a um ano, qual seria?",
  "Que pensamento está ocupando espaço na sua mente agora e fica mais leve ao passar para o papel?",
  "Qual frase de um livro, conversa ou estudo ficou ecoando em você hoje?",
  "O que você conseguiu fazer hoje mesmo sem vontade — e como se sentiu depois?",
  "Se o seu dia de hoje fosse o capítulo de um livro, qual título ele teria?",
  "Que detalhe simples do seu cotidiano você notou hoje que normalmente passaria despercebido?",
  "O que você gostaria de fazer com mais calma e menos pressa amanhã?",
  "Qual foi uma pergunta interessante que surgiu na sua cabeça hoje?",
  "Pelo que, grande ou pequeno, você sente gratidão ao encerrar este dia?",
  "Qual ideia antiga sua mudou um pouco depois de algo que você leu ou ouviu recentemente?",
  "O que drenou sua energia hoje e o que a recarregou?",
  "Se você pudesse conversar por uma hora com qualquer pensador ou personagem histórico, o que perguntaria hoje?",
  "Qual pequeno passo de hoje te aproximou da rotina cognitiva que você deseja construir?",
  "Como está o ritmo da sua mente hoje: acelerado, sereno, disperso ou curioso? Por quê?",
  "Qual hábito tem sido mais natural para você manter ultimamente?",
  "Escreva três palavras que resumem o seu dia e explique brevemente cada uma.",
  "Que tipo de assunto você sente vontade de explorar nos próximos dias?",
  "Qual conselho gentil você daria a si mesma para começar o dia de amanhã?",
  "O que você aprendeu recentemente que conectou duas áreas diferentes (ex.: história e biologia, filosofia e cotidiano)?",
  "Existe algo que você está adiando só por perfeccionismo? Qual seria a menor versão possível de começar?",
  "Qual música, lugar ou ambiente te ajudou a focar melhor ultimamente?",
  "O que te fez sorrir ou sentir encantamento hoje?",
  "Como você lidou com um desafio ou distração hoje? O que funcionou bem?",
  "Que palavra ou expressão nova (em português, inglês ou francês) você achou bonita recentemente?",
  "Se hoje você pudesse abrir mão de uma obrigação desnecessária, qual seria?",
  "Qual memória boa voltou à sua mente nos últimos dias?",
  "O que significa 'estudar com prazer' para você neste momento da vida?",
  "Antes de fechar o dia: qual intenção simples você quer plantar para amanhã?"
];

window.REBRAIN_QUOTES = [
  { text: "Não é porque as coisas são difíceis que não ousamos; é porque não ousamos que elas são difíceis.", author: "Sêneca" },
  { text: "A felicidade da sua vida depende da qualidade dos seus pensamentos.", author: "Marco Aurélio" },
  { text: "Renda-se, como eu me rendi. Mergulhe no que você não conhece como eu mergulhei.", author: "Clarice Lispector" },
  { text: "O que vale na vida não é o ponto de partida e sim a caminhada. Caminhando e semeando, no fim terás o que colher.", author: "Cora Coralina" },
  { text: "Somos o que fazemos repetidamente. A excelência, portanto, não é um ato, mas um hábito.", author: "Will Durant (sobre Aristóteles)" },
  { text: "Em algum lugar, algo incrível está esperando para ser descoberto.", author: "Carl Sagan" },
  { text: "Nada na vida deve ser temido, somente compreendido. Agora é hora de compreender mais para temer menos.", author: "Marie Curie" },
  { text: "O real não está na saída nem na chegada: ele se dispõe para a gente é no meio da travessia.", author: "Guimarães Rosa" },
  { text: "A disciplina é a ponte entre metas e realizações.", author: "Jim Rohn" },
  { text: "Não tenho pressa: a pressa é inimiga da perfeição e da presença.", author: "Provérbio" },
  { text: "Pedras no caminho? Eu guardo todas. Um dia vou construir um castelo.", author: "Nemo Nox" },
  { text: "Entre o estímulo e a resposta há um espaço. Nesse espaço está o nosso poder de escolher nossa resposta.", author: "Viktor Frankl" },
  { text: "Ler é sonhar pela mão de outrem.", author: "Fernando Pessoa" },
  { text: "A mente que se abre a uma nova ideia jamais voltará ao seu tamanho original.", author: "Oliver Wendell Holmes" },
  { text: "Pequenos passos constantes levam mais longe do que grandes impulsos passageiros.", author: "Sabedoria Cotidiana" },
  { text: "Não apresse o rio; ele flui sozinho.", author: "Barry Stevens" },
  { text: "Quem olha para fora sonha; quem olha para dentro desperta.", author: "Carl Jung" },
  { text: "A curiosidade é o pavio na vela do aprendizado.", author: "William Arthur Ward" },
  { text: "Escrever é uma forma de conversar sem ser interrompida.", author: "Jules Renard" },
  { text: "A calma é uma superpotência em um mundo apressado.", author: "Anônimo" },
  { text: "Você não precisa ver toda a escada, apenas dê o primeiro passo.", author: "Martin Luther King Jr." },
  { text: "Todo jardim começa com a decisão de plantar uma única semente.", author: "Sabedoria Popular" },
  { text: "Atenção é a forma mais rara e mais pura de generosidade.", author: "Simone Weil" },
  { text: "Conhecer a si mesmo é o começo de toda sabedoria.", author: "Aristóteles" },
  { text: "Não podemos dirigir o vento, mas podemos ajustar as velas.", author: "Sêneca" },
  { text: "O silêncio é o espaço onde as melhores ideias criam raízes.", author: "Anônimo" },
  { text: "A vida encolhe ou se expande na proporção da nossa coragem.", author: "Anaïs Nin" },
  { text: "Aprender outro idioma é possuir uma segunda alma.", author: "Carlos Magno" },
  { text: "A gratidão transforma o que temos em suficiente.", author: "Melody Beattie" },
  { text: "Cuidar da mente e do corpo é preparar a casa onde você vai morar a vida inteira.", author: "Sabedoria Cotidiana" }
];

window.REBRAIN_BIBLE_BOOKS = [
  "Gênesis","Êxodo","Levítico","Números","Deuteronômio","Josué","Juízes","Rute",
  "1 Samuel","2 Samuel","1 Reis","2 Reis","1 Crônicas","2 Crônicas","Esdras","Neemias","Ester",
  "Jó","Salmos","Provérbios","Eclesiastes","Cantares","Isaías","Jeremias","Lamentações",
  "Ezequiel","Daniel","Oséias","Joel","Amós","Obadias","Jonas","Miquéias","Naum","Habacuque",
  "Sofonias","Ageu","Zacarias","Malaquias",
  "Mateus","Marcos","Lucas","João","Atos","Romanos","1 Coríntios","2 Coríntios","Gálatas",
  "Efésios","Filipenses","Colossenses","1 Tessalonicenses","2 Tessalonicenses","1 Timóteo",
  "2 Timóteo","Tito","Filemom","Hebreus","Tiago","1 Pedro","2 Pedro","1 João","2 João",
  "3 João","Judas","Apocalipse"
];
