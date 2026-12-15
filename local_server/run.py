import json
import os
import re
import shutil
import time
import uuid
from datetime import datetime
from pathlib import Path

from flask import Flask, jsonify, request, send_file, send_from_directory

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
AUDIO_DIR = DATA_DIR / "audio"
IMAGES_DIR = DATA_DIR / "images"
NOTEBOOKS_MD_DIR = DATA_DIR / "notebooks"
STATE_FILE = DATA_DIR / "rebrain_data.json"
SETTINGS_FILE = DATA_DIR / "settings.json"

# Carrega .env local (se o usuário criar um) sem precisar de python-dotenv
_env_file = BASE_DIR / ".env"
if _env_file.exists():
    for _line in _env_file.read_text(encoding="utf-8").splitlines():
        _line = _line.strip()
        if _line and not _line.startswith("#") and "=" in _line:
            _k, _v = _line.split("=", 1)
            os.environ.setdefault(_k.strip(), _v.strip().strip('"').strip("'"))

for d in (DATA_DIR, AUDIO_DIR, IMAGES_DIR, NOTEBOOKS_MD_DIR):
    d.mkdir(parents=True, exist_ok=True)

app = Flask(__name__, static_folder=str(BASE_DIR / "static"), static_url_path="/static")

# Lazy-loaded Whisper model cache: {(model_size, compute_type): WhisperModel}
_WHISPER_CACHE = {}


def _has_faster_whisper() -> bool:
    try:
        import faster_whisper  # noqa: F401
        return True
    except Exception:
        return False


def _load_settings() -> dict:
    defaults = {
        "whisperModel": "small",
        "whisperLanguage": "pt",
        "llmProvider": "local",  # local | gemini | openai | ollama
        "geminiApiKey": "",
        "geminiModel": "gemini-3.5-flash-lite",
        "openaiApiKey": "",
        "openaiModel": "gpt-4o-mini",
        "ollamaUrl": "http://localhost:11434",
        "ollamaModel": "llama3.2",
        "driveSyncFolder": "",
    }
    if SETTINGS_FILE.exists():
        try:
            saved = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
            defaults.update(saved)
        except Exception:
            pass
    return defaults


def _save_settings(data: dict) -> dict:
    current = _load_settings()
    current.update(data)
    SETTINGS_FILE.write_text(json.dumps(current, ensure_ascii=False, indent=2), encoding="utf-8")
    return current


def _slugify(text: str) -> str:
    text = text.strip().lower()
    text = re.sub(r"[^\w\s-]", "", text, flags=re.UNICODE)
    text = re.sub(r"[\s_-]+", "-", text)
    return text[:60] or "caderno"


def _export_notebooks_to_markdown(state: dict, target_dir: Path) -> int:
    """Exports every notebook to a clean Markdown file for easy reading & Google Drive sync."""
    target_dir.mkdir(parents=True, exist_ok=True)
    notebooks = state.get("notebooks", [])
    count = 0
    for nb in notebooks:
        title = nb.get("title", "Sem título")
        category = nb.get("category", "Geral")
        nb_type = nb.get("type", "tema")
        status = nb.get("status", "em-estudo")
        updated = nb.get("updatedAt", "")
        notes = nb.get("notes", "")
        ai_summary = nb.get("aiSummary", "")
        links = nb.get("links", [])
        recordings = nb.get("recordings", [])

        type_label = {"idioma": "Idioma", "leitura": "Leitura de Livro"}.get(nb_type, "Tema de Estudo")
        lines = [
            f"# {title}",
            "",
            f"- **Categoria:** {category}",
            f"- **Tipo:** {type_label}",
            f"- **Status:** {status}",
            f"- **Atualizado em:** {updated}",
            "",
        ]
        if ai_summary:
            lines.extend(["## Síntese Estruturada (IA)", "", ai_summary, ""])
        if notes:
            lines.extend(["## Minhas Anotações", "", notes, ""])
        if links:
            lines.append("## Links de Estudo")
            lines.append("")
            for lnk in links:
                l_title = lnk.get("title") or lnk.get("url", "")
                l_url = lnk.get("url", "")
                l_kind = lnk.get("kind", "Artigo")
                l_note = lnk.get("note", "")
                extra = f" — {l_note}" if l_note else ""
                lines.append(f"- [{l_title}]({l_url}) *({l_kind})*{extra}")
            lines.append("")
        if recordings:
            lines.append("## Gravações & Transcrições")
            lines.append("")
            for rec in recordings:
                r_date = rec.get("createdAt", "")
                r_dur = rec.get("durationLabel", "")
                r_text = rec.get("transcript", "")
                lines.append(f"### Gravação ({r_date} · {r_dur})")
                lines.append("")
                lines.append(r_text or "_(sem transcrição)_")
                lines.append("")

        filename = f"{_slugify(category)}_{_slugify(title)}_{nb.get('id', 'nb')[:6]}.md"
        (target_dir / filename).write_text("\n".join(lines), encoding="utf-8")
        count += 1
    return count


