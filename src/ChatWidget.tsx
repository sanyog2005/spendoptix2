import { useState } from "react"

type Turn = { role: "user" | "assistant"; content: string }

export function ChatWidget() {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState("")
  const [turns, setTurns] = useState<Turn[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function send() {
    const content = draft.trim()
    if (!content || busy) return
    const history = [...turns, { role: "user" as const, content }]
    setTurns(history)
    setDraft("")
    setBusy(true)
    setError("")
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      })
      const payload = (await response.json()) as { reply?: string; error?: string }
      if (!response.ok || !payload.reply) throw new Error(payload.error || "No reply")
      setTurns([...history, { role: "assistant", content: payload.reply }])
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The helper is unavailable")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ask">
      <button type="button" className="ask-button" onClick={() => setOpen((value) => !value)}>
        Ask
      </button>
      {open ? (
        <section className="ask-panel" aria-label="Explorer helper">
          <header>
            <strong>Ask about this screen</strong>
            <button type="button" onClick={() => setOpen(false)}>
              Close
            </button>
          </header>
          <div className="ask-log">
            {turns.length === 0 ? (
              <p>Ask what a filter means, why a row is held out, or how the shortlist charts use the budget.</p>
            ) : null}
            {turns.map((turn, index) => (
              <p key={`${turn.role}-${index}`} className={turn.role}>
                {turn.content}
              </p>
            ))}
            {busy ? <p className="assistant">Reading…</p> : null}
            {error ? <p className="ask-error">{error}</p> : null}
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void send()
            }}
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="What does floor CPM mean?"
              aria-label="Question"
            />
            <button type="submit" className="primary" disabled={busy || draft.trim() === ""}>
              Send
            </button>
          </form>
        </section>
      ) : null}
    </div>
  )
}
