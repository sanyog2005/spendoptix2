import { PROPERTIES } from "../data/inventory.ts"
import type { Filters, Property, RateCard } from "../data/types.ts"
import { AGE_LABELS, GENDER_LABELS, INCOME_LABELS } from "../data/types.ts"
import { formatPeople, formatPct } from "./format.ts"

export const PLATFORMS = ["Android", "iOS", "Web", "CTV/Smart TV"]
export const MEDIA = ["Display", "Video"]
export const ENVIRONMENTS = ["App", "OTT", "CTV", "Web/mWeb"]
export const GEOS = [
  "National",
  "Top 8 metros",
  "Maharashtra",
  "Delhi",
  "Karnataka",
  "Tamil Nadu",
  "Telangana",
  "Andhra Pradesh",
  "West Bengal",
  "Gujarat",
  "Kerala",
  "Uttar Pradesh",
  "Bihar",
  "Madhya Pradesh",
  "Rajasthan",
  "Haryana",
  "Punjab",
  "Jharkhand",
  "Uttarakhand",
]
export const CATEGORIES = [
  "Sports",
  "News",
  "Kids",
  "Entertainment",
  "Music",
  "Regional",
  "Finance",
  "Lifestyle",
  "Gaming",
  "Education",
  "Shopping",
  "Utilities",
]
export const LANGUAGES = [
  "Hindi",
  "English",
  "Tamil",
  "Telugu",
  "Kannada",
  "Malayalam",
  "Bengali",
  "Marathi",
  "Gujarati",
  "Punjabi",
  "Odia",
]
export const AFFINITIES = [
  "Cricket fans",
  "Movie buffs",
  "Sports fans",
  "TV drama fans",
  "Regional cinema fans",
  "News readers",
  "Politics",
  "Investors",
  "Business news",
  "Romance drama fans",
  "Students",
  "Young parents",
  "Exam prep",
  "Auto intenders",
]
export const GENDERS = GENDER_LABELS.map(([, label]) => label)
export const AGES = AGE_LABELS.map(([, label]) => label)
export const INCOMES = INCOME_LABELS.map(([, label]) => label)

export const STATE_WEIGHT: Record<string, number> = {
  "Uttar Pradesh": 0.17,
  Maharashtra: 0.09,
  Bihar: 0.09,
  "West Bengal": 0.07,
  "Madhya Pradesh": 0.06,
  Rajasthan: 0.06,
  "Tamil Nadu": 0.06,
  Karnataka: 0.05,
  Gujarat: 0.05,
  "Andhra Pradesh": 0.04,
  Telangana: 0.03,
  Kerala: 0.03,
  Jharkhand: 0.03,
  Haryana: 0.02,
  Punjab: 0.02,
  Delhi: 0.02,
  Uttarakhand: 0.01,
}

export const OPEN_FILTERS: Filters = {
  platforms: [],
  media: [],
  environments: [],
  geos: [],
  categories: [],
  languages: [],
  cpmMin: 0,
  cpmMax: 1000,
  floorMin: 0,
  floorMax: 1000,
  affinities: [],
  genders: [],
  ages: [],
  incomes: [],
}

export type Scored = {
  property: Property
  ratesUsed: RateCard[]
  planningCpm: number
  floorCpm: number
  cpmLabel: string
  floorLabel: string
  indiaReach: number
  screenReach: number
  filteredReach: number
  formula: string
  assumption: string
}

function ratesPassing(property: Property, filters: Filters): RateCard[] {
  return property.rates.filter((rate) => {
    if (
      filters.environments.length > 0 &&
      !rate.environments.some((item) => filters.environments.includes(item))
    ) {
      return false
    }
    if (rate.planningCpm < filters.cpmMin || rate.planningCpm > filters.cpmMax) return false
    if (rate.floorCpm < filters.floorMin || rate.floorCpm > filters.floorMax) return false
    return true
  })
}

function geoMatches(property: Property, geos: string[]): boolean {
  return geos.some((geo) => {
    if (geo === "National") return property.national
    if (geo === "Top 8 metros") return property.metroShare > 0
    if (property.national) return true
    return (property.stateShare[geo] ?? 0) > 0
  })
}

export function geoFactor(property: Property, geos: string[]): number {
  if (geos.length === 0 || geos.includes("National")) return 1
  let factor = 0
  if (geos.includes("Top 8 metros")) factor = Math.max(factor, property.metroShare)
  const states = geos.filter((geo) => geo !== "Top 8 metros")
  if (states.length > 0) {
    const share = property.national
      ? states.reduce(
          (sum, state) => sum + (STATE_WEIGHT[state] ?? 0) * (property.stateSkew[state] ?? 1),
          0,
        )
      : states.reduce((sum, state) => sum + (property.stateShare[state] ?? 0), 0)
    factor = Math.max(factor, Math.min(0.95, share))
  }
  if (factor <= 0) return 0.01
  return Math.min(1, factor)
}

function selectedShare(
  selected: string[],
  pairs: ReadonlyArray<readonly [string, number]>,
): number {
  if (selected.length === 0) return 1
  const lookup = new Map(pairs)
  return selected.reduce((sum, label) => sum + (lookup.get(label) ?? 0), 0) / 100
}

