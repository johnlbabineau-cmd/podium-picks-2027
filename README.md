# Podium Picks 2027

A predictions league for the 2027 racing season. Friends make 15 picks, each one locks when its first event starts, and the standings update themselves.

**The site: https://johnlbabineau-cmd.github.io/podium-picks-2027/**

## How it runs

| Part | Where it lives | What it does |
| --- | --- | --- |
| The website | This repository, published by GitHub Pages | Everything people see |
| Results | `.github/workflows/publish.yml`, every two hours | Reads results from Wikipedia, NASCAR and the Jolpica F1 feed, then republishes the site |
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

## Add driver photos

Cards show a helmet in team colours until there is a photo.

1. Name the picture after the driver, for example `Lando Norris.jpg`. JPG, PNG and WebP all work.
2. Open the [`site/photos`](site/photos) folder, choose **Add file**, then **Upload files**, and drop pictures in. You can do many at once.

The site crops them and puts each one on every card for that driver. Use pictures you are allowed to use, because the site is public.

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

- Winner picks: 25 each.
- F1 drivers: 5 for the exact place, 3 if one place off, 1 if two off.
- F1 constructors: double that.
- NASCAR top 16: the same as F1 drivers, plus 2 for every driver who makes the top 16.

The rules are in [`site/js/scoring.js`](site/js/scoring.js). The website and the emails share that file.

## For developers

`npm ci`, then `npm test` and `npm run build`. The build writes the site to `_site/` and refreshes `backend/Code.gs`. Set `FIXTURES` to a folder of saved 2026 pages to replay last season through the results reader.

Fonts: Saira and Atkinson Hyperlegible Next (SIL Open Font License). Drag and drop: SortableJS (MIT). A fan project, not connected to any series, team or driver.
