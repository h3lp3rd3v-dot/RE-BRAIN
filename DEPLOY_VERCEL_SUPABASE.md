# Guia Rápido: Publicar o rebrain na Vercel + Supabase + Gemini

Em cerca de 5 minutos você coloca o **rebrain** no ar na web (acessível no PC e no celular), 100% gratuito nos planos Free, com login pessoal, banco Postgres, storage privado de áudios/imagens e transcrição + avaliação oral com Gemini.

---

## Passo 1 — Configurar o Supabase (Banco Postgres + Login + Storage 1 GB)

1. Acesse [supabase.com/dashboard](https://supabase.com/dashboard) e crie um novo projeto gratuito (ex.: `rebrain`).
2. No menu lateral esquerdo, abra **SQL Editor** → **New query**.
3. Copie todo o conteúdo do arquivo `supabase/schema.sql` deste repositório, cole no editor e clique em **Run**.
   - Isso cria:
     - Tabela `rebrain_states` (com Row Level Security: só a sua conta logada acessa seus dados);
     - Bucket privado `rebrain-audio` (gravações de voz);
     - Bucket privado `rebrain-media` (imagens nos cadernos e capas de livros).
4. Copie suas 2 chaves do Supabase (duas formas fáceis):
   - **Atalho rápido:** clique no botão **`Connect`** no topo da tela → aba **`App Frameworks`** (ou **`API`**).
   - **Ou pelo menu de engrenagem (`Project Settings`):**
     - **Project Settings → Data API** → copie **Project URL** (`https://xxxxx.supabase.co`) → **`SUPABASE_URL`**
     - **Project Settings → API Keys** → copie a **Publishable key** (`sb_publishable_...`) *ou* na aba **Legacy** a chave **`anon` (`public`)** (`eyJhbGci...`) → **`SUPABASE_ANON_KEY`**
     - *(Nunca use a chave `secret` / `service_role` no frontend.)*
5. *(Opcional — Login com Google):* em **Authentication → Providers → Google**, ative o provedor; depois do deploy na Vercel, adicione a URL do seu site em **Authentication → URL Configuration → Site URL / Redirect URLs**. O login por **E-mail e Senha** já funciona imediatamente!

---

## Passo 2 — Gerar sua chave gratuita do Google Gemini

1. Acesse [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Clique em **Create API key** e copie a chave (`AIza...`) → **`GEMINI_API_KEY`**.
   - Esta única chave alimenta:
     - **Transcrição de voz** (PT / EN / FR);
     - **Avaliação Oral com IA** (pronúncia, entonação, vocabulário, acurácia e fluência ouvindo o áudio);
     - **Melhorar caderno com IA**.

---

## Passo 3 — Publicar na Vercel (Deploy automático pelo GitHub)

1. Acesse [vercel.com](https://vercel.com) → **Add New… → Project**.
2. Importe o repositório **`h3lp3rd3v-dot/RE-BRAIN`**.
3. Deixe **Framework Preset: Other** (o `vercel.json` já cuida das rotas `/api/*`).
4. Clique em **Environment Variables** e adicione estas **3 variáveis**:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`
   - *(Opcional)* `GEMINI_MODEL` = `gemini-2.5-flash`
5. Clique em **Deploy**!
   - *(Se já tiver feito deploy antes de adicionar as variáveis, basta ir em **Settings → Environment Variables**, salvá-las e depois clicar em **Deployments → ... → Redeploy**.)*

---

## Expansão Futura: Cloudflare R2 (10 GB grátis + tráfego ilimitado)

O upload de mídia em `static/app.js` já está centralizado na função `uploadMediaImage(...)` (usando o bucket `rebrain-media` do Supabase Storage hoje). Quando você quiser expandir de **1 GB** para **10 GB** (por exemplo, para muitos PDFs, fotos em alta resolução ou horas de áudio):
1. Crie um bucket no **Cloudflare R2** e gere uma API Token S3 (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`).
2. Adicione uma rota `/api/upload-r2.js` na Vercel e aponte `uploadMediaImage(...)` para ela — mantendo **Supabase** para Login + Banco Postgres sem perder nenhum dado existente.
