export type Confidence = "High" | "Medium" | "Low"
export type ValueStatus = "known" | "estimated" | "corrected"

export type Note = {
  status: ValueStatus
  confidence: Confidence
  method: string
}

export type SourceRow = {
  name: string
  type: string
  cpm: number
  monthlyUsers: number
}

export type RateCard = {
  environments: Array<"App" | "OTT" | "CTV" | "Web/mWeb">
  rawCpm: number
  planningCpm: number
  floorCpm: number
  reach: number
  priceFlag?: "possible_default" | "outlier" | "template"
  priceNote: Note
  reachNote: Note
}

export type LanguageRole = {
  name: string
  role: "primary" | "listed"
}

export type MediaRole = {
  type: "Display" | "Video"
  role: "primary" | "secondary"
}

export type Property = {
  id: string
  name: string
  publisher: string
  origin: "indian" | "foreign" | "foreign_device_india"
  status: "plannable" | "held_out"
  heldReason?: string
  caution?: string
  sourceRows: SourceRow[]
  platforms: Array<"Android" | "iOS" | "Web" | "CTV/Smart TV">
  platformNote: Note
  media: MediaRole[]
  mediaNote: Note
  rates: RateCard[]
  unduplicatedReach: number
  reachNote: Note
  national: boolean
  metroShare: number
  stateShare: Record<string, number>
  stateSkew: Record<string, number>
  geoNote: Note
  categories: string[]
  categoryNote: Note
  languages: LanguageRole[]
  languageNote: Note
  gender: { male: number; female: number; unknown: number }
  genderNote: Note
  age: { a18: number; a25: number; a35: number; a45: number; a55: number }
  ageNote: Note
  income: { premium: number; upper: number; middle: number; lower: number; value: number }
  incomeNote: Note
  affinities: string[]
  affinityNote: Note
}

export type Filters = {
  platforms: string[]
  media: string[]
  environments: string[]
  geos: string[]
  categories: string[]
  languages: string[]
  cpmMin: number
  cpmMax: number
  floorMin: number
  floorMax: number
  affinities: string[]
  genders: string[]
  ages: string[]
  incomes: string[]
}

export const AGE_LABELS = [
  ["a18", "18–24"],
  ["a25", "25–34"],
  ["a35", "35–44"],
  ["a45", "45–54"],
  ["a55", "55+"],
] as const

export const INCOME_LABELS = [
  ["premium", "Premium (₹1,00,000+)"],
  ["upper", "Upper-Middle (₹60,000–99,999)"],
  ["middle", "Middle (₹30,000–59,999)"],
  ["lower", "Lower-Middle (₹15,000–29,999)"],
  ["value", "Value (under ₹15,000)"],
] as const

export const GENDER_LABELS = [
  ["male", "Male"],
  ["female", "Female"],
  ["unknown", "Unknown"],
] as const