def _sync_to_drive_folder(state: dict, settings: dict) -> dict:
    folder_str = (settings.get("driveSyncFolder") or "").strip()
    if not folder_str:
        return {"synced": False, "reason": "Nenhuma pasta do Google Drive configurada."}
    try:
        dest = Path(folder_str)
        dest.mkdir(parents=True, exist_ok=True)
        (dest / "rebrain_data.json").write_text(
            json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        md_count = _export_notebooks_to_markdown(state, dest / "cadernos_markdown")
        return {
            "synced": True,
            "destination": str(dest),
            "notebooksExported": md_count,
            "timestamp": datetime.now().isoformat(timespec="seconds"),
        }
    except Exception as exc:
        return {"synced": False, "reason": str(exc)}


@app.route("/")
def serve_index():
    return send_file(BASE_DIR / "index.html")


@app.route("/manifest.json")
def serve_manifest():
    return send_file(BASE_DIR / "manifest.json", mimetype="application/manifest+json")


@app.route("/sw.js")
def serve_sw():
    return send_file(BASE_DIR / "sw.js", mimetype="application/javascript")


@app.route("/api/status", methods=["GET"])
def api_status():
    settings = _load_settings()
    masked = dict(settings)
    masked["hasGeminiKey"] = bool(settings.get("geminiApiKey"))
    masked["hasOpenaiKey"] = bool(settings.get("openaiApiKey"))
    masked["geminiApiKey"] = ""
    masked["openaiApiKey"] = ""
    return jsonify(
        {
            "ok": True,
            "fasterWhisperAvailable": _has_faster_whisper(),
            "dataDir": str(DATA_DIR),
            "settings": masked,
        }
    )


@app.route("/api/settings", methods=["GET", "POST"])
def api_settings():
    if request.method == "GET":
        s = _load_settings()
        safe = dict(s)
        safe["hasGeminiKey"] = bool(s.get("geminiApiKey"))
        safe["hasOpenaiKey"] = bool(s.get("openaiApiKey"))
        safe["geminiApiKey"] = ""
        safe["openaiApiKey"] = ""
        return jsonify(safe)

    payload = request.get_json(silent=True) or {}
    # Preserve existing keys if user sends empty string unless explicitly cleared
    existing = _load_settings()
    if payload.get("geminiApiKey") == "" and not payload.get("clearGeminiKey"):
        payload.pop("geminiApiKey", None)
    if payload.get("openaiApiKey") == "" and not payload.get("clearOpenaiKey"):
        payload.pop("openaiApiKey", None)
    payload.pop("clearGeminiKey", None)
    payload.pop("clearOpenaiKey", None)

    updated = _save_settings(payload)
    safe = dict(updated)
    safe["hasGeminiKey"] = bool(updated.get("geminiApiKey"))
    safe["hasOpenaiKey"] = bool(updated.get("openaiApiKey"))
    safe["geminiApiKey"] = ""
    safe["openaiApiKey"] = ""
    return jsonify({"ok": True, "settings": safe})


@app.route("/api/state", methods=["GET", "POST"])
def api_state():
    if request.method == "GET":
        if STATE_FILE.exists():
            try:
                data = json.loads(STATE_FILE.read_text(encoding="utf-8"))
                return jsonify({"exists": True, "state": data})
            except Exception as exc:
                return jsonify({"exists": False, "error": str(exc)}), 500
        return jsonify({"exists": False, "state": None})

    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"ok": False, "error": "Estado inválido"}), 400

    STATE_FILE.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    md_count = _export_notebooks_to_markdown(payload, NOTEBOOKS_MD_DIR)
    settings = _load_settings()
    drive_result = _sync_to_drive_folder(payload, settings) if settings.get("driveSyncFolder") else None
    return jsonify(
        {
            "ok": True,
            "savedAt": datetime.now().isoformat(timespec="seconds"),
            "markdownCount": md_count,
            "driveSync": drive_result,
        }
    )


