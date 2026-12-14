# Guia Rápido: Publicar o rebrain na Vercel + Supabase + Gemini

Em cerca de 5 minutos você coloca o **rebrain** no ar na web (acessível no PC e no celular), 100% gratuito nos planos Free, com login pessoal, banco Postgres, storage de áudios e transcrição + melhoria de cadernos com Gemini.

---

## Passo 1 — Criar o banco & login no Supabase (Grátis)

1. Acesse [supabase.com](https://supabase.com) e crie um novo projeto (ex.: `rebrain`).
2. No menu lateral do projeto, abra **SQL Editor** → clique em **New query**.
3. Copie todo o conteúdo do arquivo `supabase/schema.sql` deste repositório, cole no editor e clique em **Run**.
   - Isso cria automaticamente a tabela `rebrain_states` (com proteção RLS para só você ver seus dados) e o bucket privado `rebrain-audio` para suas gravações de voz.
4. No menu lateral, vá em **Project Settings → API** (ou **Data API**) e copie dois valores:
   - **Project URL** (`https://xxxxx.supabase.co`) → será sua `SUPABASE_URL`
   - **anon public key** (`eyJhbGci...`) → será sua `SUPABASE_ANON_KEY`
5. *(Opcional — Login com Google):* em **Authentication → Providers → Google**, ative o provedor e, em **Authentication → URL Configuration**, adicione a URL final da sua Vercel em **Site URL** e **Redirect URLs** (ex.: `https://re-brain-xxx.vercel.app`). O login por **E-mail e Senha** já funciona imediatamente!

---

## Passo 2 — Gerar sua chave gratuita do Google Gemini

1. Acesse [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Clique em **Create API key** e copie a chave (`AIza...`) → será sua `GEMINI_API_KEY`.
   - Esta única chave faz tanto a **transcrição de voz (PT / EN / FR)** quanto o botão **Melhorar caderno com IA** na versão web!

---

## Passo 3 — Publicar na Vercel (Deploy automático pelo GitHub)

1. Acesse [vercel.com](https://vercel.com) → **Add New… → Project**.
2. Importe o repositório **`h3lp3rd3v-dot/RE-BRAIN`**.
3. Framework Preset: deixe **Other** (sem comando de build necessário — o `vercel.json` já roteia tudo automaticamente).
4. Abra **Environment Variables** e adicione estas **3 variáveis**:
   - `SUPABASE_URL` = *(URL do Passo 1)*
   - `SUPABASE_ANON_KEY` = *(chave anon do Passo 1)*
   - `GEMINI_API_KEY` = *(chave do Passo 2)*
   - *(Opcional)* `GEMINI_MODEL` = `gemini-2.5-flash`
5. Clique em **Deploy**!

Pronto! Sempre que fizermos `git push` neste repositório, a Vercel atualiza sua versão web automaticamente — e você continua podendo rodar localmente com `iniciar_rebrain.bat` (`faster-whisper`) quando quiser usar offline no PC.
