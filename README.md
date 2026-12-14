# rebrain — Espaço Cognitivo, Cadernos & Voz

Aplicação local-first e calma para treino cognitivo, aprofundamento em temas variados, cadernos de estudo com gravação e transcrição de voz integrada (`faster-whisper`), acompanhamento de idiomas, leitura de livros, digitação e jogos lógicos.

## Principais Recursos

- **Visão Geral:** painel calmo com métricas cognitivas reais, gráfico de evolução semanal, rotina personalizável, resumo de idiomas e rastreio de leitura de livros.
- **Hábitos (Integrado Automaticamente):** grade semanal, mapa de constância de 28 dias e marcação automática sempre que você conclui uma prática no site (temas, cadernos, idiomas, flashcards, leitura, digitação ou jogos).
- **Temas & Oratória:** reúne o melhor do *Em Pauta* e do *Unprompted* + temas de aprofundamento (História da Humanidade, Arqueologia, Astrologia, Filosofia, Oceanologia, Biologia, Literatura), modos *Pesquisa Profunda*, *Improviso (Arco da Fala)* e *Escolha os seus*, timers ajustáveis e gravação de voz integrada.
- **Cadernos + Voz + IA:** anotações em Markdown (compatíveis com ditado global como Superwhisper), links de estudo, gravação com transcrição local offline (`faster-whisper`) e botão **Melhorar caderno com IA** (Organizador Local offline, Gemini, OpenAI ou Ollama).
- **Hub de Jogos:** acesso centralizado a Murdoku (embutido), Contexto, Conexo, Letroso, Expresso, Ordeno, Sudoku (nativo + Sudoku.com), Palavras Cruzadas, Caça-Palavras, Razzle Puzzles, Atenção Seletiva (Stroop) e Memória Visual.
- **Idiomas & Flashcards:** suporte a múltiplos idiomas (**Inglês**, **Francês** e novos idiomas personalizáveis), acompanhamento de Duolingo, Fluency Academy e Open English, prática oral com transcrição no idioma selecionado e seção dedicada de **Flashcards** (**MemHack** e **AnkiWeb**).
- **Leitura de Livros & Digitação:** cronômetro sincronizado de leitura, estante com progresso por página e caderno por livro; treinador de digitação integrado + atalho para o VocaType.
- **6 Paletas de Cores + Modo Claro/Escuro:** Rosa, Verde, Azul, Amarelo, Laranja e Vermelho.
- **Armazenamento Local + Sincronização com Google Drive:** salva localmente em `data/rebrain_data.json` + arquivos `.md` em `data/notebooks/`, com opção de espelhar automaticamente para a pasta do Google Drive no seu computador.

## Como executar localmente

```bash
pip install -r requirements-local.txt
python local_server/run.py
```

Ou no Windows, dê duplo clique em `iniciar_rebrain.bat`. Depois acesse `http://127.0.0.1:5050`.
