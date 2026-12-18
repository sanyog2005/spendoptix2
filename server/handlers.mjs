import { groqComplete } from "./groq.mjs"
import { BRIEF_SYSTEM, CHAT_SYSTEM, sanitizeFilters } from "./filters.mjs"

function readJson(text) {
  const start = text.indexOf("{")
  const end = text.lastIndexOf("}")
  if (start < 0 || end < start) throw new Error("The model did not return filters")
  return JSON.parse(text.slice(start, end + 1))
}

export async function interpretBrief(text) {
  const sentence = String(text || "").trim()
  if (!sentence) return { filters: sanitizeFilters({}), source: "empty" }
  const answer = await groqComplete(
    [
      { role: "system", content: BRIEF_SYSTEM },
      { role: "user", content: sentence },
    ],
    { json: true },
  )
  return { filters: sanitizeFilters(readJson(answer)), source: "ai" }
}

export async function answerChat(history) {
  const recent = (Array.isArray(history) ? history : [])
    .filter((item) => item && (item.role === "user" || item.role === "assistant") && typeof item.content === "string")
    .slice(-8)
    .map((item) => ({ role: item.role, content: item.content.slice(0, 2000) }))
  const answer = await groqComplete([
    { role: "system", content: CHAT_SYSTEM },
    ...recent,
  ])
  return { reply: answer.trim() || "I could not read a reply." }
}
