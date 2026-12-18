import { useEffect, useMemo, useState, type ReactNode } from "react"
import { PROPERTIES } from "./data/inventory.ts"
import type { Filters, Note, Property } from "./data/types.ts"
import { AGE_LABELS, INCOME_LABELS } from "./data/types.ts"
import { TEST_BRIEF, parseBrief } from "./lib/brief.ts"
import { largestRemainder } from "./lib/counts.ts"
import { formatFull, formatInr, formatPeople, formatPct } from "./lib/format.ts"
import { ChatWidget } from "./ChatWidget.tsx"
import { PlanScreen } from "./PlanScreen.tsx"
import {
  AFFINITIES,
  AGES,
  CATEGORIES,
  ENVIRONMENTS,
  GENDERS,
  GEOS,
  INCOMES,
  LANGUAGES,
  MEDIA,
  OPEN_FILTERS,
  PLATFORMS,
  averageCpm,
  heldThatFit,
  loosenHint,
  results,
  score,
  type Scored,
} from "./lib/query.ts"

type SortKey = "cpm" | "floor" | "india" | "filtered" | "female" | "age" | "metro" | "premium"

const ORIGIN: Record<Property["origin"], string> = {
  indian: "Indian publisher",
  foreign: "Foreign app",
  foreign_device_india: "Device brand, India service",
}

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

function sortValue(row: Scored, key: SortKey): number {
  const property = row.property
  if (key === "cpm") return row.planningCpm
  if (key === "floor") return row.floorCpm
  if (key === "india") return row.indiaReach
  if (key === "filtered") return row.filteredReach
  if (key === "female") return property.gender.female
  if (key === "age") return property.age.a25
  if (key === "metro") return property.metroShare
  return property.income.premium
}

function isTestBrief(filters: Filters): boolean {
  return (
    filters.genders.length === 1 &&
    filters.genders[0] === "Female" &&
    filters.ages.length === 1 &&
    filters.ages[0] === "25–34" &&
    filters.geos.includes("Top 8 metros") &&
    filters.languages.includes("Hindi") &&
    filters.languages.includes("English") &&
    filters.media.includes("Video") &&
    filters.environments.includes("OTT") &&
    filters.environments.includes("CTV") &&
    filters.cpmMax <= 250
  )
}

