import type { Filters } from "../data/types.ts"
import { OPEN_FILTERS } from "./query.ts"

export const TEST_BRIEF =
  "Reach women 25–34 in metros, Hindi and English, on premium video, under ₹250 CPM."

const LANGUAGES = [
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

const CATEGORIES: Array<[string, RegExp]> = [
  ["News", /\bnews\b/],
  ["Sports", /\bcricket\b|\bsports?\b/],
  ["Kids", /\bkids\b|\bchildren\b/],
  ["Entertainment", /\bentertainment\b|\bmovies?\b|\bdrama\b/],
  ["Music", /\bmusic\b/],
  ["Finance", /\bfinance\b|\bmarkets?\b|\binvest/],
  ["Education", /\beducation\b|\bcbse\b|\bexam\b/],
  ["Gaming", /\bgaming\b|\bgames\b/],
]

export function parseBrief(text: string): Filters {
  const filters: Filters = {
    ...OPEN_FILTERS,
    platforms: [],
    media: [],
    environments: [],
    geos: [],
    categories: [],
    languages: [],
    affinities: [],
    genders: [],
    ages: [],
    incomes: [],
  }
  const source = text.toLowerCase()

  if (/\bwomen\b|\bfemale\b/.test(source)) filters.genders.push("Female")
  else if (/\bmen\b|\bmale\b/.test(source)) filters.genders.push("Male")

  if (/18\s*[-–]\s*24/.test(source)) filters.ages.push("18–24")
  if (/25\s*[-–]\s*34/.test(source)) filters.ages.push("25–34")
  if (/35\s*[-–]\s*44/.test(source)) filters.ages.push("35–44")
  if (/45\s*[-–]\s*54/.test(source)) filters.ages.push("45–54")
  if (/55\s*\+|over\s*55|55\s*plus/.test(source)) filters.ages.push("55+")

  if (/top\s*8|\bmetros?\b/.test(source)) filters.geos.push("Top 8 metros")
  if (/\bnational\b|\ball india\b/.test(source)) filters.geos.push("National")

  for (const language of LANGUAGES) {
    if (source.includes(language.toLowerCase())) filters.languages.push(language)
  }

  if (/premium video/.test(source)) {
    filters.media.push("Video")
    filters.environments.push("OTT", "CTV")
  } else if (/\bvideo\b/.test(source)) {
    filters.media.push("Video")
  }
  if (/\bdisplay\b/.test(source)) filters.media.push("Display")

  if (/\bandroid\b/.test(source)) filters.platforms.push("Android")
  if (/\bios\b|\biphone\b/.test(source)) filters.platforms.push("iOS")
  if (/\bctv\b|\bsmart tv\b/.test(source)) filters.platforms.push("CTV/Smart TV")
  if (/\bweb\b|\bmweb\b/.test(source) && !/premium video/.test(source)) filters.platforms.push("Web")

  for (const [category, pattern] of CATEGORIES) {
    if (pattern.test(source)) filters.categories.push(category)
  }

  const cap = source.match(/(?:under|below|less than|max(?:imum)?)\s*₹?\s*(\d{2,4})/)
  if (cap) {
    const amount = Number(cap[1])
    filters.cpmMax = amount
    filters.floorMax = amount
  }
  const floorMin = source.match(/(?:over|above|at least|min(?:imum)?)\s*₹?\s*(\d{2,4})/)
  if (floorMin && !cap) {
    filters.cpmMin = Number(floorMin[1])
  }

  return filters
}
