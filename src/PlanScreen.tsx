import { useEffect, useMemo, useState } from "react"
import { formatFull, formatInr, formatPeople } from "./lib/format.ts"
import type { Scored } from "./lib/query.ts"

const COLORS = ["#118DFF", "#12239E", "#E66C37", "#6B007B", "#E044A7", "#744EC2", "#D9B300", "#0D6A4F", "#1AAB40", "#D64550"]

type Edit = {
  note: string
  share: number | null
  cpm: number | null
}

type Line = {
  row: Scored
  color: string
  note: string
  share: number
  cpm: number
  rupees: number
  impressions: number
  frequency: number
}

function loadEdits(): Record<string, Edit> {
  try {
    const saved = localStorage.getItem("spendoptix-plan-edits")
    return saved ? (JSON.parse(saved) as Record<string, Edit>) : {}
  } catch {
    return {}
  }
}

function polar(cx: number, cy: number, radius: number, degrees: number) {
  const radians = ((degrees - 90) * Math.PI) / 180
  return { x: cx + radius * Math.cos(radians), y: cy + radius * Math.sin(radians) }
}

function donutPath(start: number, end: number) {
  if (end - start >= 359.9) {
    return "M 80 18 A 62 62 0 1 0 79.9 18"
  }
  const from = polar(80, 80, 62, end)
  const to = polar(80, 80, 62, start)
  const large = end - start > 180 ? 1 : 0
  return `M ${from.x} ${from.y} A 62 62 0 ${large} 0 ${to.x} ${to.y}`
}

