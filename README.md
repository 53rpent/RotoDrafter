# Rotisserie draft

A deckbuilder for a Magic: The Gathering rotisserie draft. The card pool comes from a CubeCobra cube. Who has taken each card comes from a Google Sheet. You build your deck on a board laid out like the MTGO deck editor.

The hosted app is [roto.amatveyenko.com](https://roto.amatveyenko.com).

## What you can do

Paste a CubeCobra cube link and search that cube. Click a card, or drag it onto the board, to add it. The board starts empty. Cards sit in columns by mana value, with lands in their own column. You can also sort by color, type, or name, and drag a card up or down inside its column. Delete, or the × on a selected card, removes it.

Across the top, the deck shows four counts: cards, creatures, noncreatures, and lands. Those last three add up to the card count. A card whose front face is a land, including a creature land, counts as a land. Everything else that is not a creature counts as a noncreature.

## Pick colors

Open **Pick data**, sign in with the Google account that can view the draft sheet, and paste the spreadsheet link. The first load opens a tab named **Draft** when that tab exists. After that, **Reload picks** rereads the sheet and updates colors only. It does not change the deck on screen.

Drafter names are read from row 3. Cards belonging to that drafter start on the next row. A column that is blank in row 3 is ignored. Rows 1 and 2 are skipped.

Mark your column as **Mine**. Leave other drafters as **Other**. Set a notes column, or a column of cards that are still available, to **Ignore**.

| Color | Meaning |
| --- | --- |
| Green | In your column |
| Red | In another drafter's column |
| Yellow | In the cube, and not listed under a drafter |

A card listed under you and someone else is shown in red. Names in the sheet are matched to the cube by card name, including quantities like `2x` and split-card spellings.

## Run it locally

```bash
npm install
npm run dev
```

Open http://localhost:5173. The dev server stays on that port so the Google sign-in origin does not change.

Each person signs in with their own Google account. The app uses one shared OAuth client, then asks Google for a token belonging to whoever just signed in. That token can only read spreadsheets that account can already open.

Put the Web client ID in `.env`:

```
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

Restart the dev server after saving it. Do not put a client secret in the app. On that OAuth client, add `http://localhost:5173` and `https://roto.amatveyenko.com` as authorized JavaScript origins, and enable the Google Sheets API.

While the consent screen is in Testing, only accounts listed as test users can sign in. Publish the app when any drafter should be able to use their own account. `spreadsheets.readonly` is a sensitive scope, so Google shows an unverified-app warning until the app is verified. The person signing in can continue.

## Publish

`npm run deploy` builds the site and deploys the `roto` Worker to `roto.amatveyenko.com`. The domain has to be on the same Cloudflare account you are logged into with Wrangler. The client ID is read from `.env` at build time.
