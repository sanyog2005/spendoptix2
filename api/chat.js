import { answerChat } from "../server/handlers.mjs"

export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.status(405).json({ error: "POST only" })
    return
  }
  try {
    const messages = request.body?.messages ?? []
    response.status(200).json(await answerChat(messages))
  } catch (error) {
    response.status(502).json({ error: error instanceof Error ? error.message : "Chat failed" })
  }
}
