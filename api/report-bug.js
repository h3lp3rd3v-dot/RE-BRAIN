async function verifySupabaseUser(req) {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const supabaseAnonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  if (!supabaseUrl || !supabaseAnonKey) {
    return { ok: true, user: null };
  }
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) {
    return { ok: false, error: "Autenticação necessária." };
  }
  try {
    const resp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: auth
      }
    });
    if (!resp.ok) return { ok: false, error: "Sessão expirada." };
    const user = await resp.json().catch(() => null);
    return { ok: true, user };
  } catch {
    return { ok: false, error: "Falha ao validar sessão." };
  }
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Método não permitido." });
  }

  const authCheck = await verifySupabaseUser(req);
  if (!authCheck.ok) {
    return res.status(401).json({ ok: false, error: authCheck.error });
  }

  let body = {};
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  } catch {
    body = {};
  }

  const reporterName = String(body.reporterName || "Usuário").trim().slice(0, 120);
  const reporterEmail = String(body.reporterEmail || (authCheck.user && authCheck.user.email) || "").trim().slice(0, 160);
  const screen = String(body.screen || "Geral").trim().slice(0, 120);
  const description = String(body.description || "").trim().slice(0, 4000);
  const suggestion = String(body.suggestion || "").trim().slice(0, 2000);
  const hasScreenshot = Boolean(body.screenshotUrl);
  const screenshotUrl = String(body.screenshotUrl || "");
  const timestamp = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });

  if (!description) {
    return res.status(400).json({ ok: false, error: "Descrição do relato é obrigatória." });
  }

  let emailSent = false;
  let githubIssueUrl = "";
  let githubIssueNumber = null;

  // 1. Optional Automatic Email via Resend (RESEND_API_KEY + BUG_REPORT_EMAIL)
  const resendApiKey = (process.env.RESEND_API_KEY || "").trim();
  const targetEmail = (process.env.BUG_REPORT_EMAIL || "h3lp3r.d3v@gmail.com").trim();
  const fromEmail = (process.env.RESEND_FROM || "Re-Brain <onboarding@resend.dev>").trim();

  if (resendApiKey && targetEmail) {
    try {
      const screenshotBlock =
        hasScreenshot && screenshotUrl.startsWith("http")
          ? `<p style="margin-top:12px;"><strong>Print anexado:</strong><br><img src="${escapeHtml(screenshotUrl)}" alt="Print do bug" style="max-width:100%;border-radius:8px;border:1px solid #eee;margin-top:6px;"></p>`
          : hasScreenshot
          ? `<p style="margin-top:12px;color:#666;"><em>📎 Este relato contém um print salvo no painel de Bugs do Re-Brain.</em></p>`
          : "";

      const html = `
        <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;padding:20px;border:1px solid #f1d4e2;border-radius:14px;background:#fff;">
          <h2 style="margin:0 0 8px;color:#9d174d;">🐞 Novo relato de bug — Re-Brain</h2>
          <p style="margin:0 0 16px;color:#6b7280;font-size:13px;">Enviado em ${escapeHtml(timestamp)}</p>
          <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
            <tr><td style="padding:6px 0;color:#6b7280;width:130px;"><strong>Tela:</strong></td><td style="padding:6px 0;">${escapeHtml(screen)}</td></tr>
            <tr><td style="padding:6px 0;color:#6b7280;"><strong>Relator(a):</strong></td><td style="padding:6px 0;">${escapeHtml(reporterName)}${reporterEmail ? ` (${escapeHtml(reporterEmail)})` : ""}</td></tr>
          </table>
          <div style="padding:14px;border-radius:10px;background:#fdf2f8;border:1px solid #fbcfe8;margin-bottom:12px;">
            <strong style="display:block;margin-bottom:6px;color:#831843;">O que aconteceu:</strong>
            <p style="margin:0;white-space:pre-wrap;line-height:1.5;">${escapeHtml(description)}</p>
          </div>
          ${
            suggestion
              ? `<div style="padding:14px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;margin-bottom:12px;">
                  <strong style="display:block;margin-bottom:6px;color:#334155;">Sugestão de melhoria:</strong>
                  <p style="margin:0;white-space:pre-wrap;line-height:1.5;">${escapeHtml(suggestion)}</p>
                </div>`
              : ""
          }
          ${screenshotBlock}
          <p style="margin-top:18px;font-size:12px;color:#94a3b8;">Acompanhe todos os relatos no Painel Admin ou no ícone 🐞 dentro do Re-Brain.</p>
        </div>
      `;

      const mailResp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: fromEmail,
          to: targetEmail.split(",").map((e) => e.trim()).filter(Boolean),
          subject: `[Re-Brain Bug · ${screen}] ${description.slice(0, 60)}`,
          html
        })
      });
      if (mailResp.ok) {
        emailSent = true;
      } else {
        console.warn("Resend non-OK status:", mailResp.status);
      }
    } catch (err) {
      console.warn("Resend bug email error:", err && err.message);
    }
  }

  // 2. Optional Automatic GitHub Issue creation (GITHUB_TOKEN + GITHUB_REPO)
  const githubToken = (process.env.GITHUB_TOKEN || "").trim();
  const githubRepo = (process.env.GITHUB_REPO || "h3lp3rd3v-dot/RE-BRAIN").trim();

  if (githubToken && githubRepo.includes("/")) {
    try {
      const shortTitle = description.replace(/\s+/g, " ").slice(0, 72);
      const issueTitle = `[Bug · ${screen}] ${shortTitle}${description.length > 72 ? "..." : ""}`;
      const issueBody = [
        `### 🐞 Relato enviado pelo app Re-Brain`,
        ``,
        `- **Tela:** ${screen}`,
        `- **Relator(a):** ${reporterName}${reporterEmail ? ` (${reporterEmail})` : ""}`,
        `- **Data/Hora:** ${timestamp}`,
        ``,
        `#### O que aconteceu`,
        description,
        suggestion ? `\n#### Sugestão de melhoria\n${suggestion}` : "",
        hasScreenshot
          ? screenshotUrl.startsWith("http")
            ? `\n#### Print anexado\n![Print do bug](${screenshotUrl})`
            : `\n> 📎 Este relato possui um print anexado na tabela \`rebrain_bug_reports\` / Painel 🐞 do app.`
          : ""
      ]
        .filter(Boolean)
        .join("\n");

      const ghResp = await fetch(`https://api.github.com/repos/${githubRepo}/issues`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${githubToken}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "re-brain-bug-reporter",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          title: issueTitle,
          body: issueBody,
          labels: ["bug"]
        })
      });
      if (ghResp.ok) {
        const created = await ghResp.json();
        githubIssueUrl = created.html_url || "";
        githubIssueNumber = created.number || null;
      } else {
        console.warn("GitHub auto-issue non-OK status:", ghResp.status);
      }
    } catch (err) {
      console.warn("GitHub auto-issue error:", err && err.message);
    }
  }

  return res.status(200).json({
    ok: true,
    emailSent,
    githubIssueUrl,
    githubIssueNumber
  });
};