@app.route("/api/sync-drive", methods=["POST"])
def api_sync_drive():
    settings = _load_settings()
    payload = request.get_json(silent=True) or {}
    if payload.get("driveSyncFolder") is not None:
        settings = _save_settings({"driveSyncFolder": payload["driveSyncFolder"]})
    state = {}
    if STATE_FILE.exists():
        state = json.loads(STATE_FILE.read_text(encoding="utf-8"))
    result = _sync_to_drive_folder(state, settings)
    return jsonify(result)


@app.route("/api/audio/<path:filename>", methods=["GET"])
def api_audio(filename):
    return send_from_directory(AUDIO_DIR, filename)


@app.route("/api/images/<path:filename>", methods=["GET"])
def api_images(filename):
    return send_from_directory(IMAGES_DIR, filename)


@app.route("/api/upload-image", methods=["POST"])
def api_upload_image():
    if "image" not in request.files:
        return jsonify({"ok": False, "error": "Nenhuma imagem enviada."}), 400
    img = request.files["image"]
    ext = Path(img.filename or "img.jpg").suffix.lower()
    if ext not in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
        ext = ".jpg"
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    fname = f"img_{stamp}_{uuid.uuid4().hex[:6]}{ext}"
    img.save(IMAGES_DIR / fname)
    return jsonify({"ok": True, "url": f"/api/images/{fname}", "filename": fname})


@app.route("/api/upload-audio", methods=["POST"])
def api_upload_audio():
    if "audio" not in request.files:
        return jsonify({"ok": False, "error": "Nenhum arquivo de áudio enviado."}), 400
    audio_file = request.files["audio"]
    ext = Path(audio_file.filename or "gravacao.webm").suffix.lower()
    if ext not in (".webm", ".m4a", ".mp4", ".ogg", ".wav", ".mp3"):
        ext = ".webm"
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    fname = f"hobby_{stamp}_{uuid.uuid4().hex[:6]}{ext}"
    audio_file.save(AUDIO_DIR / fname)
    return jsonify({"ok": True, "audioUrl": f"/api/audio/{fname}", "filename": fname})


def _get_whisper_model(model_size: str):
    from faster_whisper import WhisperModel

    key = (model_size, "int8")
    if key not in _WHISPER_CACHE:
        _WHISPER_CACHE[key] = WhisperModel(model_size, device="cpu", compute_type="int8")
    return _WHISPER_CACHE[key]


