# adi3www.fun

personal hub and small utilities by adiew, live at [adi3www.fun](https://adi3www.fun/).

<a href="https://adi3www.fun/">
  <img src="social-preview.png" alt="adi3www.fun" width="100%">
</a>

## what is this

minimalist old-web style personal site and browser-based utility collection. monospace, dark gray, subtle crt scanlines, zero bloat.

## pages & tools

- [`/`](https://adi3www.fun/) — the tagline, plus a links menu (see [links](#links))
- [privacy](https://adi3www.fun/privacy/) covers the calculators, shared links, analytics and cookies. it follows links in the footer.
- [about](https://adi3www.fun/about/) — accountant, musician, tinkerer, degen
- [`/tools`](https://adi3www.fun/tools/) — small utilities by adiew
  - [`/tools/dca`](https://adi3www.fun/tools/dca/) — dca calc: buy more and see how far your average market cap drops
  - [`/tools/be`](https://adi3www.fun/tools/be/) — break even calc: see how much a coin needs to pump to get back to even
  - [`/tools/ip`](https://adi3www.fun/tools/ip/) — ip calc: ipv4 & ipv6 subnet calculator with vlsm planner, cidr merge, range to cidr and cloud (aws, azure, gcp) reserved addresses. calculations run in memory. only copy link builds a url containing the active tab’s inputs. opening a shared link imports the fields and removes the fragment. clear all resets every tab without changing the clipboard or revoking previously shared links.

## links

the links menu on every page. referral links are marked `ref` on the site.

- [x](https://x.com/adi3www)
- [github](https://github.com/adi3www)
- [pump.fun](https://pump.fun/u/adi3www) (ref)
- [terminal](https://trade.padre.gg/rk/adi3www) (ref)
- [basedbot](https://t.me/based_eth_bot?start=r_adi3www) (ref)
- [spotify](https://open.spotify.com/user/31kq6tck5pgbsc7tm3xl42gslgkq)
- [youtube](https://www.youtube.com/@adi3www)

## public identity

the homepage defines the website and its publisher in json-ld. keep public profiles in sync with the about page. the tools and privacy policy reference the same person at `https://adi3www.fun/#person`.

## built with

plain html, css and vanilla javascript. no dependencies. the calculators run in the browser. cloudflare pages bundles the security middleware and the csp report endpoint separately.

- **hosting:** cloudflare pages deploys from `main` with `dist/` as output, configured by `wrangler.toml`. keep `functions/` at the project root. set **settings → build → build configuration → build command** to `npm run build` once. pages then regenerates and checks the site before publishing each deployment, even when github actions is off.
- **security headers:** `_headers` sets a strict csp (`default-src 'none'`), hsts, `x-frame-options`, `referrer-policy`, `permissions-policy` and cache rules.
- **cloudflare js detections** use a fresh script nonce on each html response through `functions/_middleware.js`. keep the fallback headers aligned with `_headers`. the build regenerates `_routes.json` for html and the reporting endpoint.
- **analytics** run on the home, about and tools overview pages. the calculators and privacy policy use only first-party scripts. clear all resets every calculator field and result, including hidden tabs. leaving the page clears the calculation.
- **social previews:** the `social-preview.png` images are made by hand and committed as they are, nothing generates them automatically.

## production files and link checks

- `scripts/build-dist.mjs` rebuilds `dist/` from public html and an asset list. add new public assets there. repository metadata, functions and build scripts stay outside the output.
- every build checks local links, fragments, css resources, javascript imports and generated indexes against `dist/`. check the [weekly link job](.github/workflows/links.yml) on mondays at 09:17 jakarta time or run it manually on `main`. locally use `npm run build` then `npm run links`.
- external probes use approved https hosts. add new destinations to `scripts/check-links.mjs` after review. referral links only get a domain check. repeated 404 or 410 responses fail the job. blocked probes, unexpected redirects and timeouts produce warnings for manual review.
- the enforced csp stays active. a report-only policy tests narrower tag manager hosts and worker restrictions. `/csp-report` accepts browser reports up to 16 kib and logs only directive counts. check cloudflare function logs before tightening enforcement.
- renew [security.txt](.well-known/security.txt) before its expiry. the weekly job flags the final 30 days and builds fail on an expired file.

## publishing and checks

- after pushing to `main`, check the pages build log for `validated sitemap, robots.txt and llms.txt`. the build must generate `dist/` before deployment.
- [site checks and index sync](.github/workflows/site-index.yml) runs `npm run build` and `npm test` on branch pushes, pull requests into `main` and manual runs. the test job has read-only access. the [actions history](https://github.com/adi3www/adi3www-fun/actions/workflows/site-index.yml) shows the result for each commit.
- after a successful push or manual run on `main`, the sync job commits only generated changes on a temporary branch. it uses the built-in token to dispatch the same checks there. only this job can write contents, dispatch workflows and report commit statuses. it never runs on pull requests or on the temporary branch.
- the job verifies the exact commit, build, tests and regenerated files before reporting the required commit status with a link to the test run. only then does it fast-forward `main`. it stops if a newer commit wins the race and removes the temporary branch if it is unchanged. no personal access token or branch protection bypass is needed.
- require the build and test check from github actions on `main`. push edits to a branch first, then merge or fast-forward after the check passes. the sync job is conditional and should not be a required check.
- cloudflare pages builds independently. a green pages deployment does not confirm that github actions ran. to test manually, select the workflow under **actions**, choose **run workflow** and select the branch.
- use node 22 or newer and a full git checkout. `npm run build` updates [sitemap.xml](https://adi3www.fun/sitemap.xml), [llms.txt](https://adi3www.fun/llms.txt) and the pages routes, then validates the release.
- add a public page such as `tools/new/index.html` with a title and one self-referencing canonical url on `https://adi3www.fun`. update the navigation and add an optional description in `scripts/site-index.mjs`.
- pages marked noindex, 404 pages, source directories, dotfiles and directories starting with an underscore are excluded. being absent from the sitemap does not restrict access.
- dates use relevant git changes in jakarta time. markup, links and calculator logic count. deployment time, stylesheets and cache keys do not. a shallow pages checkout fetches public history during the build.
- `npm test` checks the site, the calculators, csp and privacy, and tests the index generator in a disposable git repository. `node scripts/verify-index.mjs` checks already generated files without rebuilding.

## disclaimer

the dca calc and the break even calc give estimates only, before fees and slippage. not financial advice.

the ip calc is for planning: results follow the public rfcs and the cloud providers' documented reserved-address rules, but double check before you change a production network.

## security

see [security policy](https://github.com/adi3www/adi3www-fun/security/policy).
