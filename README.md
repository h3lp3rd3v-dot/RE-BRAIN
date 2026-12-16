# Re-Brain — Espaço Cognitivo, Rotina, Cadernos & Foco

> **Versão Web (PWA):** [re-brain-eight.vercel.app](https://re-brain-eight.vercel.app/)  
> Um espaço calmo, completo e personalizável para treinar o cognitivo, construir constância de hábitos, estudar idiomas, organizar cadernos com voz e IA e transformar sua rotina em evolução visível.

---

## ✨ Principais Recursos

### 🧠 Painel & Organização
- **Visão Geral:** métricas cognitivas em tempo real (XP, nível, sequência ativa, tempo de estudo com minutos e segundos), visão semanal de hábitos e cronômetro universal de foco com direcionamento automático para cada área.
- **Agenda (Google Calendar + Google Tarefas):** integração bidirecional com renovação automática de sessão (`refresh_token`), status **Done** sincronizado com hábitos, registro de **Não feito + justificativa** e bloco de **Tarefas & Coisas a Fazer** no topo com prioridade interativa (1–5 bolinhas), categorias personalizáveis, prazo/horário, filtros e ordenação.
- **Hábitos Cognitivos (Automáticos):** marcação automática ao concluir práticas no sistema, grade de 7 dias com marcação automática de dias anteriores não preenchidos (clique para justificar ou marcar retroativamente), mapa de constância clicável de 28 dias e resumo semanal de evolução.
- **Diário & Quadro de Emoções:** calendário temático, múltiplos humores e emoções personalizadas, frase inspiradora diária, gravação de voz e visão mensal de emoções no Perfil.

### 📚 Estudos, Voz & Práticas Cognitivas
- **Cadernos de Estudo + Voz + IA:** anotações em Markdown, links, anexos de imagens, gravação de áudio com transcrição integrada (Gemini na nuvem ou `faster-whisper` local) e melhoria estruturada do caderno com IA.
- **Temas & Oratória:** modos *Pesquisa Profunda*, *Improviso (Arco da Fala)* e *Escolha os seus*, áreas totalmente personalizáveis, cronômetro e biblioteca de **Apostilas & Materiais**.
- **Idiomas & Flashcards:** suporte a múltiplos idiomas (Inglês, Francês e novos idiomas), histórico de sessões por plataforma, **Prática Oral avaliada por IA** (pronúncia, vocabulário, acurácia e entonação) e seção de Flashcards (MemHack, AnkiWeb e links próprios).
- **Leitura & Biblioteca:** cronômetro de leitura com **histórico de sessões** (precisão até os segundos), estante com capas, estrelas/notas, progresso por página ou porcentagem e biblioteca de livros concluídos.
- **Digitação:** treino integrado com rotação diária de textos/quotes, criação de textos próprios (com opção de salvar em Cadernos), histórico diário e medição de **Precisão Final + Precisão Real** (contando erros antes de apagar).
- **Hub de 10 Jogos Cognitivos Nativos:** *Sudoku Pro*, *Conexões*, *Palavra*, *Caça-Palavras*, *Ordena*, *Cruzadinha*, *Expresso*, *Contexto*, *Razzle Soma*, *Atenção (Stroop)* e *Memória Visual* — com desafio diário, níveis de dificuldade, calendário de partidas salvas, revelação no dia seguinte e ranking pessoal.

### 🌿 Rotina, Autocuidado & Gamificação
- **Rotina & Autocuidado:** abas dedicadas para **Bíblia & Devocional**, **Exercícios Físicos**, **Skincare (Manhã & Noite)** e **Hobbies** (Canto, Tarot e projetos livres com cadernos, fotos e áudios).
- **XP, Níveis Infinitos, Missões de Ascensão & Loja de Recompensas:** curva progressiva de níveis (e níveis infinitos *Elo Estrela* após o Nível 12), **Portais com Missões Especiais** que concedem **Insígnias** no Mural, extrato de XP e **Loja de Recompensas Pessoais** para trocar saldo de XP por mimos reais sem perder seu nível.
- **Modo Foco em Tela Cheia:** *Flip Clock* compacto, botão de tela cheia real do navegador, pausa sem sair da tela, cérebro floral colorido pelo tema, biblioteca de vídeos do YouTube como fundo com controle de volume e **10 sons ambientes sintetizados**.

### 🎨 Experiência, Temas & Mobile
- **12 Temas (Claro & Escuro):** Rosa, Verde, Azul, Amarelo, Laranja, Vermelho, Rainbow + **5 temas atmosféricos** (**🧛 Vampiresco**, **🌿 Floresta Encantada**, **👑 Princesas**, **☁️ Fofinho** e **🔮 Bruxa**) com animações flutuantes, cursores personalizados (com estados distintos ao passar em botões) e rastros mágicos — ambos ativáveis/desativáveis em Configurações.
- **Seletores Temáticos Globais:** calendários e seletores de horário próprios no estilo do Re-Brain em todas as telas.
- **Painel de Relato de Bugs (🐞):** drawer lateral direito com anexo ou colagem (`Ctrl+V`) de prints para feedback rápido de testadores.
- **PWA Instalável:** funciona em tela cheia no celular (Android/Chrome e iOS/Safari) com barra de navegação inferior.

---

## 🛠️ Stack & Arquitetura

- **Frontend:** HTML5, Tailwind CSS, CSS customizado (`static/styles.css`), JavaScript Vanilla (`static/app.js`, `static/topics.js`, `static/games.js`), PWA (`manifest.json`, `sw.js`).
- **Backend Web (Serverless):** Vercel Functions em `api/` (`status.js`, `ai-enhance.js`, `transcribe.js`, `evaluate-speech.js`, `google-refresh.js`).
- **Banco, Autenticação & Storage:** Supabase (Auth + Postgres com RLS + Storage privado em `supabase/schema.sql`).
- **IA & Voz:** Google Gemini API (`GEMINI_API_KEY`) na nuvem · `faster-whisper` opcional no modo local.
- **Integrações Google:** Google Calendar API & Google Tasks API (OAuth 2.0 com `refresh_token`).

---

## 🚀 Configuração na Nuvem (Vercel + Supabase)

1. **Supabase:** execute [supabase/schema.sql](supabase/schema.sql) no **SQL Editor** do seu projeto Supabase para criar as tabelas (`rebrain_states`, `rebrain_bug_reports`) e políticas de RLS/Storage.
2. **Variáveis de Ambiente na Vercel** (`Settings → Environment Variables`):
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`
   - `GOOGLE_CLIENT_ID` *(opcional — para renovação silenciosa do Google Agenda & Tarefas)*
   - `GOOGLE_CLIENT_SECRET` *(opcional — para renovação silenciosa do Google Agenda & Tarefas)*
3. Faça o **Deploy** na Vercel.

---

## 💻 Execução Local (Opcional / Offline)

```bash
pip install -r requirements-local.txt
python local_server/run.py
```

No Windows, você também pode abrir diretamente com `iniciar_rebrain.bat` e acessar `http://127.0.0.1:5050`.

---

## 🗺️ Roadmap

Acompanhe e priorize as próximas evoluções em **[Issues do repositório](https://github.com/h3lp3rd3v-dot/RE-BRAIN/issues)**.
