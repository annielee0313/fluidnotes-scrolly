# Ads inbox

New perfume ads to add to the archive. The thesis ads in `legacy/` are never changed;
new ones live here and are merged in by `npm run prepare-data`.

## 1. Add an ad (you)

**One image per perfume: the key visual.** Today a campaign is dozens of posts, film stills and
behind-the-scenes shots, so pick the one the brand led with at launch: the main still on its press
release, or the image trade press ran first. Prefer the print ad (product and logo in frame) over film
stills or behind-the-scenes photos. A his-and-hers pair sold with one shared image stays one image with
two rows (as the thesis did for Dolce & Gabbana 1992).

1. Save the image in this folder as `YEAR-brand-name.jpg` (or .png / .webp), e.g. `2019-gucci-memoire.jpg`.
   Use the largest clean version you can find, without watermarks or extra crops.
2. Add one row to `ads_inbox.csv` (open it in Excel, Numbers or Google Sheets and export as CSV):

| column | what to write | example |
| --- | --- | --- |
| `file` | the image file name in this folder | `2019-gucci-memoire.jpg` |
| `name` | perfume name | `Mémoire d'une Odeur` |
| `brand` | brand | `Gucci` |
| `year` | year of the ad (not the launch year, if they differ) | `2019` |
| `target` | who the perfume is sold to: `women`, `men` or `unisex` | `unisex` |
| `country` | country of the brand, lowercase with dashes | `italy` |
| `source_url` | page you took the image from | `https://…` |
| `credit` | photographer / agency, if known | `Glen Luchford` |
| `fragrantica_url` | the perfume's Fragrantica page, optional | `https://www.fragrantica.com/perfume/…` |
| `note` | anything I should know, optional | `same campaign as row 12, men's version` |

One image used for both a women's and a men's scent: add two rows with the same file and different `target`.

## 2. Analyse (Claude)

Ask Claude to "analyse the ads inbox". Run `npm run inbox` any time to see what's waiting.

For every row not yet in `data/ads_recent.json`, Claude looks at the image and fills in
the same fields as the thesis analysis (`legacy/ad/test.py`):

- description (1–2 sentences) and the ad's copy (text in the image)
- people count; for each person: gender (man / woman / unclear), facial expression, pose or action, 5 emotion tags
- nudity (no / partial / yes), sexual suggestiveness (neutral / suggestive / intimate)
- interaction (none / alone / romantic / group), 5 mood tags
- top / middle / base notes from the Fragrantica page, when given

Tags follow [TAGGING.md](TAGGING.md): fixed categories as defined there, and mood/emotion words
from the thesis's own vocabulary so the emotion chart stays comparable.

Each record is marked `"source_added": "<date>"` and `"analysis_by": "claude"` so it can be told
apart from the GPT-4o thesis analysis.

## 3. Publish

```bash
npm run prepare-data   # merge thesis + new ads into public/data/ads.json
npm run thumbs         # make small web copies of the new images
npm run prepare-data   # again, to pick up the new image sizes
```

## Image rights

Campaign images are copyrighted. Prefer official brand / group press pages, then trade press
that ran the official stills with credit. Avoid Pinterest, Instagram and fan accounts. Always
fill in `source_url` and `credit`; the site shows them in each ad's detail view.
