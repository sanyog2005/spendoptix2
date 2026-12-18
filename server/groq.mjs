const RATE_LIMIT = new Set([429, 498, 503, 529])

export function groqKeys() {
  return (process.env.GROQ_API_KEYS || "")
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean)
}

export function groqModel() {
  return process.env.GROQ_MODEL || "qwen/qwen3.8-27b"
}

async function postGroq(key, messages, json) {
  return fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "User-Agent": "spendoptix-explorer/1.0",
    },
    body: JSON.stringify({
      model: groqModel(),
      messages,
      temperature: json ? 0 : 0.2,
      max_tokens: json ? 700 : 500,
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
  })
}

export async function groqComplete(messages, { json = false } = {}) {
  const keys = groqKeys()
  if (keys.length === 0) {
    throw new Error("GROQ_API_KEYS is not set")
  }
  let lastDetail = "no response"
  for (const key of keys) {
    let response = await postGroq(key, messages, json)
    if (json && response.status === 400) {
      response = await postGroq(key, messages, false)
    }
    const body = await response.text()
    if (RATE_LIMIT.has(response.status) || /rate limit|over capacity|too many requests/i.test(body)) {
      lastDetail = `rate limit ${response.status}`
      continue
    }
    if (!response.ok) {
      lastDetail = `${response.status} ${body.slice(0, 140).replace(/\s+/g, " ")}`
      continue
    }
    const data = JSON.parse(body)
    return data.choices?.[0]?.message?.content ?? ""
  }
  throw new Error(lastDetail)
}
