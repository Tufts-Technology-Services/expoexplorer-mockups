# ExpoExplorer redesign mockups

Working mockups for the new ExpoExplorer, the site for browsing posters from the Tufts Student GIS
Expo. They're for discussion: nothing here is the finished site.

**Who can see it:** this site is private. Sign in to GitHub with an account in the
Tufts-Technology-Services organization to view it. If a link asks you to sign in or shows a 404,
ask the ExpoExplorer team for access.

**Start here:** [lab.html](https://fuzzy-journey-y9q5y7o.pages.github.io/lab.html)
lists each mockup, what to look at, and the questions we'd like your view on.

| Page | What it's for |
|---|---|
| [Search](https://fuzzy-journey-y9q5y7o.pages.github.io/) | The new landing page: find posters by topic, method, place, school or year |
| [Poster page](https://fuzzy-journey-y9q5y7o.pages.github.io/poster.html) | One poster, with its places and similar posters |
| [Map](https://fuzzy-journey-y9q5y7o.pages.github.io/map.html) | Where Tufts students map, year by year |
| [Trends](https://fuzzy-journey-y9q5y7o.pages.github.io/trends.html) | How the mix of topics and methods has changed |
| [Flows](https://fuzzy-journey-y9q5y7o.pages.github.io/flows.html) | Which schools bring which subjects, and which methods they use (candidate) |
| [Topics and methods](https://fuzzy-journey-y9q5y7o.pages.github.io/matrix.html) | Which methods go with which topics (candidate) |

Flows and Topics and methods are alternatives. We'll probably keep only one of them.

## About the data

- The mockups use a snapshot of the public Expo data from 1 December 2026: 3,183 posters.
- Student names are left out.
- Poster images and map tiles load from the internet.
- Some values look odd, such as a degree called "Biology". Those come from the source data, and
  they'll be cleaned up there.

## How they're built

The pages are plain HTML, JavaScript and SVG with no build step, so they open straight from disk.
The finished site will be built differently, with Vue, Tailwind CSS and MapLibre, and it will read
live data from the ExpoExplorer search service.

To rebuild `data.js` and `countries.js` from a new data audit, run `python3 -I build_data.py`.
