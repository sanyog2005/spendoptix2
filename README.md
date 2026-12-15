# SpendOptix inventory explorer

A planner can filter Indian OTT, CTV, app and web inventory, see who still matches, and read how each number was made. The input is the 30-row file in `data/properties.csv`. Nothing in that file was treated as already correct.

```
npm install
npm start
```

Open the localhost URL Vite prints. No login. `npm test` checks that splits sum to 100, floors stay at or below the file CPM, duplicate rows were collapsed, and the test brief ranks in the order below.

## What changed in the data

Thirty rows become 25 properties. Nineteen can be planned. Six stay in the file and off the default list.

Collapsed, because adding them would sell the same people twice:

- JioHotstar OTT and CTV. Planning reach is 350 million. The 35 million CTV cell is the TV slice, not extra reach. A June 2026 company claim of more than 500 million users is a different definition, so it was not substituted.
- ZEE5 OTT (79 million) and CTV (7.5 million).
- JioTV+, the misspelled CTV row, and Jio Setup Box. Jio's own page says JioTV+ is the app on the set-top box. Planning reach is 18 million. The 15 million box row was not added. The OTT label in the file is the same product, so the price used is the ₹165 CTV card.
- Aaj Tak's live-TV app and aajtak.in. A video plan uses the app's 15 million and ₹110. The site's 70 million is kept for web only and may be visits. The two figures are not added.

Held out, with the reason on the row:

- Viki and Plex do not sell Indian audiences.
- Coolita Channel, TCL Channel and MovieArk have no established India lineup. Samsung TV Plus and Xiaomi TV+ do, so those stay.
- BrowseHere is a TV browser. Its listing says it does not supply channels.

Other handling:

- Samsung's ₹330 is past the CTV range in this file. Planning CPM is ₹245. The raw ₹330 stays visible.
- Eight web rows are priced at exactly ₹70. The price is kept and marked as a possible default.
- DramaBox and Fun Drama repeat ₹155, and Soda Reels repeats ₹110. Those prices are kept and marked as possible templates.
- Floor CPM is 70% of the planning CPM, rounded to ₹5, and is never above the file CPM. It is a rule, not a publisher's floor.
- JioHotstar carries Hindi, English, Tamil, Telugu, Malayalam, Marathi, Kannada and Gujarati, so a Tamil or Telugu filter still finds it. English is not added to a property just because the menu is English. Eenadu stays Telugu only.

Gender, age and income are planning priors. They differ by property. They are marked estimated, mostly at low confidence. They are not a panel.

## The test brief

"Reach women 25–34 in metros, Hindi and English, on premium video, under ₹250 CPM."

Paste it and choose **Read the brief**. That sets women, ages 25–34, the top 8 metros (Mumbai, Delhi, Bengaluru, Hyderabad, Chennai, Kolkata, Pune, Ahmedabad), Hindi or English, video, OTT or CTV, and a ₹250 cap. Language choices combine with OR, as the brief requires.

The list is sorted by that slice of reach:

1. JioHotstar. Hindi and English video, both screens under ₹250, and a base large enough that the female 25–34 metro slice is still about 2.4 crore.
2. ZEE5. Hindi is a real catalogue language. English is not tagged, and it still matches because the language filter is OR.
3. DramaBox. It matches the filters and should not be booked as premium Indian video. The India listing does not declare Hindi, the 7.35 million is unchecked, and the young-female prior is what pushes it up.
4. JioTV+ on the set-top box. Hindi video under ₹250, older and more of a household than a 25–34 phone plan.
5. Sun NXT. It matches because Hindi is one of seven languages. The audience is still the South.
6. Samsung TV Plus, on the corrected ₹245, then Aaj Tak's app, then Xiaomi TV+.

Web news such as Moneycontrol, Hindustan Times and Cricbuzz does not appear. Premium video here means OTT or CTV video, not a news site with a player. Eenadu does not appear, because it is Telugu.

The filtered reach multiplies screen reach by the geography, gender, age and income cuts. Those cuts are assumed to be independent. The drawer says so. There is no measured women-by-age-by-metro cell.

## How the screen works

Filters stay on the page. Apply updates the results. Clear all resets them. The count and the average planning CPM are for the rows in front of you. Every numeric column sorts. If nothing matches, the empty state names the single filter that would bring the most rows back.

A budget uses budget ÷ CPM × 1,000 and shows the frequency against the filtered reach. It does not invent avails. Shortlist is kept in the browser. CSV export covers the current results or the shortlist.

Auto intenders is in the affinity list because planners ask for it. No row in this file supports it, so that filter correctly returns nothing.

## Sources and tools

Checked on 15 Dec 2026. Languages and identity come from the India App Store listing for JioHotstar, JioStar's 2 Sep 2026 release, zee5.com/global/aboutus, sun.in, jio.com's set-top pages, Samsung India's TV Plus launch and channel sheet, Xiaomi India's TV+ description, and the Play listings for DramaBox, Soda Reels, Fun Drama, BrowseHere and MovieArk. A 2 Oct 2026 India App Store read is the source for DramaBox not declaring Hindi.

Audience percentages, metro shares and the 70% floor rule are mine. They are labeled in the drawer.

Built in Cursor with Grok 4.7 on 15 Dec 2026. The agent structured the app, applied the cleaning rules, and drafted the priors. The public pages above were checked before a row was kept, merged or held out.
