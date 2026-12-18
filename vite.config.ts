import react from "@vitejs/plugin-react"
import fs from "node:fs"
import { defineConfig } from "vite"
// @ts-expect-error The local API plugin is plain JavaScript.
import { groqDevApi } from "./server/dev-api.mjs"

function readProjectEnv(name: string): string {
  if (!fs.existsSync(".env")) return ""
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue
    const index = trimmed.indexOf("=")
    if (index < 1 || trimmed.slice(0, index).trim() !== name) continue
    return trimmed.slice(index + 1).trim().replace(/^['"]|['"]$/g, "")
  }
  return ""
}

export default defineConfig(() => {
  process.env.GROQ_API_KEYS = readProjectEnv("GROQ_API_KEYS") || process.env.GROQ_API_KEYS
  process.env.GROQ_MODEL = readProjectEnv("GROQ_MODEL") || process.env.GROQ_MODEL
  return {
    plugins: [react(), groqDevApi()],
  }
})