@app.route("/api/transcribe", methods=["POST"])
def api_transcribe():
    if "audio" not in request.files:
        return jsonify({"ok": False, "error": "Nenhum arquivo de áudio enviado."}), 400

    audio_file = request.files["audio"]
    ext = Path(audio_file.filename or "gravacao.webm").suffix or ".webm"
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    fname = f"voz_{stamp}_{uuid.uuid4().hex[:6]}{ext}"
    saved_path = AUDIO_DIR / fname
    audio_file.save(saved_path)

    settings = _load_settings()
    lang = (request.form.get("language") or settings.get("whisperLanguage") or "pt").strip()
    model_size = (request.form.get("model") or settings.get("whisperModel") or "small").strip()

    if not _has_faster_whisper():
        return (
            jsonify(
                {
                    "ok": False,
                    "audioUrl": f"/api/audio/{fname}",
                    "audioFile": fname,
                    "fasterWhisperMissing": True,
                    "error": (
                        "Pacote 'faster-whisper' não encontrado neste ambiente Python. "
                        "O áudio foi salvo, mas execute 'pip install faster-whisper' para transcrição local."
                    ),
                }
            ),
            503,
        )

    try:
        t0 = time.time()
        model = _get_whisper_model(model_size)
        language_arg = None if lang in ("", "auto") else lang
        segments, info = model.transcribe(
            str(saved_path),
            language=language_arg,
            vad_filter=True,
            beam_size=5,
        )
        parts = [seg.text.strip() for seg in segments if seg.text.strip()]
        transcript = " ".join(parts).strip()
        elapsed = round(time.time() - t0, 2)
        return jsonify(
            {
                "ok": True,
                "transcript": transcript,
                "language": getattr(info, "language", lang),
                "duration": round(getattr(info, "duration", 0.0), 1),
                "processingSeconds": elapsed,
                "model": model_size,
                "audioUrl": f"/api/audio/{fname}",
                "audioFile": fname,
            }
        )
    except Exception as exc:
        return (
            jsonify(
                {
                    "ok": False,
                    "audioUrl": f"/api/audio/{fname}",
                    "audioFile": fname,
                    "error": f"Erro ao transcrever áudio: {exc}",
                }
            ),
            500,
        )