export function matches(property: Property, filters: Filters, includeHeld: boolean): boolean {
  if (property.status === "held_out" && !includeHeld) return false
  if (
    filters.platforms.length > 0 &&
    !filters.platforms.some((item) => property.platforms.includes(item as Property["platforms"][number]))
  ) {
    return false
  }
  if (
    filters.media.length > 0 &&
    !filters.media.some((item) => property.media.some((media) => media.type === item))
  ) {
    return false
  }
  if (
    filters.categories.length > 0 &&
    !filters.categories.some((item) => property.categories.includes(item))
  ) {
    return false
  }
  if (
    filters.languages.length > 0 &&
    !filters.languages.some((item) => property.languages.some((language) => language.name === item))
  ) {
    return false
  }
  if (
    filters.affinities.length > 0 &&
    !filters.affinities.some((item) => property.affinities.includes(item))
  ) {
    return false
  }
  if (filters.geos.length > 0 && !geoMatches(property, filters.geos)) return false
  return ratesPassing(property, filters).length > 0
}

function screenReach(property: Property, rates: RateCard[], filters: Filters): number {
  if (filters.environments.length === 0 || rates.length !== 1) return property.unduplicatedReach
  return rates[0].reach
}

export function score(property: Property, filters: Filters): Scored {
  const ratesUsed = ratesPassing(property, filters)
  const planningValues = ratesUsed.map((rate) => rate.planningCpm)
  const floorValues = ratesUsed.map((rate) => rate.floorCpm)
  const planningCpm = average(planningValues)
  const floorCpm = Math.min(...floorValues)
  const indiaReach = property.unduplicatedReach
  const base = screenReach(property, ratesUsed, filters)
  const geo = geoFactor(property, filters.geos)
  const gender = selectedShare(
    filters.genders,
    GENDER_LABELS.map(([key, label]) => [label, property.gender[key]] as const),
  )
  const age = selectedShare(
    filters.ages,
    AGE_LABELS.map(([key, label]) => [label, property.age[key]] as const),
  )
  const income = selectedShare(
    filters.incomes,
    INCOME_LABELS.map(([key, label]) => [label, property.income[key]] as const),
  )
  const raw = base * geo * gender * age * income
  const filteredReach = raw > 0 ? Math.max(1, Math.round(raw)) : 0
  const steps = [`${formatPeople(base)} on the screened inventory`]
  if (geo !== 1) steps.push(`${formatPct(geo)} in the selected geography`)
  if (gender !== 1) steps.push(`${formatPct(gender)} in the selected gender`)
  if (age !== 1) steps.push(`${formatPct(age)} in the selected ages`)
  if (income !== 1) steps.push(`${formatPct(income)} in the selected income bands`)
  const cuts = [geo, gender, age, income].filter((item) => item !== 1).length
  return {
    property,
    ratesUsed,
    planningCpm,
    floorCpm,
    cpmLabel: rangeLabel(planningValues),
    floorLabel: rangeLabel(floorValues),
    indiaReach,
    screenReach: base,
    filteredReach,
    formula: `${steps.join(" × ")} = ${formatPeople(filteredReach)}`,
    assumption:
      cuts > 1
        ? "Geography, gender, age and income are multiplied. That assumes the cuts are independent. This file has no cross-tab, so women 25–34 in metros is not a measured cell."
        : "One cut is applied to the screen reach. It is still an estimate, not a panel cell.",
  }
}

function average(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function rangeLabel(values: number[]): string {
  const low = Math.min(...values)
  const high = Math.max(...values)
  if (low === high) return `₹${Math.round(low).toLocaleString("en-IN")}`
  return `₹${Math.round(low).toLocaleString("en-IN")}–${Math.round(high).toLocaleString("en-IN")}`
}

export function results(filters: Filters, includeHeld: boolean): Scored[] {
  return PROPERTIES.filter((property) => matches(property, filters, includeHeld)).map((property) =>
    score(property, filters),
  )
}

export function heldThatFit(filters: Filters): Property[] {
  return PROPERTIES.filter(
    (property) => property.status === "held_out" && matches(property, filters, true),
  )
}

export function averageCpm(rows: Scored[]): number {
  const planned = rows.filter((row) => row.property.status === "plannable")
  if (planned.length === 0) return 0
  return average(planned.map((row) => row.planningCpm))
}

const CLEARABLE: Array<[keyof Filters, string]> = [
  ["platforms", "Platform"],
  ["media", "Media type"],
  ["environments", "Environment"],
  ["geos", "Geography"],
  ["categories", "Content category"],
  ["languages", "Language"],
  ["affinities", "Affinity"],
  ["genders", "Gender"],
  ["ages", "Age"],
  ["incomes", "Household income"],
]

export function loosenHint(filters: Filters, includeHeld: boolean): string {
  const current = results(filters, includeHeld)
  if (current.length > 0) return ""
  let bestLabel = ""
  let bestCount = -1
  for (const [key, label] of CLEARABLE) {
    const value = filters[key]
    if (!Array.isArray(value) || value.length === 0) continue
    const next = { ...filters, [key]: [] }
    const count = results(next, includeHeld).length
    if (count > bestCount) {
      bestCount = count
      bestLabel = label
    }
  }
  if (filters.cpmMin !== 0 || filters.cpmMax !== 1000) {
    const count = results({ ...filters, cpmMin: 0, cpmMax: 1000 }, includeHeld).length
    if (count > bestCount) {
      bestCount = count
      bestLabel = "Planning CPM"
    }
  }
  if (filters.floorMin !== 0 || filters.floorMax !== 1000) {
    const count = results({ ...filters, floorMin: 0, floorMax: 1000 }, includeHeld).length
    if (count > bestCount) {
      bestCount = count
      bestLabel = "Floor CPM"
    }
  }
  if (bestCount <= 0) {
    return "Nothing matches even if any one filter is removed. Clear all, then add the filters back one at a time."
  }
  return `Nothing matches. Loosen ${bestLabel}: removing it brings back ${bestCount} ${bestCount === 1 ? "property" : "properties"}.`
}
