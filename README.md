# The Story Atlas

A static world map of where novels, novellas, short stories, memoirs, and autobiographies are set.

Live site: https://thestoryatlas.pages.dev/

## How the data is organized

All books live inside the `data/` folder:

- `data/manifest.json` — lists the total number of books and the chunk files.
- `data/index.json` — a compact search and map index loaded when the site opens.
- `data/books-001.json`, `data/books-002.json`, … — full book records, stored in groups of 100.

Each full record uses these fields:

```json
{
  "title": "English Edition Title",
  "originalTitle": "",
  "author": "Author Name",
  "translator": "",
  "year": 1990,
  "type": "novel",
  "language": "English",
  "continent": "Asia",
  "country": "India",
  "state": "Maharashtra",
  "place": "Mumbai",
  "lat": 19.076,
  "lng": 72.8777,
  "precision": "approximate",
  "illustrative": false,
  "description": "Short original description of the story.",
  "sourceUrl": "https://...",
  "translationSourceUrl": "",
  "readUrl": "https://literarymate.pages.dev/read/...",
  "readLabel": "",
  "readNote": "",
  "verified": false,
  "myNote": ""
}
```

- `type` must be one of: `novel`, `novella`, `short story`, `memoir`, `play`, `poem`, `essay`.
- `precision` must be one of: `exact`, `approximate`, `fictional`.
- `illustrative` is optional. Set it to `true` only when a fictional pin sits in an illustrative spot and should show "Pin position is illustrative".
- `state` is used for the India state filter. Leave it `""` for books outside India or when no specific state applies.
- `readUrl` is optional. Add it only for a confirmed, readable online edition (for example on Literary Mate).
- `readLabel` is optional. Leave it omitted or `""` to show **Read now**, or set a custom label such as `"Read in Dubliners"` for a story inside a collection.
- `readNote` is optional. For translated books with a `readUrl`, state which translator's edition the link opens, or `"Read an online edition; the translation may differ from the one listed"` if the reading page does not state it.
- `verified` starts as `false` (shows **Unverified**). Change it to `true` once you have personally checked the entry.
- `myNote` is read-only on the site. Leave it `""` to hide the note section.

Each row in `data/index.json` mirrors the matching book using short keys:
`s` (URL slug), `t` (title), `o` (originalTitle), `a` (author), `y` (year), `ty` (type), `l` (language), `c` (continent), `co` (country), `st` (state), `p` (place), `lat`, `lng`, `pr` (precision), `il` (`1` if illustrative, omitted otherwise), `r` (`1` if `readUrl` is set, omitted otherwise), `ch` (0-based chunk number), `i` (0-based position inside that chunk).

## Adding a book

1. Confirm the book is written in English or has a published English translation.
2. Open a reliable source (publisher page, library record, literary journal, or newspaper) that confirms the setting, original publication year, and—for translations—the translator and English edition.
3. Look up approximate latitude and longitude (for example, on [OpenStreetMap](https://www.openstreetmap.org/)).
4. Open the last `data/books-NNN.json` file. If it already has 100 books, create the next file (for example `data/books-006.json`) and add its path to `chunks` in `data/manifest.json`.
5. Append the new book object to the JSON array (remember the comma after the previous object, and valid double quotes).
6. Add a matching row to `data/index.json` with a unique URL slug (`s`), the 0-based chunk number (`ch`), and its 0-based position in that chunk (`i`).
7. Update `total` in `data/manifest.json`.
8. Check that every edited JSON file is valid before publishing.

## Adding a read link

1. Match the work by both **title and author** on the reading site (for example, [literarymate.pages.dev](https://literarymate.pages.dev/)). For a short story, also check collections by the same author (for example, *The Dead* inside *Dubliners*).
2. **Open the exact reading link** in a browser and confirm the text actually loads and can be read. Never guess a URL.
3. Find the book's `ch` (chunk number: `0` is `books-001.json`, `1` is `books-002.json`, etc.) and `i` (item position) in `data/index.json`.
4. Open that `data/books-NNN.json` file and add `"readUrl"` pointing to the verified reading page. If the story sits inside a collection, also add `"readLabel"` (for example `"readLabel": "Read in Dubliners"`); otherwise omit `readLabel` so the button says **Read now**.
5. In `data/index.json`, add `"r": 1` to the matching row so the **Readable** filter and List view marker include the book.
6. Check JSON validity, commit, and push to `main`.

## Correcting a book

1. Find the book in `data/index.json` by searching for its title. Note its `ch` (chunk number: `0` is `books-001.json`, `1` is `books-002.json`, etc.) and `i` (item position).
2. Open that `data/books-NNN.json` file and update the fields you need (for example `year`, `place`, `lat`, `lng`, `sourceUrl`, `description`, `readUrl`, `readLabel`, or `verified: true`).
3. If you changed `title`, `originalTitle`, `author`, `year`, `type`, `language`, `continent`, `country`, `state`, `place`, `lat`, `lng`, `precision`, `illustrative`, or added/removed `readUrl` (`r`), update the matching row in `data/index.json` too. Keep its `s` (slug) unchanged if you want old shared links to keep working.

## Removing a book

1. Find the book's `ch` and `i` in `data/index.json`.
2. Remove that object from `data/books-NNN.json` and remove its matching row from `data/index.json`.
3. For every remaining row in `data/index.json` from the same chunk after the deleted item, subtract `1` from `i` so positions stay aligned.
4. Decrease `total` in `data/manifest.json` by `1`.
5. If a chunk file becomes completely empty, delete it and remove its path from `chunks` in `data/manifest.json`.

## Handling form replies

- **Suggest a book:** Open the linked Google Sheet / Forms responses for `https://forms.gle/US8uhXsda46FHmXi7`. Check for duplicates first, confirm an English edition exists, verify the setting from a real source, then add the entry with `verified: false` (or `true` if you have personally verified every field).
- **Feedback or error:** Open the responses for `https://forms.gle/L1xMtaPtx2b5DSrAA`. Check the flagged book against a reliable source, apply any correction or removal using the steps above, and mark the row resolved in your sheet.

## Publishing an update

After editing files on your computer (inside the `story-atlas` repository):

1. Check JavaScript and JSON syntax:
   ```bash
   node --check app.js
   python3 -c 'import glob, json; [json.load(open(p)) for p in glob.glob("data/*.json")]; print("JSON OK")'
   ```
2. If you edited `styles.css` or `app.js`, increase the `?v=` number on those links in `index.html` and `about.html` so visitors receive the updated files immediately.
3. Commit and push to GitHub:
   ```bash
   git add .
   git commit -m "Describe your update"
   git push origin main
   ```
4. Cloudflare Pages automatically detects the push and redeploys https://thestoryatlas.pages.dev/ within a couple of minutes.

You can also edit a single JSON file directly on GitHub in the browser: open the file, click the pencil icon, make your change, and choose **Commit changes** to `main`.

## Undoing an update

- **On your computer (safe undo keeping history):**
  ```bash
  git log -n 5 --oneline
  git revert <commit-hash>
  git push origin main
  ```
  `git revert` creates a new commit that reverses the chosen update without erasing history. Cloudflare Pages will redeploy the restored version automatically.
- **In Cloudflare Pages (instant rollback):** Open your project in the Cloudflare dashboard → **Deployments** → pick an earlier working deployment → **Rollback to this deployment**.
