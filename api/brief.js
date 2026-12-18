import { interpretBrief } from "../server/handlers.mjs"

export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.status(405).json({ error: "POST only" })
    return
  }
  try {
    const text = request.body?.text ?? ""
    response.status(200).json(await interpretBrief(text))
  } catch (error) {
    response.status(502).json({ error: error instanceof Error ? error.message : "Brief failed" })
  }
}