def _smart_local_enhance(transcript: str, topic: str, category: str, mode: str) -> dict:
    """Offline zero-key structured formatter so notebook enhancement always works immediately."""
    cleaned = re.sub(r"\s+", " ", transcript).strip()
    # Remove common Portuguese spoken filler hesitations gently
    cleaned = re.sub(r"\b(éé+|hã+|tipo assim|né\?|então assim)\b", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s+([,.;!?])", r"\1", cleaned)
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip()
    if cleaned and cleaned[0].islower():
        cleaned = cleaned[0].upper() + cleaned[1:]
    if cleaned and cleaned[-1] not in ".!?":
        cleaned += "."

    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", cleaned) if len(s.strip()) > 12]
    bullets = sentences[:5] if sentences else [cleaned] if cleaned else ["Registre suas ideias principais aqui."]

    if mode == "idioma":
        summary_md = (
            f"### Prática de Idioma — {topic}\n\n"
            f"**Transcrição revisada:**\n{cleaned}\n\n"
            f"**Pontos praticados:**\n"
            + "\n".join(f"- {b}" for b in bullets)
            + "\n\n**Sugestão de revisão:**\n"
            "- Releia em voz alta prestando atenção à entonação e conectivos.\n"
            "- Destaque 3 palavras ou expressões novas desta fala para revisar amanhã.\n"
        )
    else:
        summary_md = (
            f"### Síntese — {topic} ({category})\n\n"
            f"**Explicação revisada (sua voz):**\n{cleaned}\n\n"
            f"**Pontos-chave capturados:**\n"
            + "\n".join(f"- {b}" for b in bullets)
            + "\n\n**Para aprofundar na próxima sessão:**\n"
            f"- Qual a conexão histórica ou conceitual mais forte dentro de *{topic}*?\n"
            "- Que exemplo concreto ou fonte primária reforça o que você explicou?\n"
        )

    return {
        "ok": True,
        "provider": "Organizador Local (offline)",
        "cleanedTranscript": cleaned,
        "structuredNotebook": summary_md,
    }


@app.route("/api/enhance", methods=["POST"])
def api_enhance():
    import requests as http_requests

    payload = request.get_json(silent=True) or {}
    transcript = (payload.get("transcript") or "").strip()
    topic = (payload.get("topic") or "Estudo livre").strip()
    category = (payload.get("category") or "Geral").strip()
    mode = (payload.get("mode") or "tema").strip()

    if not transcript:
        return jsonify({"ok": False, "error": "Envie uma transcrição ou anotação para aprimorar."}), 400

    settings = _load_settings()
    provider = settings.get("llmProvider", "local")

    if mode == "idioma":
        prompt = (
            f"Você é um tutor gentil e objetivo de idiomas dentro de um caderno pessoal chamado rebrain.\n"
            f"Tema da prática: {topic} ({category}).\n"
            f"Transcrição bruta da fala do estudante:\n\"\"\"\n{transcript}\n\"\"\"\n\n"
            "Responda em Markdown limpo e conciso (sem exageros), com exatamente estas seções:\n"
            "### Transcrição Polida\n(corrija pontuação e fluidez preservando o idioma falado)\n\n"
            "### Sugestões de Naturalidade & Gramática\n(3 a 5 ajustes gentis e práticos)\n\n"
            "### Vocabulário & Expressões Úteis\n(lista de termos interessantes ligados ao que foi falado)\n"
        )
    else:
        prompt = (
            f"Você é um assistente editorial de estudos cognitivos no caderno pessoal rebrain.\n"
            f"Assunto estudado: {topic} | Área: {category}.\n"
            f"Transcrição bruta de voz do que o estudante explicou após estudar:\n\"\"\"\n{transcript}\n\"\"\"\n\n"
            "Melhore a clareza preservando fielmente o raciocínio do estudante (não invente que ele disse algo que não disse). "
            "Responda em português (pt-BR) em Markdown limpo, calmo e bem organizado com estas seções:\n"
            "### Transcrição Revisada\n(texto corrido com pontuação, parágrafos e fluidez natural)\n\n"
            "### Pontos-Chave Aprendidos\n(3 a 6 tópicos objetivos)\n\n"
            "### Conceitos & Conexões\n(termos centrais mencionados e conexões relevantes com a área)\n\n"
            "### Perguntas para Aprofundar\n(2 a 3 perguntas instigantes para uma próxima sessão)\n"
        )

    try:
        if provider == "gemini" and settings.get("geminiApiKey"):
            model = settings.get("geminiModel") or "gemini-3.5-flash-lite"
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
                f"?key={settings['geminiApiKey']}"
            )
            resp = http_requests.post(
                url,
                json={"contents": [{"parts": [{"text": prompt}]}]},
                timeout=45,
            )
            resp.raise_for_status()
            data = resp.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
            return jsonify(
                {
                    "ok": True,
                    "provider": f"Gemini ({model})",
                    "cleanedTranscript": transcript,
                    "structuredNotebook": text,
                }
            )

        if provider == "openai" and settings.get("openaiApiKey"):
            model = settings.get("openaiModel") or "gpt-4o-mini"
            resp = http_requests.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings['openaiApiKey']}"},
                json={
                    "model": model,
                    "messages": [
                        {"role": "system", "content": "Você organiza notas de estudo e transcrições com clareza e calma."},
                        {"role": "user", "content": prompt},
                    ],
                    "temperature": 0.4,
                },
                timeout=45,
            )
            resp.raise_for_status()
            text = resp.json()["choices"][0]["message"]["content"].strip()
            return jsonify(
                {
                    "ok": True,
                    "provider": f"OpenAI ({model})",
                    "cleanedTranscript": transcript,
                    "structuredNotebook": text,
                }
            )

        if provider == "ollama":
            base = (settings.get("ollamaUrl") or "http://localhost:11434").rstrip("/")
            model = settings.get("ollamaModel") or "llama3.2"
            resp = http_requests.post(
                f"{base}/api/generate",
                json={"model": model, "prompt": prompt, "stream": False},
                timeout=90,
            )
            resp.raise_for_status()
            text = resp.json().get("response", "").strip()
            return jsonify(
                {
                    "ok": True,
                    "provider": f"Ollama ({model})",
                    "cleanedTranscript": transcript,
                    "structuredNotebook": text,
                }
            )
    except Exception as exc:
        fallback = _smart_local_enhance(transcript, topic, category, mode)
        fallback["warning"] = f"Não foi possível chamar {provider} ({exc}). Aplicado organizador local."
        return jsonify(fallback)

    return jsonify(_smart_local_enhance(transcript, topic, category, mode))


