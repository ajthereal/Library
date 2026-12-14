# Library

A small reading and listening app for iPhone and iPad, split out of HQ.
Plain HTML, CSS and JavaScript, no build step, hosted on GitHub Pages.

- **Reading Now / Library / Listen / Search** tabs, shelves with a **New** shelf.
- **Sync books** asks the AJHQ Apps Script to add new EPUBs from the Drive *eBooks* folder. It also runs by itself when the app opens, at most once an hour.
- **Reader**: paged, portrait only, themes, fonts, bookmarks and highlights. Your place is saved on the device and in the HQ Data Sheet (`bookprog`), so HQ and Library share it.
- **Listen**: read-aloud with the iPhone's own system voice (chosen in iOS Settings › Accessibility › Spoken Content). Bible EPUBs are read without verse numbers or headings.

## Data

Uses the existing AJHQ Apps Script web app and HQ Data Sheet. No Apps Script change is needed.
Tabs used: `books`, `bookprog`, `booknotes`, and a new `bookshelf` tab (shelf moves; created automatically).

The Apps Script link and secret code are typed in Settings on each device and stay on that device. They are never stored in this repository.

## Files

- `index.html`, `css/app.css`, `js/*.js`, `sw.js`, `manifest.webmanifest`, `icons/`
- `design/` holds the three design directions (A Paper was picked).
