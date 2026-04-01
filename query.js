export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { code, desc } = req.body || {};
  if (!code || !desc) return res.status(400).json({ error: "code ve desc gerekli" });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "API anahtarı tanımlı değil" });

  const prompt = `GTİP kodu: ${code}\nÜrün adı: ${desc}\n\nSADECE aşağıdaki JSON formatında yanıt ver, başka hiçbir şey yazma:\n{"vergi_ab":"AB'den ithalatta gümrük vergisi oranı (örn: %0 veya %4.5)","vergi_diger":"Diğer ülkelerden ithalatta gümrük vergisi (örn: %10)","kdv":"KDV oranı (örn: %18 veya %8 veya %1)","ek_vergi":"Varsa ek fon, antidamping, toplu konut fonu vb. kısa açıklama - yoksa boş string","ulkeler":[["🇩🇪 Almanya",28],["🇨🇳 Çin",15]]}\nulkeler: Türkiye'nin bu GTİP kodundan en fazla ithalat yaptığı 10 ülke, bayrak emojili ülke adı ve tahmini yüzde. Toplam ~100 olsun.`;

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 500,
        system: "Sen Türkiye GTİP ve gümrük vergisi uzmanısın. YALNIZCA geçerli JSON döndür. Başka hiçbir şey yazma.",
        messages: [{ role: "user", content: prompt }],
      }),
    });
    const data = await r.json();
    if (data.error) return res.status(500).json({ error: data.error.message });
    const txt = data.content[0].text.replace(/```json|```/g, "").trim();
    const m = txt.match(/\{[\s\S]*\}/);
    if (!m) return res.status(500).json({ error: "JSON parse hatası" });
    return res.status(200).json(JSON.parse(m[0]));
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
