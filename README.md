# PingTrader Web

A browser-based crypto screener with simulated prices and volumes. The chart,
top movers and table use the same one-second snapshots.
The four widgets show 24-hour breadth, volume, mean return and the selected
asset’s sampled price range. The watchlist stays
in local storage. No exchange API, account or backend is required.

## Development

Use Node 22 or newer. There are no package dependencies.

- `node --test` checks price history, watchlists, sorting and search.
- `node build.js` copies the HTML, ES modules, CSS and icons into `build/`.
- `npm start` builds and serves the site at http://127.0.0.1:3000 using Python 3.

Edit `src/market.js` for the asset list and simulation, `src/index.js` for
interactions, and `public/index.html` and `src/index.css` for presentation.

## Cloudflare Pages

For Git integration, select branch `main`, build command
`node --test && node build.js`, and output directory `build`.

For direct upload, log in with `npx wrangler@4 login`. Create the Pages project
once if needed with `npx wrangler@4 pages project create pingtrader-web --production-branch main`.

```sh
node --test && node build.js && npx wrangler@4 pages deploy build --project-name pingtrader-web --branch main
```

Verify that a saved asset survives reload and that pause freezes chart and
table values. The market simulation is for demonstration only.
