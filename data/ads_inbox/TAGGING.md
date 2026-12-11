# Tagging rules for new ads

New ads are tagged by Claude; the 231 thesis ads were tagged by GPT-4o (`legacy/ad/test.py`).
These rules keep the two comparable. They come from a blind test on 11 Dec 2026: Claude tagged
10 thesis ads (1890–2023) from the image alone, then compared with GPT-4o's tags.

## Calibration result (10 thesis ads)

| Field | Agreement | Notes |
| --- | --- | --- |
| People count | 9 / 10 | GPT-4o missed a faint man behind the woman (Houbigant 1940) |
| People's genders | 8 / 10 | Also CK Obsession 1985: GPT-4o "unclear" for a clearly male body |
| Nudity | 9 / 10 | JPG Divine 2023: GPT-4o "no" for a strapless corset; Claude "partial" |
| Suggestiveness | 7 / 10 | Disagreed both ways (Miss Dior 1970, Omar Sharif 1991, JPG Divine 2023), no lean either way |
| Interaction | 8 / 10 | GPT-4o said "none" for two people facing each other (Lance 1890) |
| Mood tags | 1.3 of 5 shared | Free wording differs; this is the real gap |

The fixed categories agree about as often as two human coders usually do (70–90%), with no
systematic lean, so old and new ads can sit in the same charts. The free-text mood and
emotion tags are not comparable unless they come from the same word list, and the
"emotions, women vs men" chart counts them, hence rule 4.

## Rules

1. **People**: count everyone visible, including background or faint figures. Gender is
   `woman`, `man` or `unclear`; use `unclear` only when the body and face really don't say.
2. **Nudity**: `no` = clothed; `partial` = bare shoulders/back/torso, underwear, swimwear, strapless;
   `yes` = nude or implied nude.
3. **Suggestiveness**: `neutral` = no sexual cue; `suggestive` = sexualised pose, gaze, skin or
   copy about seduction; `intimate` = bodies touching sexually or nude together. Only these three.
4. **Mood (5) and emotion (5 per person) tags**: pick from the thesis's own most-used words below.
   Add a new word only when none fits, and at most one per list.
5. **Interaction**: `none` (no people), `alone`, `romantic` (two people with a romantic or
   flirtatious exchange), `group` (three or more). Only these four.
6. **Facial expression**: one of the common thesis values (neutral, smiling, serious, seductive,
   serene, confident, playful, thoughtful, hidden face, not visible).

### Mood words (thesis top 40)
elegant, luxurious, sophisticated, classic, romantic, vintage, intimate, artistic, stylish, sensual,
bold, mysterious, alluring, glamorous, chic, timeless, refined, playful, passionate, intriguing,
masculine, dreamy, classy, seductive, charming, intense, modern, graceful, feminine, serene, floral,
vibrant, confident, youthful, fashionable, warm, provocative, natural, whimsical

### Emotion words (thesis top 40)
confident, elegant, calm, intimate, romantic, serene, poised, sensual, relaxed, mysterious, alluring,
composed, focused, content, happy, playful, sophisticated, graceful, intense, bold, stylish,
thoughtful, glamorous, seductive, passionate, engaged, affectionate, joyful, close, strong,
connected, warm, dreamy, serious, artistic, refined, gentle, curious, assertive, charming