export default function App() {
  const [draft, setDraft] = useState<Filters>(OPEN_FILTERS)
  const [applied, setApplied] = useState<Filters>(OPEN_FILTERS)
  const [brief, setBrief] = useState(TEST_BRIEF)
  const [briefNote, setBriefNote] = useState("")
  const [readingBrief, setReadingBrief] = useState(false)
  const [includeHeld, setIncludeHeld] = useState(false)
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({
    key: "filtered",
    dir: "desc",
  })
  const [openId, setOpenId] = useState<string | null>(null)
  const [view, setView] = useState<"explorer" | "plan">("explorer")
  const [budget, setBudget] = useState("")
  const [shortlist, setShortlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("spendoptix-shortlist")
      return saved ? (JSON.parse(saved) as string[]) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem("spendoptix-shortlist", JSON.stringify(shortlist))
  }, [shortlist])

  const rows = useMemo(() => {
    const scored = results(applied, includeHeld)
    const direction = sort.dir === "asc" ? 1 : -1
    return [...scored].sort(
      (a, b) => (sortValue(a, sort.key) - sortValue(b, sort.key)) * direction,
    )
  }, [applied, includeHeld, sort])

  const held = useMemo(() => heldThatFit(applied), [applied])
  const open = rows.find((row) => row.property.id === openId) ?? null
  const dirty = JSON.stringify(draft) !== JSON.stringify(applied)
  const budgetInr = Number(budget)
  const plannable = PROPERTIES.filter((property) => property.status === "plannable").length
  const heldCount = PROPERTIES.length - plannable

  useEffect(() => {
    if (!openId) return
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenId(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [openId])

  async function applyBrief() {
    setReadingBrief(true)
    setBriefNote("")
    try {
      const response = await fetch("/api/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: brief }),
      })
      const payload = (await response.json()) as { filters?: Filters; error?: string }
      if (!response.ok || !payload.filters) throw new Error(payload.error || "No filters")
      setDraft(payload.filters)
      setApplied(payload.filters)
      setBriefNote("Filters were read from your sentence.")
    } catch (caught) {
      const next = parseBrief(brief)
      setDraft(next)
      setApplied(next)
      const detail = caught instanceof Error ? caught.message : "The model did not answer"
      setBriefNote(`${detail} The built-in reader was used instead.`)
    } finally {
      setReadingBrief(false)
      setSort({ key: "filtered", dir: "desc" })
    }
  }

  function clearAll() {
    setDraft(OPEN_FILTERS)
    setApplied(OPEN_FILTERS)
    setBrief("")
  }

  function onSort(key: SortKey) {
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "desc" ? "asc" : "desc" }
        : { key, dir: "desc" },
    )
  }

  function exportRows(target: Scored[]) {
    const header = [
      "property",
      "publisher",
      "status",
      "planning_cpm_inr",
      "floor_cpm_inr",
      "india_reach",
      "reach_in_filters",
      "languages",
      "categories",
      "caution",
    ]
    const lines = target.map((row) =>
      [
        row.property.name,
        row.property.publisher,
        row.property.status,
        Math.round(row.planningCpm),
        Math.round(row.floorCpm),
        row.indiaReach,
        row.filteredReach,
        row.property.languages.map((language) => language.name).join("|"),
        row.property.categories.join("|"),
        row.property.caution ?? row.property.heldReason ?? "",
      ]
        .map((value) => `"${String(value).replaceAll('"', '""')}"`)
        .join(","),
    )
    const blob = new Blob([[header.join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "spendoptix-inventory.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  const shortRows = rows.filter((row) => shortlist.includes(row.property.id))
  const planRows = shortlist.flatMap((id) => {
    const visible = rows.find((row) => row.property.id === id)
    if (visible) return [visible]
    const property = PROPERTIES.find((item) => item.id === id)
    return property ? [score(property, OPEN_FILTERS)] : []
  })
  const empty = loosenHint(applied, includeHeld)

  if (view === "plan") {
    return (
      <>
        <PlanScreen
          rows={planRows}
          budget={budget}
          onBudget={setBudget}
          onRemove={(id) => setShortlist((current) => current.filter((item) => item !== id))}
          onBack={() => setView("explorer")}
        />
        <ChatWidget />
      </>
    )
  }

  return (
    <div className="app">
      <header className="top">
        <div>
          <p className="eyebrow">SpendOptix</p>
          <h1>Inventory explorer</h1>
          <p className="lede">
            Thirty file rows, collapsed where they are the same property. Reach inside one
            property is never added. Every estimated number says how it was made.
          </p>
        </div>
        <ul className="counts">
          <li>
            <span>30</span>
            <small>file rows</small>
          </li>
          <li>
            <span>{plannable}</span>
            <small>can be planned</small>
          </li>
          <li>
            <span>{heldCount}</span>
            <small>held out</small>
          </li>
        </ul>
      </header>

      <section className="brief">
        <textarea
          value={brief}
          onChange={(event) => setBrief(event.target.value)}
          aria-label="Paste a brief"
          placeholder="Write the brief in your own words. Example: ladies in their late twenties in big cities, Hindi and English video on TV, under 250 rupees."
        />
        <div className="brief-actions">
          <button className="primary" type="button" onClick={() => void applyBrief()} disabled={readingBrief}>
            {readingBrief ? "Reading…" : "Read the brief"}
          </button>
          <button type="button" onClick={() => setBrief(TEST_BRIEF)}>
            Use the test brief
          </button>
        </div>
        {briefNote ? <p className="hint brief-note">{briefNote}</p> : null}
      </section>

      <div className="layout">
        <form
          className="filters"
          onSubmit={(event) => {
            event.preventDefault()
            setApplied(draft)
          }}
        >
          <h2>Filters</h2>
          <p className="hint">
            Inside one filter, choices combine with OR. Different filters combine with AND.
            Gender, age, income and geography cut the reach. They do not hide a property that
            still has some of that audience.
          </p>
          <Group title="Inventory">
            <Toggles
              label="Platform"
              options={PLATFORMS}
              selected={draft.platforms}
              onToggle={(value) => setDraft({ ...draft, platforms: toggle(draft.platforms, value) })}
            />
            <Toggles
              label="Media type"
              options={MEDIA}
              selected={draft.media}
              onToggle={(value) => setDraft({ ...draft, media: toggle(draft.media, value) })}
            />
            <Toggles
              label="Environment"
              options={ENVIRONMENTS}
              selected={draft.environments}
              onToggle={(value) =>
                setDraft({ ...draft, environments: toggle(draft.environments, value) })
              }
            />
            <Toggles
              label="Geography"
              options={GEOS}
              selected={draft.geos}
              onToggle={(value) => setDraft({ ...draft, geos: toggle(draft.geos, value) })}
            />
            <Toggles
              label="Content category"
              options={CATEGORIES}
              selected={draft.categories}
              onToggle={(value) =>
                setDraft({ ...draft, categories: toggle(draft.categories, value) })
              }
            />
            <Toggles
              label="Language"
              options={LANGUAGES}
              selected={draft.languages}
              onToggle={(value) =>
                setDraft({ ...draft, languages: toggle(draft.languages, value) })
              }
            />
            <div className="range">
              <label>
                Planning CPM min
                <input
                  type="number"
                  min={0}
                  value={draft.cpmMin}
                  onChange={(event) => setDraft({ ...draft, cpmMin: Number(event.target.value) })}
                />
              </label>
              <label>
                Planning CPM max
                <input
                  type="number"
                  min={0}
                  value={draft.cpmMax}
                  onChange={(event) => setDraft({ ...draft, cpmMax: Number(event.target.value) })}
                />
              </label>
              <label>
                Floor CPM min
                <input
                  type="number"
                  min={0}
                  value={draft.floorMin}
                  onChange={(event) =>
                    setDraft({ ...draft, floorMin: Number(event.target.value) })
                  }
                />
              </label>
              <label>
                Floor CPM max
                <input
                  type="number"
                  min={0}
                  value={draft.floorMax}
                  onChange={(event) =>
                    setDraft({ ...draft, floorMax: Number(event.target.value) })
                  }
                />
              </label>
            </div>
          </Group>
          <Group title="Audience">
            <Toggles
              label="Affinity"
              options={AFFINITIES}
              selected={draft.affinities}
              onToggle={(value) =>
                setDraft({ ...draft, affinities: toggle(draft.affinities, value) })
              }
            />
            <Toggles
              label="Gender"
              options={GENDERS}
              selected={draft.genders}
              onToggle={(value) => setDraft({ ...draft, genders: toggle(draft.genders, value) })}
            />
            <Toggles
              label="Age"
              options={AGES}
              selected={draft.ages}
              onToggle={(value) => setDraft({ ...draft, ages: toggle(draft.ages, value) })}
            />
            <Toggles
              label="Household income, monthly"
              options={INCOMES}
              selected={draft.incomes}
              onToggle={(value) => setDraft({ ...draft, incomes: toggle(draft.incomes, value) })}
            />
          </Group>
          <div className="apply">
            <button className="primary" type="submit">
              Apply
            </button>
            <button type="button" onClick={clearAll}>
              Clear all
            </button>
            {dirty ? <span className="dirty">Not applied yet</span> : null}
          </div>
        </form>

        <section className="results">
          <div className="summary">
            <div>
              <h2>Results</h2>
              <strong>
                {rows.length} {rows.length === 1 ? "property" : "properties"}
              </strong>
              <div>
                Average planning CPM {rows.length ? formatInr(averageCpm(rows)) : "—"}
              </div>
            </div>
            <div className="tools">
              <label>
                Budget ₹
                <input
                  type="number"
                  min={0}
                  value={budget}
                  placeholder="1000000"
                  onChange={(event) => setBudget(event.target.value)}
                />
              </label>
              <button type="button" onClick={() => exportRows(rows)}>
                Export CSV
              </button>
              <button type="button" onClick={() => exportRows(shortRows)} disabled={shortRows.length === 0}>
                Export shortlist ({shortlist.length})
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => setView("plan")}
                disabled={shortlist.length === 0}
              >
                View shortlist ({shortlist.length})
              </button>
              <label className="check">
                <input
                  type="checkbox"
                  checked={includeHeld}
                  onChange={(event) => setIncludeHeld(event.target.checked)}
                />
                Show held-out rows
              </label>
            </div>
          </div>

          <AppliedChips filters={applied} />

          {isTestBrief(applied) && rows.length > 0 ? (
            <div className="rank-note">
              <p>
                Sorted by women 25–34 in the top 8 metros. JioHotstar leads because the base is
                large and the service is actually Hindi and English video. DramaBox is high only
                because short drama skews young and female. That prior is low confidence, and it
                is not a premium Indian buy. Sun NXT matches on Hindi even though its audience is
                in the South.
              </p>
            </div>
          ) : null}

          {held.length > 0 && !includeHeld ? (
            <div className="held-note">
              <p>
                {held.length} held-out {held.length === 1 ? "row also fits" : "rows also fit"}{" "}
                these filters and {held.length === 1 ? "stays" : "stay"} off the plan:{" "}
                {held.map((property) => property.name).join(", ")}.
              </p>
            </div>
          ) : null}

          {rows.length === 0 ? (
            <div className="empty">
              <p>{empty}</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Property</th>
                    <SortHead label="Planning CPM" column="cpm" sort={sort} onSort={onSort} />
                    <SortHead label="Floor CPM" column="floor" sort={sort} onSort={onSort} />
                    <SortHead label="India reach" column="india" sort={sort} onSort={onSort} />
                    <SortHead label="Monthly reach" column="filtered" sort={sort} onSort={onSort} />
                    <SortHead label="Female" column="female" sort={sort} onSort={onSort} />
                    <SortHead label="25–34" column="age" sort={sort} onSort={onSort} />
                    <SortHead label="Metro" column="metro" sort={sort} onSort={onSort} />
                    <SortHead label="Premium" column="premium" sort={sort} onSort={onSort} />
                    {budgetInr > 0 ? <th>Impressions</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const width = Math.max(2, Math.min(100, (row.filteredReach / row.indiaReach) * 100))
                    const flags = [...new Set(row.ratesUsed.map((rate) => rate.priceFlag).filter(Boolean))]
                    return (
                      <tr
                        key={row.property.id}
                        className={row.property.status === "held_out" ? "held" : undefined}
                        tabIndex={0}
                        aria-label={row.property.name}
                        onClick={() => setOpenId(row.property.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") setOpenId(row.property.id)
                        }}
                      >
                        <td>
                          <span className="name">{row.property.name}</span>
                          <span className="sub">
                            {row.property.categories.join(", ")} ·{" "}
                            {row.property.languages.map((language) => language.name).join(", ")}
                            {shortlist.includes(row.property.id) ? " · shortlisted" : ""}
                          </span>
                        </td>
                        <td>
                          {row.cpmLabel}
                          {flags.map((flag) => (
                            <span key={flag} className="flag">
                              {" "}
                              {flag?.replaceAll("_", " ")}
                            </span>
                          ))}
                        </td>
                        <td>{row.floorLabel}</td>
                        <td>
                          {formatPeople(row.indiaReach)}
                          {row.screenReach !== row.indiaReach ? (
                            <span className="sub">This screen {formatPeople(row.screenReach)}</span>
                          ) : null}
                        </td>
                        <td className="reach-cell">
                          {formatPeople(row.filteredReach)}
                          <div className="meter" title="Share of India reach inside the filters">
                            <span style={{ width: `${width}%` }} />
                          </div>
                        </td>
                        <td>{row.property.gender.female}%</td>
                        <td>{row.property.age.a25}%</td>
                        <td>{formatPct(row.property.metroShare)}</td>
                        <td>{row.property.income.premium}%</td>
                        {budgetInr > 0 ? (
                          <td>{formatFull((budgetInr / row.planningCpm) * 1000)}</td>
                        ) : null}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <ChatWidget />
      {open ? (
        <Drawer
          row={open}
          budgetInr={budgetInr}
          shortlisted={shortlist.includes(open.property.id)}
          onClose={() => setOpenId(null)}
          onToggle={() =>
            setShortlist((current) =>
              current.includes(open.property.id)
                ? current.filter((id) => id !== open.property.id)
                : [...current, open.property.id],
            )
          }
        />
      ) : null}
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="group">
      <h2>{title}</h2>
      {children}
    </div>
  )
}

function Toggles({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string
  options: readonly string[]
  selected: string[]
  onToggle: (value: string) => void
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="toggles">
        {options.map((option) => (
          <label key={option} className={selected.includes(option) ? "on" : undefined}>
            <input
              type="checkbox"
              checked={selected.includes(option)}
              onChange={() => onToggle(option)}
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function SortHead({
  label,
  column,
  sort,
  onSort,
}: {
  label: string
  column: SortKey
  sort: { key: SortKey; dir: "asc" | "desc" }
  onSort: (key: SortKey) => void
}) {
  const mark = sort.key === column ? (sort.dir === "desc" ? " ↓" : " ↑") : ""
  return (
    <th>
      <button type="button" onClick={() => onSort(column)}>
        {label}
        {mark}
      </button>
    </th>
  )
}

function AppliedChips({ filters }: { filters: Filters }) {
  const chips = [
    ...filters.platforms,
    ...filters.media,
    ...filters.environments,
    ...filters.geos,
    ...filters.categories,
    ...filters.languages,
    ...filters.affinities,
    ...filters.genders,
    ...filters.ages,
    ...filters.incomes,
  ]
  if (filters.cpmMin > 0 || filters.cpmMax < 1000) {
    chips.push(`CPM ${formatInr(filters.cpmMin)}–${formatInr(filters.cpmMax)}`)
  }
  if (filters.floorMin > 0 || filters.floorMax < 1000) {
    chips.push(`Floor ${formatInr(filters.floorMin)}–${formatInr(filters.floorMax)}`)
  }
  if (chips.length === 0) return <p className="note">No filters applied. Showing every plannable property.</p>
  return (
    <div className="chips">
      {chips.map((chip) => (
        <span key={chip}>{chip}</span>
      ))}
    </div>
  )
}

function Drawer({
  row,
  budgetInr,
  shortlisted,
  onClose,
  onToggle,
}: {
  row: Scored
  budgetInr: number
  shortlisted: boolean
  onClose: () => void
  onToggle: () => void
}) {
  const property = row.property
  const impressions = budgetInr > 0 ? (budgetInr / row.planningCpm) * 1000 : 0
  const frequency = impressions > 0 ? impressions / row.filteredReach : 0
  const gender = largestRemainder(row.screenReach, [
    { label: "Male", pct: property.gender.male },
    { label: "Female", pct: property.gender.female },
    { label: "Unknown", pct: property.gender.unknown },
  ])
  const age = largestRemainder(
    row.screenReach,
    AGE_LABELS.map(([key, label]) => ({ label, pct: property.age[key] })),
  )
  const income = largestRemainder(
    row.screenReach,
    INCOME_LABELS.map(([key, label]) => ({ label, pct: property.income[key] })),
  )

  return (
    <div className="drawer-back" onClick={onClose}>
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={property.name}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="drawer-head">
          <div>
            <p className="kicker">
              {property.publisher} · {ORIGIN[property.origin]}
            </p>
            <h2>{property.name}</h2>
          </div>
          <div>
            <button type="button" className="primary" onClick={onToggle}>
              {shortlisted ? "Remove shortlist" : "Shortlist"}
            </button>
            <button type="button" onClick={onClose}>
              Close
            </button>
          </div>
        </div>

        {property.heldReason ? <p className="caution">{property.heldReason}</p> : null}
        {property.caution ? <p className="caution">{property.caution}</p> : null}

        <section className="block">
          <h3>Reach</h3>
          <p className="formula">
            India planning reach {formatPeople(row.indiaReach)} ({formatFull(row.indiaReach)}).
            Inside the current filters {formatPeople(row.filteredReach)} ({formatFull(row.filteredReach)}).
          </p>
          <p className="formula">{row.formula}</p>
          <p className="method">{row.assumption}</p>
          <Meta note={property.reachNote} />
        </section>

        {budgetInr > 0 ? (
          <section className="block">
            <h3>Budget</h3>
            <p>
              {formatInr(budgetInr)} ÷ {formatInr(row.planningCpm)} × 1,000 = {formatFull(impressions)}{" "}
              impressions. Against the filtered reach that is {frequency.toFixed(1)} impressions per
              person. This is not capped by avails.
            </p>
          </section>
        ) : null}

        <section className="block">
          <h3>Price</h3>
          <table className="source">
            <thead>
              <tr>
                <th>Screen</th>
                <th>File CPM</th>
                <th>Planning</th>
                <th>Floor</th>
                <th>Reach on that screen</th>
              </tr>
            </thead>
            <tbody>
              {property.rates.map((rate) => (
                <tr key={rate.environments.join("-")}>
                  <td>{rate.environments.join(", ")}</td>
                  <td>{formatInr(rate.rawCpm)}</td>
                  <td>
                    {formatInr(rate.planningCpm)} {rate.priceFlag ? `· ${rate.priceFlag.replaceAll("_", " ")}` : ""}
                  </td>
                  <td>{formatInr(rate.floorCpm)}</td>
                  <td>{formatPeople(rate.reach)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {property.rates.map((rate) => (
            <Meta key={`${rate.environments.join("-")}-price`} note={rate.priceNote} />
          ))}
          <p className="method">
            Floor is 70% of the planning CPM, rounded to ₹5, and is never above the file CPM. It is
            a planning rule, not a publisher floor.
          </p>
        </section>

        <Fact title="Platform" values={property.platforms} note={property.platformNote} />
        <Fact
          title="Media type"
          values={property.media.map((media) => `${media.type} (${media.role})`)}
          note={property.mediaNote}
        />
        <Fact
          title="Language"
          values={property.languages.map((language) => `${language.name} (${language.role})`)}
          note={property.languageNote}
        />
        <Fact title="Category" values={property.categories} note={property.categoryNote} />
        <Fact title="Affinity" values={property.affinities.length ? property.affinities : ["None tagged"]} note={property.affinityNote} />
        <Fact
          title="Geography"
          values={[
            property.national ? "National" : "Not a national buy",
            `Top 8 metros ${formatPct(property.metroShare)}`,
            ...Object.keys(property.stateShare),
          ]}
          note={property.geoNote}
        />

        <Split title="Gender" rows={gender} note={property.genderNote} />
        <Split title="Age" rows={age} note={property.ageNote} />
        <Split title="Monthly household income" rows={income} note={property.incomeNote} />

        <section className="block">
          <h3>Rows in the file</h3>
          <table className="source">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>CPM</th>
                <th>Monthly users</th>
              </tr>
            </thead>
            <tbody>
              {property.sourceRows.map((source) => (
                <tr key={`${source.name}-${source.type}`}>
                  <td>{source.name}</td>
                  <td>{source.type}</td>
                  <td>{formatInr(source.cpm)}</td>
                  <td>{formatFull(source.monthlyUsers)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </aside>
    </div>
  )
}

function Meta({ note }: { note: Note }) {
  return (
    <p className="method">
      <span className={`pill ${note.confidence}`}>{note.confidence}</span>
      <span className={`pill ${note.status}`}>{note.status}</span>
      {note.method}
    </p>
  )
}

function Fact({ title, values, note }: { title: string; values: string[]; note: Note }) {
  return (
    <section className="block">
      <h3>{title}</h3>
      <div className="tags">
        {values.map((value) => (
          <span key={value}>{value}</span>
        ))}
      </div>
      <Meta note={note} />
    </section>
  )
}

function Split({
  title,
  rows,
  note,
}: {
  title: string
  rows: Array<{ label: string; pct: number; count: number }>
  note: Note
}) {
  return (
    <section className="block">
      <h3>{title}</h3>
      <div className="bar">
        {rows.map((row) => (
          <span key={row.label} style={{ width: `${row.pct}%` }} />
        ))}
      </div>
      <ul className="split">
        {rows.map((row) => (
          <li key={row.label}>
            {row.label}: {row.pct}% · {formatPeople(row.count)}
          </li>
        ))}
      </ul>
      <Meta note={note} />
    </section>
  )
}
