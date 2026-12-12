# A5
## Authors
Names: Evie Nhat Vy Ngo (worked alone)

Emails: evienn@uci.edu

Note: the README template uses the word "app" to mean the "website" OR "mobile app" you build for this project.

**App name: Deep Cut**, a movie trivia website where the most obscure correct answer wins. You pick any actor, director, movie, or genre and decade, then answer rounds of open-ended questions ("Name a movie starring Tom Hanks"). Every correct answer counts, but the less popular it is, the more points it earns.

## Project Basics
1. What framework(s) did you use?

Angular 22 (standalone components, signals, Angular Router, HttpClient). No UI library. All styling is custom SCSS.

2. How can we run your app? Let us know any packages that need to be installed, what folder to start in, and either what file to open or what command(s) to run.

Requires Node.js 20+ and npm.

```
cd deep-cut
npm install
npx ng serve
```

Then open http://localhost:4200.

The app needs a TMDB API key. **The submitted zip already includes mine** in `deep-cut/src/app/core/tmdb.config.ts`, so it should work as-is. (On GitHub that file is gitignored. To use your own key, copy `tmdb.config.example.ts` to `tmdb.config.ts` and paste either a TMDB v3 API key or a v4 Read Access Token.)

3. How long, in hours, did it take you to complete this assignment?

[FILL IN]

4. What online resources did you consult when completing this assignment? List specific URLs, and cite example queries given to any AI tools.

- https://developer.themoviedb.org/reference/intro/getting-started (TMDB API reference: search, person credits, movie credits, discover, genres)
- https://developer.themoviedb.org/docs/image-basics (poster/backdrop image URLs)
- https://angular.dev/guide/signals
- https://angular.dev/guide/routing
- https://angular.dev/guide/http
- https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
- https://www.w3.org/WAI/ARIA/apg/patterns/combobox/ (accessible autocomplete pattern)
- https://www.w3.org/WAI/ARIA/apg/patterns/switch/ (settings toggles)
- https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html (why the timer can be extended or turned off)
- https://fonts.google.com/specimen/Poppins
- Design inspiration: a dark streaming-app concept shot on Dribbble ("Jana Designs"), used for the poster rows, backdrop detail screen, tabs and bottom navigation.

AI tools: I used Claude Code (Anthropic) as a coding assistant. Example queries:
- "Help me plan an A5 project that is like Krillion but for movie topics I can choose"
- "Make it look less AI, take inspo from this [streaming app screenshot]"
- "Should autocorrect also and give your answer a ranking and keep playing multiple rounds"
- "Only show the answer options at the end"
- "Help me finish" (README draft and zip)

[EDIT: describe in your own words what you did vs. what the AI did, e.g. which ideas, design decisions and testing were yours.]

5. What classmates or other individuals did you consult as part of this assignment? What did you discuss?

[FILL IN, or "None."]

