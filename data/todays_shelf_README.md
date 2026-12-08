# Today's shelf: who still sorts perfume by gender? (snapshot, 8 Dec 2026)

Final file for the site: `todays_shelf_fragrance_nav_2026-12.csv` (57 rows: 23 retailers, 34 brand sites incl. Korean, Taiwanese and Japanese versions of the same brands). Every crawler row was read twice by independent passes. `confidence` says whether the passes agreed.

## Columns
- `gender_nav`: **yes** = women/men are menu categories. **coded** = gender carried by perfume vs cologne/aftershave, without the words. **gifting only** = her/him appears only in gift merchandising, the shop itself is not split. **no** = no gender anywhere in fragrance nav. **unverified** = could not confirm.
- `unisex_bucket` (retailers): whether a third "unisex / neutral / genderless" box exists.
- `segment` (brands): heritage couture/fashion vs niche-luxury / niche-lifestyle / DTC. `parent_brand` shows group owner where known.
- `labels_original` is copied from the menu in the site's language; `labels_english` is my translation.

## Headline numbers (v2)
- Retailers: 20 of 21 checked use gender (17 yes, 3 coded). The one exception is Olive Young's *export* site, while its Korean home site splits 여성/남성/유니섹스.
- Brands: every niche or lifestyle house checked (Le Labo, Byredo, Diptyque, Aesop, Glossier, Tamburins, Nonfiction, Granhand, and Jo Malone's KR/TW/JP sites) has no gender nav; Jo Malone, Margiela and Tom Ford mention her/him only in gifting.
- Heritage houses keep the split in every region checked: Chanel US/KR/JP, Gucci US/KR, YSL US/KR, Dior US, Kenzo, Calvin Klein, Issey Miyake.
- New pattern from Asia: at SOGO Taiwan, Isetan and @cosme, **only men get their own box** ("男仕香氛", "メンズ"); women are the unmarked default.

## What the data says (v1 notes, still hold)
1. **Retailers, East and West, all still sort by gender.** 18 of 19 lead with women/men (the 19th, Olive Young Global, wasn't checked). This holds in the US (Sephora, Ulta, Nordstrom), Europe (Douglas "Damendüfte/Herrendüfte", Sephora France "femme/homme"), Korea (Olive Young, SSG "여성향수/남성향수") and Taiwan (Watsons "女性/男性/中性香水").
2. **"Unisex" became a third box, not the end of boxes.** 13 retailers add a unisex bucket next to women and men. Sephora US now labels it "Unisex / Genderless". Some retailers code gender without saying it: perfume vs cologne (Nordstrom, Macy's), perfume vs aftershave (Boots, Selfridges).
3. **The real split is niche vs heritage, not West vs East.** Niche and "lifestyle" houses sort by scent family, format or collection: Le Labo, Byredo, Diptyque, Margiela Replica, Aesop, Glossier, Tamburins, Nonfiction, Granhand. Heritage fashion houses still split women/men: Chanel, Dior, Gucci, Kenzo, YSL, Calvin Klein.
4. **Within heritage houses, genderless is a luxury tier.** Their premium lines are sold without gender: Les Exclusifs de Chanel, Dior La Collection Privée, YSL Le Vestiaire des Parfums, Gucci The Alchemist's Garden. The everyday lines stay gendered.
5. **The irony case:** Selfridges ran a gender-neutral "Agender" store in 2015 and still sorts fragrance into "Womens perfume / Mens aftershave". CK One, the 1994 shared scent, sits under calvinklein.us/en/**women**/fragrance.
6. **Jo Malone is a soft "no".** Its colognes are "for women and men" and sorted by scent family (Fresh & Citrus, Warm & Woody), but there is a men's gifting landing page.

This fits the thesis line "the labels changed faster than the scents": where brands control the shelf, the label went away. At the shared shelf, it stays.

## Ways to show it in the story
- **Two shelves.** One scroll step shows the same bottles twice: arranged on a retailer shelf (women | men | unisex) and then re-sorted on the brand's own site (by scent family). The bottles slide from one arrangement to the other. This is the strongest single image.
- **Nav-bar wall.** A grid of real menu labels set as type ("Damendüfte", "남성향수", "中性香水", "Unisex / Genderless"), coloured by gendered, unisex or neutral. It makes the multilingual sameness visible.
- **Beeswarm / dot strip.** One dot per site, x = gendered → partial → none, split into retailer and brand rows, coloured by region. It shows retailers piling up at "gendered" and brands spreading to "none".
- **Within-house ladder.** For Chanel, Dior, YSL and Gucci: the main line sits in gendered boxes, and the private collection sits outside them. "Genderless costs more."
- **Timeline coda.** `label_milestones.csv` could add a short epilogue to era 4 (CK One 1994, Agender 2015, Gucci 2019, today's snapshot).

## Caveats
- One snapshot from US/English sites where possible; regional sites can differ (e.g. Chanel KR, Jo Malone KR).
- "crawler" rows quote labels the crawler saw. I spot-checked Sephora, Ulta and Jo Malone myself, not every row.
- Founding years for Le Labo/Byredo (2006) are from memory, flagged in the CSV.