export function PlanScreen({
  rows,
  budget,
  onBudget,
  onRemove,
  onBack,
}: {
  rows: Scored[]
  budget: string
  onBudget: (value: string) => void
  onRemove: (id: string) => void
  onBack: () => void
}) {
  const [edits, setEdits] = useState<Record<string, Edit>>(loadEdits)
  const budgetInr = Number(budget) > 0 ? Number(budget) : 0

  useEffect(() => {
    localStorage.setItem("spendoptix-plan-edits", JSON.stringify(edits))
  }, [edits])

  const lines = useMemo(() => buildLines(rows, edits, budgetInr), [rows, edits, budgetInr])
  const shareTotal = lines.reduce((sum, line) => sum + line.share, 0)
  const impressions = lines.reduce((sum, line) => sum + line.impressions, 0)
  const rupees = lines.reduce((sum, line) => sum + line.rupees, 0)
  const weightedCpm = impressions > 0 ? rupees / (impressions / 1000) : 0
  const reachSum = lines.reduce((sum, line) => sum + line.row.filteredReach, 0)

  function patch(id: string, next: Partial<Edit>) {
    setEdits((current) => ({
      ...current,
      [id]: {
        note: current[id]?.note ?? "",
        share: current[id]?.share ?? null,
        cpm: current[id]?.cpm ?? null,
        ...next,
      },
    }))
  }

  function splitEvenly() {
    const share = rows.length ? Math.round((100 / rows.length) * 10) / 10 : 0
    setEdits((current) => {
      const copy = { ...current }
      for (const row of rows) {
        copy[row.property.id] = {
          note: copy[row.property.id]?.note ?? "",
          cpm: copy[row.property.id]?.cpm ?? null,
          share,
        }
      }
      return copy
    })
  }

  return (
    <div className="plan">
      <header className="plan-bar">
        <button type="button" onClick={onBack}>
          Back to explorer
        </button>
        <div>
          <p className="eyebrow">SpendOptix plan</p>
          <h1>Shortlist</h1>
        </div>
        <label>
          Budget ₹
          <input
            type="number"
            min={0}
            value={budget}
            placeholder="1000000"
            onChange={(event) => onBudget(event.target.value)}
          />
        </label>
        <button type="button" className="primary" onClick={splitEvenly} disabled={rows.length === 0}>
          Split budget evenly
        </button>
      </header>

      {rows.length === 0 ? (
        <p className="empty">Shortlist a property from the explorer, then open this screen.</p>
      ) : (
        <>
          <section className="kpis">
            <Kpi label="Properties" value={String(lines.length)} detail="on this plan" />
            <Kpi label="Budget" value={budgetInr ? formatInr(budgetInr) : "—"} detail={`${shareTotal.toFixed(1)}% allocated`} />
            <Kpi label="Impressions" value={impressions ? formatFull(impressions) : "—"} detail="budget ÷ CPM × 1,000" />
            <Kpi label="Weighted CPM" value={weightedCpm ? formatInr(weightedCpm) : "—"} detail="by the rupees on each row" />
            <Kpi label="Reach in filters" value={formatPeople(reachSum)} detail="summed, not deduplicated" />
          </section>

          {Math.abs(shareTotal - 100) > 0.2 ? (
            <p className="held-note">
              Shares add to {shareTotal.toFixed(1)}%. The budget uses those shares as entered. Split evenly if you want 100%.
            </p>
          ) : null}

          <section className="viz-grid">
            <article className="viz">
              <h2>Budget by property</h2>
              <Donut lines={lines} />
            </article>
            <article className="viz">
              <h2>Impressions</h2>
              <Bars lines={lines} value={(line) => line.impressions} format={formatFull} />
            </article>
            <article className="viz">
              <h2>Reach inside the current filters</h2>
              <Bars lines={lines} value={(line) => line.row.filteredReach} format={formatPeople} />
            </article>
            <article className="viz">
              <h2>Planning CPM and floor</h2>
              <CpmChart lines={lines} />
            </article>
            <article className="viz viz-wide">
              <h2>Women and ages 25–34</h2>
              <AudienceChart lines={lines} />
            </article>
          </section>

          <section className="viz">
            <h2>Edit the plan</h2>
            <div className="table-wrap">
              <table className="plan-table">
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>CPM ₹</th>
                    <th>Share %</th>
                    <th>Budget</th>
                    <th>Impressions</th>
                    <th>Frequency</th>
                    <th>Reach</th>
                    <th>Note</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line) => (
                    <tr key={line.row.property.id}>
                      <td>
                        <span className="swatch" style={{ background: line.color }} />
                        <span className="name">{line.row.property.name}</span>
                        <span className="sub">{line.row.property.publisher}</span>
                      </td>
                      <td>
                        <input
                          type="number"
                          min={1}
                          value={edits[line.row.property.id]?.cpm ?? Math.round(line.row.planningCpm)}
                          onChange={(event) =>
                            patch(line.row.property.id, {
                              cpm: event.target.value === "" ? null : Number(event.target.value),
                            })
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={0.1}
                          value={Number(line.share.toFixed(1))}
                          onChange={(event) =>
                            patch(line.row.property.id, { share: Number(event.target.value) })
                          }
                        />
                      </td>
                      <td>{formatInr(line.rupees)}</td>
                      <td>{formatFull(line.impressions)}</td>
                      <td>{line.row.filteredReach > 0 ? line.frequency.toFixed(1) : "—"}</td>
                      <td>{formatPeople(line.row.filteredReach)}</td>
                      <td>
                        <textarea
                          rows={2}
                          value={line.note}
                          placeholder="Why this row is on the plan"
                          onChange={(event) => patch(line.row.property.id, { note: event.target.value })}
                        />
                      </td>
                      <td>
                        <button type="button" onClick={() => onRemove(line.row.property.id)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

function buildLines(rows: Scored[], edits: Record<string, Edit>, budgetInr: number): Line[] {
  const stored = rows.filter((row) => edits[row.property.id]?.share != null)
  const even = rows.length ? 100 / rows.length : 0
  return rows.map((row, index) => {
    const edit = edits[row.property.id]
    const share = stored.length === 0 ? even : (edit?.share ?? 0)
    const cpm = edit?.cpm && edit.cpm > 0 ? edit.cpm : row.planningCpm
    const rupees = budgetInr * (share / 100)
    const impressions = cpm > 0 ? (rupees / cpm) * 1000 : 0
    const frequency = row.filteredReach > 0 ? impressions / row.filteredReach : 0
    return {
      row,
      color: COLORS[index % COLORS.length],
      note: edit?.note ?? "",
      share,
      cpm,
      rupees,
      impressions,
      frequency,
    }
  })
}

function Kpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <article className="kpi">
      <h2>{label}</h2>
      <strong>{value}</strong>
      <p>{detail}</p>
    </article>
  )
}

function Donut({ lines }: { lines: Line[] }) {
  const total = lines.reduce((sum, line) => sum + line.rupees, 0)
  let cursor = 0
  const slices = lines.map((line) => {
    const sweep = total > 0 ? (line.rupees / total) * 360 : 360 / lines.length
    const start = cursor
    cursor += sweep
    return { line, start, end: cursor }
  })
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 160 160" role="img" aria-label="Budget share">
        {slices.map((slice) => (
          <path
            key={slice.line.row.property.id}
            d={donutPath(slice.start, slice.end)}
            fill="none"
            stroke={slice.line.color}
            strokeWidth="18"
          />
        ))}
        <text x="80" y="76" textAnchor="middle" className="donut-total">
          {total ? formatInr(total) : "Set a budget"}
        </text>
        <text x="80" y="94" textAnchor="middle" className="donut-sub">
          allocated
        </text>
      </svg>
      <ul className="legend">
        {lines.map((line) => (
          <li key={line.row.property.id}>
            <span className="swatch" style={{ background: line.color }} />
            {line.row.property.name}
            <b>{line.share.toFixed(1)}%</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Bars({
  lines,
  value,
  format,
}: {
  lines: Line[]
  value: (line: Line) => number
  format: (value: number) => string
}) {
  const max = Math.max(...lines.map(value), 1)
  return (
    <div className="bars">
      {lines.map((line) => (
        <div key={line.row.property.id} className="bar-row">
          <span>{line.row.property.name}</span>
          <div>
            <i style={{ width: `${(value(line) / max) * 100}%`, background: line.color }} />
          </div>
          <b>{format(value(line))}</b>
        </div>
      ))}
    </div>
  )
}

function CpmChart({ lines }: { lines: Line[] }) {
  const max = Math.max(...lines.flatMap((line) => [line.cpm, line.row.floorCpm]), 1)
  return (
    <div className="columns">
      {lines.map((line) => (
        <div key={line.row.property.id} className="column">
          <div className="column-pair">
            <i style={{ height: `${(line.cpm / max) * 100}%`, background: line.color }} title={`CPM ${formatInr(line.cpm)}`} />
            <i style={{ height: `${(line.row.floorCpm / max) * 100}%`, background: "#c8c6c4" }} title={`Floor ${formatInr(line.row.floorCpm)}`} />
          </div>
          <span>{line.row.property.name}</span>
        </div>
      ))}
      <p className="legend-inline">
        <span className="swatch" style={{ background: COLORS[0] }} /> CPM
        <span className="swatch" style={{ background: "#c8c6c4" }} /> Floor
      </p>
    </div>
  )
}

function AudienceChart({ lines }: { lines: Line[] }) {
  return (
    <div className="bars">
      {lines.map((line) => (
        <div key={line.row.property.id} className="bar-row audience-row">
          <span>{line.row.property.name}</span>
          <div className="audience-track">
            <i style={{ width: `${line.row.property.gender.female}%`, background: line.color }} />
            <b style={{ left: `${line.row.property.age.a25}%` }} />
          </div>
          <em>
            {line.row.property.gender.female}% women · {line.row.property.age.a25}% aged 25–34
          </em>
        </div>
      ))}
    </div>
  )
}