## Requirements
### Overall
6. How many assignment points do you believe you completed (replace the *'s with your numbers)?

12/10
- 1/1 Styling
- 1/1 Re-used Component
- 1/1 Multiple pages
- 2/2 Interactivity
- 3/3 Advanced feature
- 2/2 Use of design/ accessibility principle (1 base + 1 bonus)
- 2/2 Overall compelling submission (1 base + 1 bonus)

### Part 1: Styling
7. In a couple of sentences, describe what **styling** you applied to your app to differentiate it from your framework's default components. Make sure to point out your colors, font, and other CSS property.

- **Font:** Poppins (Google Fonts) is used everywhere, with weights 400–700 for hierarchy.
- **Colors:** a plum-black palette (`#0f0a14` background, `#17111e` / `#221a2b` surfaces) with a single red accent (`#e5192e`, red gradient on primary buttons). Using only one accent color lets the movie posters and backdrops carry the color.
- **Other CSS properties:**
  - `border-radius` (18px cards, 12px posters, pill chips)
  - `linear-gradient` scrims that fade backdrops into the page
  - `backdrop-filter: blur()` on the sticky header
  - `aspect-ratio` for 2:3 posters and 16:9 backdrops
  - `scroll-snap` for the sideways poster rows and carousel
  - a short red underline (`::after`) on the active tab
  - thin red progress bars for rarity, the timer and best scores

There are no Angular Material or Bootstrap defaults anywhere. Every button, input, switch, chip and card is custom.

### Part 2: Basic features
In a couple of sentences each, describe your app's ...

8. re-usable components.

All in `deep-cut/src/app/components/`:
- `SiteHeader` and `SiteFooter` appear on every page. The header becomes a bottom tab bar on phones, and the footer has the TMDB credit.
- `PosterCard` is the topic tile, repeated in every row on Home and in "More like this."
- `AnswerCard` shows a poster or headshot, a name, details and a rarity bar. It's reused for your answer, the round recap, and every "most common" and "deeper" answer on the Results page.
- `RarityBar` is the red meter plus a text label, inside every AnswerCard.
- `TimerBar` is the countdown pill and bar.
- `Icon` is an inline SVG icon set used across the app.

9. pages.

There are six routes:
- **Home** (`/`): greeting, featured carousel, tabs, poster rows, "Play again"
- **Search** (`/search`): search any actor, director or movie, or build a genre and decade
- **Play** (`/play`): detail screen, questions, round summaries
- **Results** (`/results/:id`): score and every answer, grouped by round
- **History** (`/history`): stats, chart, past games
- **Settings** (`/settings`)

There's also a 404 page.

10. interactive feature(s).

- **Search and pick topics:** live search of TMDB as you type, plus genre and decade chips.
- **Playing:** a timed text answer with autocomplete suggestions (arrow keys or click), forgiving matching that accepts typos, missing accents, "The", and last names only, plus unlimited guesses, skipping, and choosing whether to keep playing more rounds or finish.
- **Home:** tabs filter the topic rows, and the carousel has dot controls.
- **History:** filter by topic type, delete single games, clear all history with a confirmation step, and copy a spoiler-free result grid to the clipboard.
- **Settings:** change the timer, accessibility options and your name.

### Part 3: Advanced feature
11. What advanced feature did your app implement? In **about a paragraph**, describe the feature, making sure to justify how it meaningfully impacts the user experience.

**Querying a live public API (TMDB) with many parameterized requests, plus IndexedDB storage.**

The whole game is generated from TMDB at play time. Nothing is hard-coded, which is what lets players choose any topic instead of a fixed question bank. Starting a game chains several requests:
- `search/person` or `search/movie` to resolve the topic
- `person/{id}?append_to_response=movie_credits` or `movie/{id}?append_to_response=credits` for filmographies and cast lists
- follow-up credit calls for co-stars, directors, composers and writers in later rounds
- `discover/movie` with genre, date-range, rating and `vote_count` filters for genre nights

Answers are checked against the returned lists, or, for open-ended genre questions, by searching TMDB and checking the result's genre, year and rating. The API data also drives the core mechanic. Each answer's rarity is computed from its TMDB rating count (on a log scale, blended with its rank in that person's filmography) or its billing order in the cast. The rank shown after each answer ("#23 of 74") comes from the same data, using a `discover` query with `vote_count.gte` for genre questions. The answer suggestions are also live TMDB searches.

Finished games, including every answer, its rank and the revealed answers, are saved as JSON objects in an **IndexedDB** object store, and progress is saved after each round. That's what powers the History page, the "Play again" row and today's-topic score, all of which survive a refresh. Settings are stored as a JSON string in localStorage.

### Part 4: Design & accessibility
12. In about a paragraph, describe the design or accessibility principle that your app demonstrates, making sure to justify both **WHY that principle mattered** to prioritize for your app specifically, and HOW that principle is demonstrated in your app's functionality.

**I prioritized two principles: accessibility and responsive design.**

**Accessibility.** A timed trivia game can shut people out. Someone using a screen reader, a switch device, or who reads or types slowly can lose purely because of the clock, and a game that changes the screen every few seconds is confusing if those changes aren't announced. So I built:

- **An adjustable timer.** Settings offers 20, 30 or 60 seconds, or **no timer at all**, following WCAG 2.2.1 "Timing Adjustable."
- **Screen-reader announcements.** A hidden `aria-live` region announces each new question, "10 seconds left" and "5 seconds left" warnings (which you can turn off), whether an answer was right or wrong, points and round results.
- **Focus management.** Because single-page apps don't move focus on navigation, focus moves to each new page's heading, and during a game to the answer box and then the result heading. A keyboard-only player never has to hunt for where they are.
- **An accessible autocomplete.** It follows the WAI-ARIA combobox pattern (`role="combobox"`, `listbox`, `aria-activedescendant`), so suggestions can be browsed with arrow keys and are read aloud.
- **Optional modes.** There are **high-contrast**, **larger text** and **reduced motion** modes, and the contrast and motion settings default to the operating system's preferences.
- **Meaning never shown by color alone.** Rarity always has a text label, and the History chart is a real `<table>` underneath for screen readers.
- **Comfortable touch targets.** All touch targets are at least 44px, and there's a skip link.

**Responsive design.** Movie trivia is something you'd play on a laptop or on a phone on the couch, so both have to feel native. On wide screens the navigation is a top bar and poster rows show many titles. Below 720px the navigation moves to a **bottom tab bar within thumb reach**, a pattern from Apple's and Google's guidelines. The carousel cards widen to 86% of the screen with the next card peeking in to show you can scroll, the answer input and Submit button stack vertically, the Results columns collapse to one, and primary buttons go full width. Layouts use CSS grid and flexbox with `clamp()`-based type, so they scale smoothly in between.

[Demo video timestamps: FILL IN after recording, e.g. 0:00 home, 0:10 search, 0:20 game with autocorrect, 0:40 results, 0:50 settings/accessibility, 1:00 mobile view]
