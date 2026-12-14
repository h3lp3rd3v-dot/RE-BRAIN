# Roadmap Mobile — Re-Brain

Este documento guarda o plano de evolução do **Re-Brain** para dispositivos móveis, mantendo tudo sincronizado com o mesmo backend já ativo (**Supabase Auth + Postgres + Storage** e **Vercel Serverless + Gemini**).

---

## Fase 1 — PWA Instalável (Implementada)
Status: **Ativa em produção** em `https://re-brain-eight.vercel.app/`.

### O que já funciona no celular:
- **Instalação como aplicativo** na tela inicial do Android e iPhone (`manifest.json`, ícones `180/192/512` e `maskable`, `sw.js`).
- **Modo tela cheia** (`display: standalone`) sem barra do navegador e com respeito às *safe-areas* (notch / barra inferior do iOS).
- **Barra de navegação inferior mobile** (`Início · Hábitos · Diário · Cadernos · Menu`) para uso confortável com uma mão.
- **Atalhos rápidos** ao segurar o ícone do app (`Diário`, `Hábitos`, `Skincare`, `Bíblia`).
- **Compatibilidade de áudio no iPhone (Safari):** detecção automática de `audio/mp4` / `audio/webm` no `MediaRecorder` para gravação de voz, diário falado e avaliação oral com IA.
- **Upload direto da câmera** em Cadernos, Capas de Livros e Produtos de Skincare.

### Como instalar hoje:
- **Android (Chrome/Edge):** abra `https://re-brain-eight.vercel.app/` → toque em **Instalar no celular** (em Configurações ou no banner do navegador) ou menu `⋮` → *Adicionar à tela inicial / Instalar app*.
- **iPhone / iPad (Safari):** abra `https://re-brain-eight.vercel.app/` → toque em **Compartilhar** (ícone com seta para cima) → **Adicionar à Tela de Início**.

---

## Fase 2 (Futuro) — App Empacotado com Capacitor (APK / Play Store / App Store)
**Quando escolher esta opção:** quando quiser gerar um `.apk` instalável, publicar nas lojas ou ter **notificações locais agendadas** (ex.: lembrete de Skincare manhã/noite, Devocional e Hábitos) reaproveitando ~95% do código web atual.

### Pré-requisitos
- **Node.js** instalado (já presente no projeto).
- **Para Android:** Android Studio (gratuito no Windows). Publicação na Play Store tem taxa única de US$ 25 (ou gratuito se gerar `.apk` apenas para uso pessoal).
- **Para iOS:** Mac com Xcode (ou serviço de build em nuvem como Ionic Appflow / Codemagic) + conta Apple Developer (US$ 99/ano para App Store).

### Passo a passo técnico quando decidir migrar
1. **Criar um `API_BASE_URL` configurável em `static/app.js`**:
   - No modo web/Vercel: `""` (mesma origem).
   - No modo Capacitor: `"https://re-brain-eight.vercel.app"` para que `/api/status`, `/api/transcribe`, `/api/enhance` e `/api/evaluate-speech` chamem a Vercel normalmente.
2. **Inicializar o Capacitor na raiz ou em uma subpasta `mobile-capacitor/`**:
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap init "Re-Brain" "app.rebrain.mobile" --web-dir "."
   npx cap add android
   npx cap sync android
   npx cap open android
   ```
3. **Plugins nativos recomendados:**
   - `@capacitor/local-notifications` → lembretes de Skincare (manhã/noite), Devocional, Exercícios e meta diária.
   - `@capacitor/camera` → captura nativa de fotos de livros e produtos de skincare.
   - `@capacitor/haptics` → resposta tátil sutil ao concluir hábitos.
4. **OAuth / Login no Capacitor:**
   - Adicionar deep link (`app.rebrain.mobile://login-callback`) nas *Redirect URLs* do Supabase Auth caso use Login com Google dentro do app.

---

## Fase 3 (Futuro) — App 100% Nativo (React Native / Expo ou Kotlin / Flutter)
**Quando escolher esta opção:** quando quiser recursos profundamente integrados ao sistema operacional do celular:
- **Widgets na tela inicial** (marcar hábitos do dia, ver a frase inspiradora do dia ou o progresso de leitura sem abrir o app).
- **Integração com Apple Health / Google Health Connect** para importar treinos/exercícios automaticamente para a aba **Exercícios** e marcar o hábito.
- **Modo offline robusto** com banco local (SQLite / WatermelonDB) e fila de sincronização automática ao recuperar conexão.
- **Notificações push ricas** com botões rápidos ("Marcar Skincare Manhã ✓").

### Como reutilizar 100% do backend já existente
O app nativo se conecta diretamente à mesma infraestrutura atual — **nada precisa ser recriado do zero**:
- **Autenticação:** `@supabase/supabase-js` com `AsyncStorage` / `SecureStore` apontando para o mesmo `SUPABASE_URL` e `SUPABASE_ANON_KEY`.
- **Estado & Dados:** mesma tabela `public.rebrain_states` (com RLS por `user_id`), mantendo o mesmo schema JSON (`habits`, `notebooks`, `journal`, `languages`, `reading`, `bible`, `workouts`, `skincare`).
- **Mídia:** mesmos buckets privados `rebrain-audio` e `rebrain-media` (ou futura migração para Cloudflare R2 via adapter único).
- **IA & Transcrição:** mesmas rotas serverless na Vercel:
  - `POST https://re-brain-eight.vercel.app/api/transcribe`
  - `POST https://re-brain-eight.vercel.app/api/enhance`
  - `POST https://re-brain-eight.vercel.app/api/evaluate-speech`
  *(sempre enviando `Authorization: Bearer <supabase_access_token>`)*

### Stack sugerida para a Fase 3
- **Expo (React Native + TypeScript + NativeWind):** um único código gera Android e iOS, permite build na nuvem com **EAS Build** (sem precisar de Mac para compilar iOS) e usa o mesmo SDK oficial `@supabase/supabase-js`.