@app.route("/api/evaluate-speech", methods=["POST"])
def api_evaluate_speech():
    import base64
    import requests as http_requests

    if "audio" not in request.files:
        return jsonify({"ok": False, "error": "Nenhum arquivo de áudio enviado."}), 400

    audio_file = request.files["audio"]
    ext = Path(audio_file.filename or "fala.webm").suffix or ".webm"
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    fname = f"oral_{stamp}_{uuid.uuid4().hex[:6]}{ext}"
    saved_path = AUDIO_DIR / fname
    audio_file.save(saved_path)

    language_name = (request.form.get("languageName") or "Inglês").strip()
    lang_code = (request.form.get("languageCode") or "en").strip()
    level = (request.form.get("level") or "B1").strip()
    prompt_topic = (request.form.get("prompt") or "").strip()
    raw_mime = (request.form.get("mimeType") or "audio/webm").split(";")[0].strip() or "audio/webm"

    settings = _load_settings()
    gemini_key = (settings.get("geminiApiKey") or os.environ.get("GEMINI_API_KEY") or "").strip()

    # 1. Best path: Gemini multimodal listens directly to the audio (pronunciation + intonation!)
    if gemini_key:
        model = settings.get("geminiModel") or "gemini-3.5-flash-lite"
        audio_b64 = base64.b64encode(saved_path.read_bytes()).decode("ascii")
        instruction = (
            f"Você é um(a) avaliador(a) acolhedor(a) e preciso(a) de {language_name} (nível declarado: {level}).\n"
            + (f'Tema proposto: "{prompt_topic}".\n' if prompt_topic else "")
            + "OUÇA o áudio e responda ESTRITAMENTE em JSON válido com esta estrutura:\n"
            + "{\n"
            + f'  "transcript": "transcrição fiel em {language_name}",\n'
            + '  "scores": {"pronuncia": 0, "entonacao": 0, "vocabulario": 0, "acuracia": 0, "fluencia": 0},\n'
            + '  "estimatedCefr": "A1|A2|B1|B2|C1|C2",\n'
            + '  "feedback": {"pronuncia": "...", "entonacao": "...", "vocabulario": "...", "acuracia": "...", "fluencia": "..."},\n'
            + f'  "naturalVersion": "versão fluente e natural em {language_name}",\n'
            + '  "strengths": ["ponto forte 1", "ponto forte 2"],\n'
            + '  "nextTips": ["dica 1", "dica 2", "dica 3"]\n'
            + "}\n"
            + "Notas de 0 a 10 (inteiros). Comentários sempre em português (pt-BR)."
        )
        try:
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
                f"?key={gemini_key}"
            )
            resp = http_requests.post(
                url,
                json={
                    "contents": [
                        {
                            "parts": [
                                {"text": instruction},
                                {"inline_data": {"mime_type": raw_mime, "data": audio_b64}},
                            ]
                        }
                    ],
                    "generationConfig": {"responseMimeType": "application/json", "temperature": 0.3},
                },
                timeout=60,
            )
            resp.raise_for_status()
            data = resp.json()
            raw_text = "".join(
                p.get("text", "") for p in data["candidates"][0]["content"]["parts"]
            ).strip()
            cleaned_json = re.sub(r"^```json\s*|\s*```$", "", raw_text, flags=re.IGNORECASE).strip()
            evaluation = json.loads(cleaned_json)
            return jsonify(
                {
                    "ok": True,
                    "provider": f"Gemini Áudio ({model})",
                    "audioAnalyzed": True,
                    "audioUrl": f"/api/audio/{fname}",
                    "evaluation": evaluation,
                }
            )
        except Exception as exc:
            # Fall through to local whisper fallback below
            gemini_err = str(exc)
    else:
        gemini_err = None

    # 2. Local offline fallback using faster-whisper + heuristic / text-LLM evaluation
    transcript = ""
    duration_sec = 0.0
    if _has_faster_whisper():
        try:
            model_size = settings.get("whisperModel") or "small"
            w_model = _get_whisper_model(model_size)
            language_arg = None if lang_code in ("", "auto") else lang_code
            segments, info = w_model.transcribe(str(saved_path), language=language_arg, vad_filter=True)
            transcript = " ".join(seg.text.strip() for seg in segments if seg.text.strip()).strip()
            duration_sec = float(getattr(info, "duration", 0.0) or 0.0)
        except Exception as exc:
            return jsonify({"ok": False, "error": f"Erro ao transcrever localmente: {exc}"}), 500

    words = [w for w in re.findall(r"\b[\w']+\b", transcript) if len(w) > 1]
    unique_ratio = len(set(w.lower() for w in words)) / max(1, len(words))
    wpm = round((len(words) / max(0.1, duration_sec / 60.0))) if duration_sec > 0 else 0
    vocab_score = min(9, max(4, int(round(unique_ratio * 10)))) if words else 0
    fluency_score = min(9, max(4, 7 if 80 <= wpm <= 165 else 6)) if words else 0

    note_audio = (
        "Configure sua chave gratuita do Google Gemini em Configurações para análise real de som (pronúncia e entonação)."
        if not gemini_err
        else f"Gemini indisponível ({gemini_err}); aplicado modo local via Whisper."
    )

    evaluation = {
        "transcript": transcript or "(nenhuma fala detectada)",
        "scores": {
            "pronuncia": 7 if words else 0,
            "entonacao": 7 if words else 0,
            "vocabulario": vocab_score,
            "acuracia": 7 if words else 0,
            "fluencia": fluency_score,
        },
        "estimatedCefr": level,
        "feedback": {
            "pronuncia": f"Transcrição local capturou {len(words)} palavras com clareza. {note_audio}",
            "entonacao": f"Ritmo estimado de ~{wpm} palavras/minuto. {note_audio}",
            "vocabulario": f"Diversidade lexical de {int(unique_ratio * 100)}% ({len(set(w.lower() for w in words))} palavras únicas).",
            "acuracia": "Revise a transcrição acima em busca de concordâncias verbais e conectivos.",
            "fluencia": "Ótimo passo praticar em voz alta! Tente manter frases contínuas sem traduzir palavra por palavra.",
        },
        "naturalVersion": transcript or "",
        "strengths": [
            f"Prática ativa de fala em {language_name} ({len(words)} palavras).",
            "Áudio salvo para você reouvir sua própria pronúncia e comparar sua evolução.",
        ],
        "nextTips": [
            "Reouça sua gravação acompanhando a transcrição para notar ritmo e sílabas tônicas.",
            "Configure a chave gratuita do Gemini em Configurações para análise detalhada de pronúncia e entonação direto do áudio.",
            "Escolha 3 palavras novas relacionadas ao tema e grave novamente amanhã.",
        ],
    }

    return jsonify(
        {
            "ok": True,
            "provider": "Whisper Local (configure Gemini p/ áudio completo)",
            "audioAnalyzed": False,
            "audioUrl": f"/api/audio/{fname}",
            "evaluation": evaluation,
        }
    )


@app.route("/api/export/json", methods=["GET"])
def api_export_json():
    if not STATE_FILE.exists():
        return jsonify({"error": "Nenhum dado salvo ainda."}), 404
    return send_file(
        STATE_FILE,
        as_attachment=True,
        download_name=f"rebrain_backup_{datetime.now().strftime('%Y%m%d')}.json",
    )


if __name__ == "__main__":
    port = int(os.environ.get("REBRAIN_PORT", "5050"))
    print(f"\n  rebrain rodando em http://127.0.0.1:{port}\n")
    app.run(host="127.0.0.1", port=port, debug=False)
