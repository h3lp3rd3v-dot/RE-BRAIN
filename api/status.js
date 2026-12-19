module.exports = function handler(req, res) {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const supabaseAnonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  const envModel = (process.env.GEMINI_MODEL || "").trim();
  const geminiModel = envModel && envModel !== "gemini-2.5-flash" ? envModel : "gemini-2.5-flash-lite";
  const posthogKey = (process.env.POSTHOG_KEY || process.env.NEXT_PUBLIC_POSTHOG_KEY || "").trim();
  const posthogHost = (process.env.POSTHOG_HOST || process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com").trim();
  const googleRefreshConfigured = Boolean((process.env.GOOGLE_CLIENT_ID || "").trim() && (process.env.GOOGLE_CLIENT_SECRET || "").trim());
  const resendConfigured = Boolean((process.env.RESEND_API_KEY || "").trim());
  const githubBugIssueConfigured = Boolean((process.env.GITHUB_TOKEN || "").trim());

  res.status(200).json({
    ok: true,
    mode: "vercel",
    fasterWhisperAvailable: false,
    geminiConfigured: Boolean(geminiKey),
    geminiModel,
    supabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
    supabaseUrl: supabaseUrl || "",
    supabaseAnonKey: supabaseAnonKey || "",
    posthogKey,
    posthogHost,
    integrations: {
      supabase: Boolean(supabaseUrl && supabaseAnonKey),
      gemini: Boolean(geminiKey),
      googleRefresh: googleRefreshConfigured,
      resendEmail: resendConfigured,
      githubAutoIssue: githubBugIssueConfigured,
      posthog: Boolean(posthogKey)
    },
    settings: {
      llmProvider: geminiKey ? "gemini" : "local",
      geminiModel,
      hasGeminiKey: Boolean(geminiKey)
    }
  });
};
