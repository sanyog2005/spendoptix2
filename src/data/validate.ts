import { PROPERTIES } from "./inventory.ts"
import { TEST_BRIEF, parseBrief } from "../lib/brief.ts"
import { AFFINITIES, LANGUAGES, results } from "../lib/query.ts"

function fail(errors: string[], message: string) {
  errors.push(message)
}

export function validateInventory(): void {
  const errors: string[] = []
  const ids = new Set<string>()
  const prints = new Set<string>()
  let sourceRows = 0

  for (const property of PROPERTIES) {
    if (ids.has(property.id)) fail(errors, `duplicate id ${property.id}`)
    ids.add(property.id)
    sourceRows += property.sourceRows.length
    const gender = property.gender.male + property.gender.female + property.gender.unknown
    const age = property.age.a18 + property.age.a25 + property.age.a35 + property.age.a45 + property.age.a55
    const income =
      property.income.premium +
      property.income.upper +
      property.income.middle +
      property.income.lower +
      property.income.value
    if (gender !== 100) fail(errors, `${property.id} gender sums to ${gender}`)
    if (age !== 100) fail(errors, `${property.id} age sums to ${age}`)
    if (income !== 100) fail(errors, `${property.id} income sums to ${income}`)
    const print = JSON.stringify({ g: property.gender, a: property.age, i: property.income })
    if (prints.has(print)) fail(errors, `${property.id} copies another audience split`)
    prints.add(print)
    if (property.unduplicatedReach <= 0) fail(errors, `${property.id} has no reach`)
    if (property.metroShare <= 0 || property.metroShare > 1) {
      fail(errors, `${property.id} metro share is ${property.metroShare}`)
    }
    const stateSum = Object.values(property.stateShare).reduce((sum, value) => sum + value, 0)
    if (stateSum > 1) fail(errors, `${property.id} state shares sum to ${stateSum}`)
    for (const language of property.languages) {
      if (!LANGUAGES.includes(language.name)) fail(errors, `${property.id} language ${language.name}`)
    }
    for (const affinity of property.affinities) {
      if (!AFFINITIES.includes(affinity)) fail(errors, `${property.id} affinity ${affinity}`)
    }
    for (const card of property.rates) {
      if (card.floorCpm > card.rawCpm) fail(errors, `${property.id} floor above raw CPM`)
      if (card.floorCpm > card.planningCpm) fail(errors, `${property.id} floor above planning CPM`)
      if (card.planningCpm > card.rawCpm) fail(errors, `${property.id} planning CPM above raw`)
      if (card.reach <= 0) fail(errors, `${property.id} rate reach is zero`)
    }
    if (property.status === "held_out" && !property.heldReason) {
      fail(errors, `${property.id} is held out without a reason`)
    }
  }

  if (PROPERTIES.length !== 25) fail(errors, `expected 25 properties, got ${PROPERTIES.length}`)
  if (sourceRows !== 30) fail(errors, `expected 30 source rows, got ${sourceRows}`)
  if (PROPERTIES.filter((property) => property.status === "plannable").length !== 19) {
    fail(errors, "expected 19 plannable properties")
  }

  const hotstar = PROPERTIES.find((property) => property.id === "jiohotstar")
  const names = hotstar?.languages.map((language) => language.name) ?? []
  if (!names.includes("Tamil") || !names.includes("Telugu") || !names.includes("Hindi")) {
    fail(errors, "JioHotstar is missing Hindi, Tamil or Telugu")
  }
  if (PROPERTIES.filter((property) => property.name === "JioHotstar").length !== 1) {
    fail(errors, "JioHotstar should appear once")
  }
  if (PROPERTIES.filter((property) => property.id === "aajtak").length !== 1) {
    fail(errors, "Aaj Tak should appear once")
  }

  const filters = parseBrief(TEST_BRIEF)
  const ranked = results(filters, false).sort((a, b) => b.filteredReach - a.filteredReach)
  const order = ranked.map((row) => row.property.id)
  const expected = ["jiohotstar", "zee5", "dramabox", "jiotv", "sunnxt", "samsung"]
  if (order.slice(0, 6).join() !== expected.join()) {
    fail(errors, `brief order ${order.join(" > ")}`)
  }
  for (const blocked of ["eenadu", "viki", "plex", "moneycontrol", "cricbuzz", "hindustantimes"]) {
    if (order.includes(blocked)) fail(errors, `${blocked} should not match the test brief`)
  }
  const hotstarRow = ranked.find((row) => row.property.id === "jiohotstar")
  if (hotstarRow && hotstarRow.screenReach !== 350_000_000) {
    fail(errors, `JioHotstar screen reach ${hotstarRow.screenReach}`)
  }
  const aaj = ranked.find((row) => row.property.id === "aajtak")
  if (aaj && aaj.screenReach !== 15_000_000) {
    fail(errors, `Aaj Tak video reach should be the app cell, got ${aaj?.screenReach}`)
  }

  if (errors.length > 0) {
    throw new Error(errors.join("\n"))
  }
}
