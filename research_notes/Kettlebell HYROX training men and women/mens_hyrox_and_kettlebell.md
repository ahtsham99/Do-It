# Men's HYROX Racing and Kettlebell Training (companion to the women-focused notes)

> **Method and confidence note (30 Nov 2026, season 2026/27):** Every full-page fetch was blocked by the session network policy: hyrox.com, redbull.com, hyroxinsider.com and hyroxdatalab.com all returned ENOTFOUND. Everything below comes from **web-search result snippets and search-engine summaries** of the cited pages. I could not read the official HYROX rulebook text. Confidence is flagged per item. Read this alongside `../Kettlebell HYROX training for women/hyrox_format.md` (race format, penalties, the 2026/27 rule that an incomplete station means disqualification, women's loads) and `kettlebell_library.md` (exercise library, StrongFirst bell chart, men's starting weights per exercise). This note does not repeat those.

## 1. Men Open / Men Pro / Doubles weights and standards for every station

### Takeaway
Station by station, the men's loads are:
- **Sled push:** 152 kg (Open), 202 kg (Pro)
- **Sled pull:** 103 kg (Open), 153 kg (Pro)
- **Farmers carry:** 2 x 24 kg (Open), 2 x 32 kg (Pro)
- **Sandbag:** 20 kg (Open), 30 kg (Pro)
- **Wall ball:** 6 kg (Open), 9 kg (Pro), both to a 3.0 m (10 ft) target, 100 reps

All four values the brief asked about for Men Pro (153 kg sled pull, 2 x 32 kg farmers carry, 30 kg sandbag, 9 kg wall ball) are now supported by search snippets of Red Bull and PUMA pages. That is **medium-high confidence**, not checked against the 26/27 rulebook. Men Open loads equal Women Pro loads except for the wall ball target height.

