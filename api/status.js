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
  const geminiModel = envModel && envModel !== "gemini-2.5-flash" ? envModel : "gemini-3.5-flash-lite";

  res.status(200).json({
    ok: true,
    mode: "vercel",
    fasterWhisperAvailable: false,
    geminiConfigured: Boolean(geminiKey),
    geminiModel,
    supabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
    supabaseUrl: supabaseUrl || "",
    supabaseAnonKey: supabaseAnonKey || "",
    settings: {
      llmProvider: geminiKey ? "gemini" : "local",
      geminiModel,
      hasGeminiKey: Boolean(geminiKey)
    }
  });
};
