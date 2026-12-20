import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const geminiKey = Deno.env.get("GEMINI_SEARCH_API_KEY") ||
    Deno.env.get("GEMINI_API_KEY") ||
    "";
  if (!supabaseUrl || !supabaseKey || !geminiKey) {
    return new Response(JSON.stringify({ error: "Server configuration missing" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const productName = typeof body?.product_name === "string" ? body.product_name.trim().slice(0, 120) : "";
  const category = typeof body?.category === "string" ? body.category.trim().slice(0, 80) : "";
  const currentPrice = Number(body?.current_price);
  if (!productName || !Number.isFinite(currentPrice) || currentPrice <= 0 || currentPrice > 100000000) {
    return new Response(JSON.stringify({ error: "Invalid comparison request" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const model = Deno.env.get("GEMINI_SEARCH_MODEL") || "gemini-3.5-flash";
  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const prompt = `Türkiye'deki güncel çevrimiçi ürün ilanlarında "${productName}" ${category ? `(${category})` : ""} için en fazla 5 uygun alternatif ara. Sadece kullanıcı fiyatı olan ${currentPrice.toFixed(2)} TRY'den daha düşük, açıkça fiyatı görünen ve doğrudan ürün/ilan bağlantısı bulunan seçenekleri döndür. Kaynak URL'sini uydurma. Kaynak bulunmayan değeri ekleme. Yanıtı sadece JSON nesnesi olarak döndür:\n{"alternatives":[{"name":"string","price":number,"currency":"TRY","source_url":"https://...","source_title":"string"}]}`;

  const geminiResponse = await fetch(geminiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.2,
        maxOutputTokens: 900,
      },
    }),
  });

  if (!geminiResponse.ok) {
    const errorBody: unknown = await geminiResponse.clone().json().catch(() => null);
    console.error("Gemini search request failed", { status: geminiResponse.status, error: errorBody });
    return new Response(JSON.stringify({ error: "AI provider unavailable", providerStatus: geminiResponse.status }), {
      status: 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const geminiJson = await geminiResponse.json();
  const text = geminiJson?.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("").trim();
  if (!text) {
    return new Response(JSON.stringify({ error: "AI returned no result" }), {
      status: 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let parsed: any;
  try {
    parsed = JSON.parse(text.replace(/^```json\s*/i, "").replace(/```\s*$/, ""));
  } catch {
    return new Response(JSON.stringify({ error: "AI returned invalid JSON" }), {
      status: 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const groundedUrls = new Set(
    (geminiJson?.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [])
      .map((chunk: any) => chunk?.web?.uri)
      .filter((uri: unknown): uri is string => typeof uri === "string"),
  );
  const alternatives = Array.isArray(parsed?.alternatives)
    ? parsed.alternatives.filter((item: any) =>
      typeof item?.name === "string" &&
      typeof item?.price === "number" &&
      item.price > 0 &&
      item.price < currentPrice &&
      item.currency === "TRY" &&
      typeof item?.source_url === "string" &&
      groundedUrls.has(item.source_url) &&
      typeof item?.source_title === "string"
    ).slice(0, 5).map((item: any) => ({
      name: item.name.trim().slice(0, 120),
      price: item.price,
      currency: "TRY",
      source_url: item.source_url,
      source_title: item.source_title.trim().slice(0, 120),
    }))
    : [];

  return new Response(JSON.stringify({
    alternatives,
    searched_at: new Date().toISOString(),
  }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
