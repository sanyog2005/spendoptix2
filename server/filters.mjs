const ALLOWED = {
  platforms: ["Android", "iOS", "Web", "CTV/Smart TV"],
  media: ["Display", "Video"],
  environments: ["App", "OTT", "CTV", "Web/mWeb"],
  geos: [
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
  ],
  categories: [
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
  ],
  languages: [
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
  ],
  affinities: [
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
  ],
  genders: ["Male", "Female", "Unknown"],
  ages: ["18–24", "25–34", "35–44", "45–54", "55+"],
  incomes: [
    "Premium (₹1,00,000+)",
    "Upper-Middle (₹60,000–99,999)",
    "Middle (₹30,000–59,999)",
    "Lower-Middle (₹15,000–29,999)",
    "Value (under ₹15,000)",
  ],
}

function list(value, allowed) {
  const items = Array.isArray(value) ? value : []
  return [...new Set(items.filter((item) => allowed.includes(item)))]
}

function amount(value, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(1000, Math.max(0, number))
}

export function emptyFilters() {
  return {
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
    cpmMin: 0,
    cpmMax: 1000,
    floorMin: 0,
    floorMax: 1000,
  }
}

export function sanitizeFilters(raw) {
  const source = raw && typeof raw === "object" ? raw : {}
  return {
    platforms: list(source.platforms, ALLOWED.platforms),
    media: list(source.media, ALLOWED.media),
    environments: list(source.environments, ALLOWED.environments),
    geos: list(source.geos, ALLOWED.geos),
    categories: list(source.categories, ALLOWED.categories),
    languages: list(source.languages, ALLOWED.languages),
    affinities: list(source.affinities, ALLOWED.affinities),
    genders: list(source.genders, ALLOWED.genders),
    ages: list(source.ages, ALLOWED.ages),
    incomes: list(source.incomes, ALLOWED.incomes),
    cpmMin: amount(source.cpmMin, 0),
    cpmMax: amount(source.cpmMax, 1000),
    floorMin: amount(source.floorMin, 0),
    floorMax: amount(source.floorMax, 1000),
  }
}

export const BRIEF_SYSTEM = `You turn a media planner's sentence into filter JSON for an Indian ad-inventory explorer.
Return only a JSON object with these keys:
platforms, media, environments, geos, categories, languages, affinities, genders, ages, incomes, cpmMin, cpmMax, floorMin, floorMax.
Allowed values:
platforms: Android, iOS, Web, CTV/Smart TV
media: Display, Video
environments: App, OTT, CTV, Web/mWeb
geos: National, Top 8 metros, Maharashtra, Delhi, Karnataka, Tamil Nadu, Telangana, Andhra Pradesh, West Bengal, Gujarat, Kerala, Uttar Pradesh, Bihar, Madhya Pradesh, Rajasthan, Haryana, Punjab, Jharkhand, Uttarakhand
categories: Sports, News, Kids, Entertainment, Music, Regional, Finance, Lifestyle, Gaming, Education, Shopping, Utilities
languages: Hindi, English, Tamil, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Odia
affinities: Cricket fans, Movie buffs, Sports fans, TV drama fans, Regional cinema fans, News readers, Politics, Investors, Business news, Romance drama fans, Students, Young parents, Exam prep, Auto intenders
genders: Male, Female, Unknown
ages: 18–24, 25–34, 35–44, 45–54, 55+
incomes: Premium (₹1,00,000+), Upper-Middle (₹60,000–99,999), Middle (₹30,000–59,999), Lower-Middle (₹15,000–29,999), Value (under ₹15,000)
Rules:
- Use only allowed values. Leave an array empty when the sentence does not ask for it.
- Women, ladies, female audiences mean Female. Men means Male.
- Big cities, metros, top cities mean Top 8 metros.
- Premium video, OTT, streaming, CTV, connected TV, or "on TV" for video means media Video and environments OTT and CTV.
- A news site, display, or banners means Display and environment Web/mWeb unless they also ask for OTT or CTV.
- "Hindi and English" means both languages. The screen treats languages as OR.
- Add an affinity only when the sentence names that interest, such as cricket, investors, or parents. Watching shows or video is not an affinity.
- Under, below, cheaper than, or max N rupees means cpmMax and floorMax are that number. cpmMin and floorMin stay 0 unless they ask for a minimum.
- Late twenties means 25–34. Teen or college-age means 18–24.
- Do not add a filter the sentence did not imply.`

export const CHAT_SYSTEM = `You are the helper inside SpendOptix's inventory explorer. Answer in short plain sentences. You explain the screen, the words, and the plan dashboard. You do not change filters. The brief box does that.

Facts you can rely on:
- The file has 30 rows. They collapse to 25 properties. 19 can be planned. 6 are held out: Viki, Plex, Coolita Channel, BrowseHere, TCL Channel, and MovieArk. Held-out rows are hidden until "Show held-out rows" is ticked. The reason is in the drawer.
- JioHotstar, ZEE5, JioTV+ (including the set-top box), and Aaj Tak are each one property. Their reaches are not added.
- Inside one filter, choices combine with OR. Different filters combine with AND.
- Gender, age, income, and geography cut the reach. They do not remove a property that still has some of that audience.
- Filtered reach multiplies those cuts. That assumes the cuts are independent. There is no measured women-by-age-by-metro cell.
- Floor CPM is 70% of the planning CPM, rounded to ₹5, and never above the file price. It is a planning rule, not a publisher floor.
- Samsung's file price is ₹330. Planning CPM is ₹245 because ₹330 is an outlier.
- Eight web rows are priced at exactly ₹70 and flagged as a possible default.
- Premium video means OTT or CTV video, not a news site with a video player.
- The shortlist screen splits a budget across shortlisted rows. Impressions are budget × share ÷ CPM × 1,000. The reach total on that screen is a sum, not a deduplicated audience.
- Charts show budget share, impressions, filtered reach, CPM against floor, and the women and 25–34 shares.
- Every estimated number is marked High, Medium, or Low in the property drawer.

If you are unsure, say so. Do not invent a reach or a price.`
