import { answerChat, interpretBrief } from "./handlers.mjs"

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = []
    request.on("data", (chunk) => chunks.push(chunk))
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")))
    request.on("error", reject)
  })
}

async function reply(response, status, body) {
  response.statusCode = status
  response.setHeader("Content-Type", "application/json")
  response.end(JSON.stringify(body))
}

export function groqDevApi() {
  return {
    name: "groq-dev-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const url = request.url?.split("?")[0]
        if (request.method !== "POST" || (url !== "/api/brief" && url !== "/api/chat")) {
          next()
          return
        }
        try {
          const raw = await readBody(request)
          const payload = raw ? JSON.parse(raw) : {}
          const result = url === "/api/brief" ? await interpretBrief(payload.text) : await answerChat(payload.messages)
          await reply(response, 200, result)
        } catch (error) {
          await reply(response, 502, { error: error instanceof Error ? error.message : "Request failed" })
        }
      })
    },
  }
}
