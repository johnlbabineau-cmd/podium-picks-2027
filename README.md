# Podium Picks 2027

A predictions league for the 2027 racing season. Friends make 15 picks, each one locks when its first event starts, and the standings update themselves.

**The site: https://johnlbabineau-cmd.github.io/podium-picks-2027/**

## How it runs

| Part | Where it lives | What it does |
| --- | --- | --- |
| The website | This repository, published by GitHub Pages | Everything people see |
| Results and odds | `.github/workflows/publish.yml`, every two hours | Reads results from Wikipedia, NASCAR and the Jolpica F1 feed, and odds from Kalshi and Polymarket, fills any gaps with sportsbook odds or an estimate, then republishes the site |
| Sign-ups, picks and emails | A Google Sheet with a small script behind it | Saves picks, refuses late ones, sends the emails |

## Switch on sign-ups and emails

**Already done for this league** (December 27, 2026). These steps are here in case you ever need to set it up again. Without them the site runs in try-out mode, where picks stay on each person's own device.

1. While signed in to a personal Google account, open https://sheets.new and name the sheet `Podium Picks 2027`.
2. In the sheet's menu, choose **Extensions**, then **Apps Script**.
3. Delete the few lines that are there. Paste in everything from [`backend/Code.gs`](backend/Code.gs) and press the save icon.
4. In the toolbar, choose `setup` in the function menu and press **Run**. Google asks for permission. Because this is your own script, it shows "Google hasn't verified this app". Choose **Advanced**, then **Go to project**, then **Allow**.
5. Press **Deploy**, then **New deployment**. Choose the type **Web app**. Set "Execute as" to **Me** and "Who has access" to **Anyone**. Press **Deploy** and copy the web app address, which ends in `/exec`.
6. In this repository, open [`site/js/config.js`](site/js/config.js), press the pencil, paste the address between the quotes, and commit. The site switches over in about two minutes.

Emails come from that Google account. Google allows about 100 a day on a personal account. If the league ever runs out, the rest go out the next day.

Everyone's picks and email addresses are in the Google Sheet. Keep the sheet private.

If `backend/Code.gs` changes later, paste the new version over the old one, then choose **Deploy**, **Manage deployments**, the pencil, **New version**, **Deploy**. The address stays the same.

## Add driver photos and brand logos

Cards show a helmet in team colours until there is a photo. Every brand and F1 team has its logo.

- **Photos** go in `site/photos`. The [photo checklist](site/photos/README.md) lists every driver, with a link to free photos of them, the upload page, and how to add a photographer's credit.
- **Logos** go in [`site/logos`](https://github.com/johnlbabineau-cmd/podium-picks-2027/upload/main/site/logos), named after the brand, for example `Porsche.png`. The [list of names](site/logos/README.md) is in that folder. Use just the logo, with no name beside or below it, on a white or see-through background.

On GitHub's upload page, drop in as many as you like at once and press **Commit changes**. The site crops, resizes and places them by itself in about two minutes. Use pictures you are allowed to use, because the site is public.

## Fix a result by hand

Results count once they have held steady (12 hours for races, 3 hours for championship tables). To set one yourself, edit [`site/data/overrides.json`](site/data/overrides.json). For example:

```json
{ "daytona24": { "winner": "porsche" } }
```

The names to use are the `id` and `options` values in [`site/data/season.json`](site/data/season.json). Delete the line to go back to automatic.

## Change drivers, teams or deadlines

Everything is in [`site/data/season.json`](site/data/season.json). `lockAt` is the closing time in UTC. F1 deadlines follow the official calendar by themselves, and newly announced Indy 500 drivers are added by themselves.

Don't remove a driver after people have started picking, because their saved picks would stop being valid.

## Points

- **Winner picks** pay by the odds: 10 divided by the chance of winning, from 10 up to 200 points. A 1 in 4 chance pays 40, and anything at 5% or less pays 200.
- **F1 drivers:** the champion pays by the odds. Every other place is 5 if exact, 3 if one place off, 1 if two off.
- **F1 constructors:** the same, with place points doubled.
- **NASCAR top 16:** the same as F1 drivers, plus 2 for every driver who makes the top 16.

Every prediction has odds. The site uses the first of these that exists:

1. **Kalshi and Polymarket.** Checked every two hours, and averaged if both have a market.
2. **Sportsbooks.** Published odds typed into [`tools/sportsbooks.json`](tools/sportsbooks.json). Right now that is the Daytona 500.
3. **Our estimate.** Worked out from the last five years of real results in [`tools/history.json`](tools/history.json), using the recipe in [`tools/lib/estimates.mjs`](tools/lib/estimates.mjs). Tested on 102 past winners, its favorite won 34 times and the winner was in its top three 69 times.

The site switches to a prediction market by itself when one opens. Market odds are read every two hours into [`site/data/odds.json`](site/data/odds.json). When a prediction closes, its odds are frozen, so the same pick pays everyone the same. Brand odds are added up from cars or drivers where a market lists those.

In 2026 these had a market: F1 drivers, F1 constructors, NASCAR, Daytona 24, Daytona 500, Indy 500, Monaco and Le Mans. The race markets only opened between 4 and 30 days before the race. The other seven had none.

The numbers behind this are `perChance`, `min` and `max` at the top of [`site/data/season.json`](site/data/season.json). The rules are in [`site/js/scoring.js`](site/js/scoring.js). The website and the emails share that file.

## For developers

`npm ci`, then `npm test` and `npm run build`. The build writes the site to `_site/` and refreshes `backend/Code.gs`. Set `FIXTURES` to a folder of saved 2026 pages to replay last season through the results reader.

Fonts: Saira and Atkinson Hyperlegible Next (SIL Open Font License). Drag and drop: SortableJS (MIT). A fan project, not connected to any series, team or driver.