### Cited Findings
- **Men Pro:** sled pull is "4 × 12.5 m Sled Pull (153 kg incl. sled)" and sandbag lunges are "100 m Sandbag Lunges (30 kg)". — [PUMA HYROX weights guide](https://eu.puma.com/lt/en/articles/hyrox-weights-repetitions-distance-division)
- **Men Pro:** farmers carry is 200 m at 32 kg per hand. — [Red Bull stations guide](https://www.redbull.com/us-en/hyrox-exercise-stations-guide)
- **Men Pro:** wall ball is a 9 kg ball to a 10 ft / 3.048 m target. — [Red Bull weights overview](https://www.redbull.com/gb-en/hyrox-weights-overview); also [Red Bull wall balls](https://redbull.com/us-en/how-to-train-for-wall-balls), as cited in the women's notes
- **Men Pro:** sled push is 202 kg including the sled. — [Red Bull weights overview](https://www.redbull.com/us-en/hyrox-weights-overview); [PUMA](https://us.puma.com/us/en/articles/hyrox-weights-repetitions-distance-division)
- **Men Open:** sled push 152 kg, sled pull 103 kg, farmers carry 2 x 24 kg, sandbag 20 kg, wall balls 6 kg. These are the Women Pro loads. — [Red Bull weights overview](https://www.redbull.com/gb-en/hyrox-weights-overview); [PUMA](https://eu.puma.com/ro/en/articles/hyrox-weights-repetitions-distance-division)
- **Wall ball target height:** set by gender, not by division. Men throw to 3.0 m (10 ft); women, Pro included, throw to 2.70 m (9 ft). — [GridRox, citing Singles Rulebook 26/27 §8.8](https://gridrox.com/blog/hyrox-wall-balls/); [Find Your Edge divisions explainer](https://www.findyouredge.app/news/hyrox-divisions-and-weights-explained)
- **Men's Open Doubles:** uses the Men Open loads (152 / 103 / 2 x 24 / 20 / 6 kg). — [Red Bull weights overview](https://www.redbull.com/au-en/hyrox-weights-overview)
- **Men's Pro Doubles:** uses the Men Pro loads, e.g., a 202 kg sled push. — [Red Bull](https://www.redbull.com/us-en/hyrox-weights-overview); [PUMA](https://eu.puma.com/lt/en/articles/hyrox-weights-repetitions-distance-division)
  - **Conflict:** some regional Red Bull pages and a PUMA snippet give garbled Pro Doubles Men entries. The women's notes already flagged a PUMA line listing 2 x 16 kg, 10 kg and 4 kg. Treat Men Pro Doubles = Men Pro loads as the likely answer, but verify it.
- **Mixed Doubles:** one standard only, with no Pro category. Loads are 152 / 103 / 2 x 24 / 20 / 6 kg, i.e., Women Pro = Men Open loads. — [Red Bull weights overview](https://www.redbull.com/gb-en/hyrox-weights-overview)
- **Relay:** uses Open loads, with each athlete in a mixed relay using their own gender's load (e.g., Mixed Relay men push 152 kg). — via the women's notes: [Red Bull](https://www.redbull.com/gb-en/hyrox-weights-overview)
- **Choosing Pro (third-party rule of thumb, not an official criterion):** consider Pro if your deadlift is at least 2x bodyweight and your 5 km is under 22 min (men) or 25 min (women). — [FitnessVolt division selector](https://fitnessvolt.com/roxrace/division-selector/)

### Inferences
- **Men Open division table:** sled push 152 kg; sled pull 103 kg; farmers carry 2 x 24 kg; sandbag 20 kg; wall ball 6 kg to 3.0 m, 100 reps.
- **Men Pro division table:** sled push 202 kg; sled pull 153 kg; farmers carry 2 x 32 kg; sandbag 30 kg; wall ball 9 kg to 3.0 m, 100 reps. Distances (SkiErg 1000 m, Row 1000 m, 80 m burpee broad jumps, 200 m carry, 100 m lunges) are the same for every division.
- **Data model:** the app needs two inputs, `sex` and `division` (Open/Pro, plus Singles/Doubles/Mixed/Relay). Loads can't be keyed on division alone, because Women Pro and Men Open share loads but not the wall-ball target.
- **Kettlebells a man needs for race-specific carries:** a pair of 24 kg bells (Open) or 32 kg bells (Pro). A 20 kg or 30 kg sandbag can be stood in for by one heavy kettlebell in the front rack or goblet position, or by double kettlebells, e.g., 2 x 12 kg ≈ 24 kg or 2 x 16 kg = 32 kg (an approximation).

### Gaps
- The 2026/27 official weight table on hyrox.com / maintain.hyrox.com could not be read. All figures come from snippets of secondary sources (Red Bull, PUMA).
- Mixed Doubles wall-ball target height (does each partner throw to their own gender's target?) was not confirmed.
- No source said whether men's Open Doubles still has 100 wall balls split between partners. Distances are reported as identical across formats.

## 2. Men's finish-time benchmarks, station and run splits, and where men lose time

### Takeaway
The men's figures conflict, depending on which population each source measured:
- **Stockholm World Championships, June 2026 (n = 1,796 Men Open):** median 84:45, top 25% 75:50, top 10% 69:10, top 5% 66:15, top 1% 61:30. This is a qualified, faster-than-normal field.
- **Typical event medians and averages:** about 1:25–1:35.
- **First-timers:** sub-1:30 is described as strong.
- **Elite Men Pro:** about 52–56 min. The reported singles world record is **51:59 (Alexander Rončević, Warsaw 2026)**. The reported Men Pro Doubles record is 47:40.
- **Elite Pro men's running:** about 3:15–3:30/km, about 27 min of running in total, and 4–5 min in the Roxzone.
- **Biggest time sinks:** wall balls are the largest station for everyone. Men are, unexpectedly, *slower* than women on average at sled push and sandbag lunges, because men's loads are heavier relative to bodyweight. The largest average-to-elite gap for men is on the **sled pull**.

### Cited Findings
- **Stockholm 2026 Men Open, n = 1,796:** top 1% ≈ 61:30, top 5% ≈ 66:15, top 10% ≈ 69:10, top 25% ≈ 75:50, median 84:45. Fastest Pro men ≈ 54 min. — [HyroxDataLab, world records / Stockholm (Jun 2026)](https://hyroxdatalab.com/articles/hyrox-world-records) *(snippet. This is a World Championship field, so it is faster than a typical event.)*
- **Typical-event medians and averages (conflicting):**
  - Men Open average ≈ 1:35, with sub-1:30 called a strong first race. — [GOWOD (Jul 2026)](https://www.gowod.app/blog/what-is-a-good-hyrox-time)
  - Average ≈ 1:25 for Men Open (2024 race data). — [Prommer](https://prommer.net/en/training/hyrox/times/)
  - Median ≈ 1:22, top 10% < 1:05. — [Keedia](https://keedia-website.pages.dev/hyrox/hyrox-finish-times-by-category/) *(low-quality source)*
  - Mid-pack Men Open ≈ 1:27, of which ≈ 48–52 min running and ≈ 32–37 min on stations. — [HYROX Insider (men)](https://hyroxinsider.com/hyrox-average-finishing-time-for-men/) *(estimate, method unclear)*
  - Across 700,000+ results in all divisions, the average is ≈ 1:35 for men vs ≈ 1:50 for women. — [Box Life Magazine](https://boxlifemagazine.com/700000-hyrox-results-analysed-here-is-exactly-where-your-finish-time-actually-ranks/); [HyroxDataLab](https://hyroxdatalab.com/articles/what-is-a-good-hyrox-time)
  - Typical Open men ≈ 1:25–1:30; Pro men ≈ 1:15–1:20. — via search summary of [GOWOD](https://www.gowod.app/de/blog/what-is-a-good-hyrox-time) / [Prommer](https://prommer.net/en/training/hyrox/times/)
- **Men Pro singles world record:** reported as **51:59** by Alexander Rončević at HYROX Warsaw 2026. He took 43 s off the previous mark and was the first man under 52 min. — [Red Bull: Rončević breaks 52-minute barrier](https://www.redbull.com/au-en/alexander-roncevic-breaks-52-minute-barrier-at-hyrox-warsaw); [Red Bull world records](https://www.redbull.com/int-en/hyrox-world-records-rankings)
  - **Conflict:** older Red Bull regional pages still list 53:15 (Rončević, Hamburg 2025) or 52:42 (Hidde Weersma, London). These look out of date.
- **Men Pro Doubles world record:** 47:40(.65), set by Rončević and Tim Wenisch at the 2026 EMEA Championships in London. — [Red Bull world records](https://www.redbull.com/int-en/hyrox-world-records-rankings); [Red Bull athlete profile](https://www.redbull.com/in-en/athlete/alexander-roncevic)
- **Open medians at Stockholm:** SkiErg 4:26, sled push 2:40. Elite Pro men gained most on the Open field at wall balls (≈ 3:19). — [HyroxDataLab](https://hyroxdatalab.com/articles/hyrox-world-records) *(snippet)*
- **Average station times by sex, seasons 7–8 (≈ 2024/25–2025/26):**
  - Sled push: men 2:54 vs women 2:37.
  - Wall balls: median men 6:52 vs women 6:30. Wall balls are the slowest station overall at a 7:28 average.
  - Women are slightly faster than men on average at sled push and sandbag lunges, because their loads are lighter relative to bodyweight.
  - — [HyroxDataLab average station times](https://hyroxdatalab.com/articles/average-hyrox-station-times) *(snippet)*
  - **Conflict:** HYROX Insider gives wall balls as Men Open ≈ 6:00 vs Women Open ≈ 7:00, and sled pull as ≈ 2:50 for both. — [HYROX Insider station times](https://hyroxinsider.com/hyrox-station-times/)
- **Average vs elite men:** average men are ≈ 55 s slower on the sled push and "a whopping 3.17 mins" slower on the sled pull. — [Rox Lyfe, From average to elite](https://roxlyfe.com/hyrox-from-average-to-elite/)
- **Men's run splits:**
  - Run 1 averages 4:39 for men vs 5:14 for women. — [HyroxDataLab](https://hyroxdatalab.com/articles/average-hyrox-station-times) (also in the women's notes)
  - Elite Pro men average ≈ 3:18/km, ≈ 27:00 of total running and ≈ 4:30 in the Roxzone. Top men hold 3:00–3:25/km on runs 1–7 and fade on run 8. — [HyroxDataLab](https://hyroxdatalab.com/articles/hyrox-world-records)
  - Rox Lyfe's elite sample averages 3:51/km for men. — [Rox Lyfe running pace](https://roxlyfe.com/running-pace-in-hyrox/)
  - Another guide says the fastest men average 3:30–4:00/km. — [Rox Lyfe pacing](https://roxlyfe.com/how-to-pace-your-running-at-hyrox/)
- **Roxzone:** elite athletes spend 4–5 min in total; intermediates 7–8.5 min. Per-km pace is often calculated as (running + Roxzone) ÷ 8.7 km, because lap lengths vary by venue. — via search summary of [Rox Lyfe](https://roxlyfe.com/hyrox-from-average-to-elite/) / [Rundida calculator](https://rundida.com/tools/hyrox-time-calculator/)

### Inferences
- **Men Open goal tiers for the app** (synthesised approximations, not official):
  - First race / finisher: 1:30–1:45+
  - Average: ≈ 1:25–1:35
  - Competitive (top 25% at a normal event): ≈ sub-1:15 to 1:20
  - Advanced (top 5–10%): ≈ sub-1:05 to 1:10
  - Elite Pro: 52–58 min
  - The Stockholm table is useful as an upper "championship" reference, not as a general-population benchmark.
- **Running share:** running is ≈ 55–60% of a mid-pack men's time (≈ 48–52 of ≈ 87 min). That is a larger share than for women, because men's stations are proportionally quicker apart from the heavy sleds.
- **Where men lose time:** men lose the most relative to elites on the **sled pull**, **wall balls** (bigger ball, higher target) and running. The heavier Men's sled loads mean leg strength and sled technique matter more for men than their raw strength advantage suggests.

### Gaps
- I found no complete, per-station men's average table for Open and Pro separately: the HyroxDataLab pages were blocked and the snippets were partial.
- I found no rigorous men's first-timer distribution. "First-timer" tiers are coaching opinion.
- The Warsaw 2026 record date and exact event could not be confirmed against official HYROX results.

## 3. Kettlebell weight selection and strength standards for men

### Takeaway
- **StrongFirst Simple & Sinister men's goals:** "Simple" is 100 one-arm swings in 5 min plus 10 get-ups in 10 min with a **32 kg** bell; "Sinister" is the same with **48 kg**. The women's goals are 24 kg and 32 kg, as given in the StrongFirst article cited below.
- **SFG I snatch test:** 100 snatches in 5 min for everyone. Men commonly test with **24 kg**, and heavier men reportedly use 28 kg (one account). The official men's bodyweight brackets were not captured.
- **Typical men's bell progression:** 12/16 → 20/24 → 28/32 kg.
- **Bells for HYROX prep:** a man needs at least **two bells of the same weight** for carries and double work, plus one lighter bell for overhead and get-up work.

### Cited Findings
- **Simple & Sinister men's targets:** Simple = 32 kg swing and 32 kg get-up; Sinister = 48 kg swing and 48 kg get-up. Format: 100 swings (10 x 10) in 5 min, then 10 get-ups in 10 min. — [StrongFirst Sinister page](https://www.strongfirst.com/sinister/); [StrongFirst article](https://www.strongfirst.com/?p=62090)
  - One StrongFirst article describes Sinister as "10 one-arm swings every 30 seconds for 5 minutes" and then one get-up every minute for 10 minutes, at "48kg for men/24kg for women". — [StrongFirst](https://www.strongfirst.com/?p=73512)
  - **Conflict:** the commonly cited women's Sinister weight is 32 kg, not 24 kg. This snippet may refer to Simple or contain an error; verify it.
  - I found no official pass/fail cutoff for the timed get-up beyond "10 in 10 min".
- **SFG I snatch test:**
  - 100 snatches in ≤ 5 min. The senior variant is 50 in 3 min. Women up to 59 kg bodyweight use 12 kg; over 59 kg use 16 kg. — [StrongFirst SFG I requirements](https://www.strongfirst.com/certifications/sfg-i-requirements/) *(snippet)*
  - Men: 24 kg for "a male over 165 lb" (≈ 75 kg). That is the RKC standard, from Breaking Muscle. — [Breaking Muscle RKC snatch test](https://breakingmuscle.com/fitness/the-wonderful-awful-rkc-snatch-test)
  - One SFG candidate reports testing at 24 kg at 97 kg bodyweight, and that "at over 100kg, the standard requires a 28kg kettlebell". — [StrongFirst article](https://www.strongfirst.com/?p=109655) *(single account)*
- **StrongFirst bell chart:** average man 16 and 24 kg; strong man 24 and 32 kg. — [StrongFirst (search excerpt)](https://www.strongfirst.com/?p=90824), already in the women's notes
- **Retailer tiers for men:** beginner 12–16 kg, intermediate 16–20 kg, expert 20–24 kg. Women: 8–12, 12–16, 16–20 kg. — via search summary of [BLK BOX kettlebell buying guide](https://www.blkboxfitness.com/blogs/education/kettlebell-buying-guide)
- **New men:** most should start at 12 kg; men who already lift at 12–16 kg. — [Kettlebell Wiki](https://kettlebell-wiki.github.io/getting_started); [Bells of Steel](https://bellsofsteel.us/blogs/content/kettlebell-weight-guide-for-men-and-women), already in the women's notes
- **HYROX's only kettlebell station** is the farmers carry: 2 x 24 kg for Men Open and Mixed Doubles. — [Tom's Guide](https://www.tomsguide.com/wellness/workouts/i-teach-weightlifting-this-3-move-kettlebell-workout-builds-hyrox-worthy-power-strength-and-endurance-in-your-whole-body) (search summary)

### Inferences
- **Men's levels for the app** (synthesis):

  | Level | Ballistics / carries | Presses / get-ups | Benchmarks |
  |---|---|---|---|
  | Beginner | 16 kg | 12 kg | — |
  | Intermediate | 24 kg | 16–20 kg | Approaching Simple (32 kg) or the snatch test (24 kg) |
  | Advanced | 32 kg+ | 24 kg+ | Simple achieved; working toward Sinister (48 kg) |

- **Minimum bell kit for a man:**
  - Men Open: a light bell for presses and get-ups (12 or 16 kg), plus a **pair of 24 kg** for carries, double front-rack lunges, swings and thrusters.
  - Men Pro: add a **pair of 32 kg** for carries and heavy swings.
  - Budget option: one 16 kg + one 24 kg, and do carries as single-arm suitcase carries.
  - Microloaded bells (18, 22, 26 kg) are less critical for men than for women, but help bridge the 24 → 32 kg jump.
- **Overtraining ceiling:** the 32 kg men's Simple standard is well beyond what HYROX's 24 kg carry needs. Men chasing heavy S&S numbers risk over-prioritising strength over running (see Q4).

### Gaps
- The full official StrongFirst men's snatch-test bodyweight table was not readable.
- No source maps kettlebell standards to HYROX performance; that link is inferred.

## 4. Sex differences in HYROX programming, typical men's mistakes, and men's health considerations

### Takeaway
I found no peer-reviewed HYROX study that analyses men and women separately. The only physiology study (n = 11) links faster times to VO2max, endurance volume and lower body fat; maximal strength demands were moderate to low.

Coaching sources describe the typical men's error as **over-indexing on strength and the weights room while under-training running and compromised running**. Runners make the opposite error, neglecting sleds and lunges.

On injuries, a 2026 survey (n = 418) found that half of HYROX athletes reported an injury, mostly **gradual-onset, lower-limb and tendon problems, with the knee most common**. No sex split was reported.

Nutrition guidance is per kg of bodyweight, so heavier men scale up automatically.

### Cited Findings
- **Brandt et al. 2025** (*Frontiers in Physiology*; n = 11, 27% women): faster HYROX time correlated with higher VO2max, more endurance training volume and lower body fat. HYROX places "moderate to low requirements in terms of maximum strength compared with other forms of HIFT". — [PMC11994925](https://pmc.ncbi.nlm.nih.gov/articles/PMC11994925/); [Frontiers](https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2025.1519240/pdf)
- **Other research:** a registered trial (NCT07873840) compares recreational and elite athletes on body composition, handgrip, countermovement jump and treadmill tests; no results yet. — [ClinicalTrials.gov](https://clinicaltrials.gov/study/NCT07873840). A 2026 review preprint covers 11 studies; I could not see its sex findings. — [Preprints.org](https://www.preprints.org/manuscript/202607.1912/v1)
- **Too much strength, too little running:**
  - "Spending too much time in the weights room" is a listed HYROX training mistake. — [Men's Fitness UK](https://mensfitness.co.uk/features/hyrox-training-mistakes/)
  - First-timers chase PRs instead of muscular endurance; HYROX needs strength endurance, not maximal strength. — [BoxRox](https://www.boxrox.com/?p=242113)
  - HYROX "is still more of a running event than anything else". — [Connect The Watts](https://connectthewatts.com/?p=22001)
- **The opposite error:** run-only training leaves athletes struggling on sleds and lunges. Add compromised running as the race nears, and periodise rather than stacking strength on top of a running plan. — [Rox Lyfe, 8 training mistakes](https://roxlyfe.com/8-common-hyrox-training-mistakes/); [Rox Lyfe running mistakes](https://roxlyfe.com/running-mistakes/)
- **Elite balance:** Jake Dearden cut strength sessions from 5 to 2–3 a week during running blocks. Too much running can also cause fatigue and injury. — [Red Bull, HYROX pros' running/lifting tips](https://www.redbull.com/us-en/hyrox-pros-running-lifting-training-tips)
- **Injury epidemiology:**
  - Ketzer et al. 2026 cross-sectional survey: 208 of 418 athletes (49.8%) reported at least one HYROX-related injury. Injuries were mostly gradual-onset, lower-extremity and tendon-related. Higher HYROX-specific training frequency was the only factor independently associated with injury. — [Sciety preprint](https://sciety.org/articles/activity/10.64898/2026.08.09.26359590)
  - Secondary summaries report 14.4 injuries per 1,000 h, 73% overuse, and the knee at about 22% of episodes. — via search summary *(unverified)*; [Rox Lyfe injury patterns](https://roxlyfe.com/injury-patterns/)
  - A University of Bath prospective cohort (n = 89, Dec 2025–Mar 2026) records injuries by region and sex; only the dataset description was visible. — [Bath research data](https://researchdata.bath.ac.uk/1699/)
- **Nutrition (per kg, sex-neutral):**
  - Daily protein: 1.6–2.2 g/kg, about 0.3–0.5 g/kg per meal.
  - Pre-race: 1–4 g/kg carbohydrate 1–4 h before; most land at 2–3 g/kg about 2–3 h out.
  - Carb loading: 6–10 g/kg over the prior 24–48 h.
  - During the race: 30–60 g carbohydrate per hour (up to 90 g when gut-trained).
  - Hydration: 5–7 mL/kg at least 4 h before (ACSM).
  - — via search summaries of [Precision Hydration](https://www.precisionhydration.com/performance-advice/nutrition/how-to-fuel-and-hydrate-a-hyrox-competition/), [Etixx/UGent guide](https://www.etixxsports.com/en-eu/blogs/news/ugent-sports-nutrition-for-hyrox-a-complete-guide-to-performance-energy-and-recovery), [Men's Fitness race-day nutrition](https://mensfitness.co.uk/news/hyrox-race-day-nutrition/), [Rox Lyfe nutrition](https://roxlyfe.com/nutrition-for-hyrox/) *(mostly commercial blogs)*

### Inferences
- **Men's programming emphasis in the app:**
  - Running volume and compromised running first.
  - Sled-specific leg drive (heavy kettlebell front-rack lunges, heavy swings, wall sits) for the 202/153 kg Pro sleds.
  - Wall-ball conditioning to a 3 m target.
  - Cap the time spent on heavy grinds.
  - For a "strong lifter, weak runner" profile (common in men), default to fewer heavy strength sessions and more Zone 2 and interval running.
- **Men-specific health content** (inferred from general kettlebell and running knowledge, plus the injury survey; not men-specific evidence):
  - Knee and Achilles/tendon load management when running volume rises.
  - Lower-back care on heavy swings and sled work.
  - Hip and thoracic mobility for the wall-ball squat and overhead positions, which commonly limit men.
  - Grip and skin care for the heavier 24/32 kg carries.
  - Treat these as caution flags, not sourced sex differences.
- **Nutrition targets:** worked examples from the per-kg ranges above.

  | Bodyweight | Protein/day | Pre-race carbs (2–3 g/kg) | Carb load (6–10 g/kg/day) |
  |---|---|---|---|
  | 80 kg | ≈ 130–175 g | 160–240 g | 480–800 g |
  | 90 kg | ≈ 145–200 g | 180–270 g | 540–900 g |

### Gaps
- No HYROX study reports performance determinants or injury rates by sex.
- I found no sourced data on male-specific mobility limitations or injury patterns in kettlebell training.
- No men-specific (as opposed to per-kg) nutrition guidance was found.

## 5. Competitor apps: do they segment by sex or division?

### Takeaway
Store listings for HYROX training apps show onboarding built around **goal time, race date, fitness baseline (often 5 km time), equipment, training days and past race results**. None of the listings I saw explicitly mentions a sex or division question, though a plan that prescribes race loads logically needs both. This is a likely differentiator or necessity for this app, but it is unverified because no app was installed and tested.

### Cited Findings
- **RoxReady:** builds AI weekly plans from goal time, fitness background and weeks to race; past HYROX results (splits) can be imported at setup. — [App Store: RoxReady](https://apps.apple.com/us/app/id6762544417)
- **HyroLab:** onboarding covers fitness baseline, race date, available equipment, and a goal of finish / sub-90 / sub-75 / podium. — [App Store: HyroLab](https://apps.apple.com/us/app/-/id6768356433)
- **FORMD:** builds the plan around race, goal time and availability. — [App Store: FORMD](https://apps.apple.com/app/id6756592842)
- **RoxHype:** its assessment covers fitness level, 5 km time, training days, session length and equipment. — [App Store: RoxHype](https://apps.apple.com/app/id6749751506)
- **TrainRox:** plans combine running intervals, strength, sled conditioning and race simulations; no division question seen. — [App Store: TrainRox](https://apps.apple.com/app/id6743495052)
- **ROXFIT:** an independent app (not affiliated with HYROX) that works with your race data. — via search summary
- **Division-explainer sites** note that loads differ by gender and division, and that Mixed Doubles uses the Men Open / Women Pro loads. A personalised plan therefore needs both gender and division. — [Find Your Edge](https://www.findyouredge.app/news/hyrox-divisions-and-weights-explained)
- **Third-party Open-vs-Pro selector tool** (deadlift and 5 km thresholds by sex). — [FitnessVolt division selector](https://fitnessvolt.com/roxrace/division-selector/)

### Inferences
- **Recommended onboarding:**
  1. Race format: Singles / Doubles / Mixed Doubles / Relay.
  2. Category for that format (sex, or Mixed).
  3. Open or Pro, with a "help me choose" helper using 5 km time and strength benchmarks.
  4. Race date and goal time.
  5. 5 km time.
  6. Kettlebells owned (multi-select from 8–32 kg, with pairs flagged).
- **Derived values:** station loads, wall-ball target height and goal-time tiers are all computed from these inputs, with sex-specific defaults for starting bell weights.
- **Mixed Doubles and Relay:** the profile must store the user's own sex separately from the team category, because each relay athlete uses their own gender's load.
- **Sex-neutral wording:** offer "racing category" rather than a gender question alone, to handle Mixed teams.

### Gaps
- No app was installed or tested. Whether FITR, Runna, ROXFIT or the official HYROX/PUMA apps ask for sex or division at onboarding was not confirmed (FITR's help pages were not reachable or readable).
