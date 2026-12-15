module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const clientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) {
    return res.status(200).json({
      ok: false,
      configured: false,
      error: "GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET não configurados na Vercel."
    });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const refreshToken = (body.refresh_token || "").trim();
    if (!refreshToken) {
      return res.status(400).json({ ok: false, configured: true, error: "refresh_token ausente." });
    }

    const params = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token"
    });

    const resp = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString()
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.access_token) {
      return res.status(200).json({
        ok: false,
        configured: true,
        error: data.error_description || data.error || `HTTP ${resp.status}`
      });
    }

    return res.status(200).json({
      ok: true,
      configured: true,
      access_token: data.access_token,
      expires_in: Number(data.expires_in) || 3500
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      configured: true,
      error: (err && err.message) || "Erro ao renovar token Google"
    });
  }
};
