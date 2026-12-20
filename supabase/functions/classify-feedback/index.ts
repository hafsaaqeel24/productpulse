import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

type Result = { kind: "Bug" | "Feature" | "Feedback"; priority: "Urgent" | "High" | "Medium" | "Low"; sentiment: "Positive" | "Neutral" | "Negative"; tags: string[]; summary: string };
function heuristic(text: string): Result {
  const value = text.toLowerCase();
  const has = (...words: string[]) => words.some((word) => value.includes(word));
  const kind = has("error", "broken", "crash", "bug", "fails", "timeout", "not working") ? "Bug" : has("add", "would love", "feature", "could we", "support") ? "Feature" : "Feedback";
  const priority = has("urgent", "blocked", "outage", "production", "security") ? "Urgent" : has("cannot", "can't", "broken", "crash", "timeout") ? "High" : has("nice", "love", "great", "thanks") ? "Low" : "Medium";
  const sentiment = has("love", "great", "helpful", "easy", "thanks", "amazing") ? "Positive" : has("broken", "frustrated", "slow", "bad", "cannot", "can't", "hate") ? "Negative" : "Neutral";
  const tags = ["performance", "mobile", "analytics", "integrations", "billing", "reporting", "navigation", "permissions"].filter((tag) => value.includes(tag));
  return { kind, priority, sentiment, tags: tags.length ? tags : [kind.toLowerCase()], summary: text.trim().slice(0, 140) };
}

serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return json({ error: "POST required" }, 405);
  try {
    const { title = "", body = "" } = await request.json();
    const input = `${title}\n${body}`.trim();
    if (!input) return json({ error: "title or body is required" }, 400);
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) return json({ ...heuristic(input), mode: "heuristic" });
    const model = Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash-lite";
    const prompt = `Classify this product feedback. Return JSON only with keys kind (Bug, Feature, Feedback), priority (Urgent, High, Medium, Low), sentiment (Positive, Neutral, Negative), tags (array of short strings), summary (one sentence).\n\n${input}`;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.1 } }) });
    if (!response.ok) return json({ ...heuristic(input), mode: "heuristic", warning: "Gemini unavailable" });
    const payload = await response.json();
    const raw = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    const result = JSON.parse(raw);
    return json({ ...result, mode: "gemini" });
  } catch (error) { return json({ error: error instanceof Error ? error.message : "Classification failed" }, 500); }
});
