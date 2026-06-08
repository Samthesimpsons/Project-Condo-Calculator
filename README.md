# Condo Breakeven Calculator

An interactive calculator for the **resale economics of a Singapore private condominium**. Given a purchase, it computes the sale price at which your economic profit is exactly zero for any holding period, models a specific sale price, and solves for the price needed to hit a target annual return.

It accounts for Seller's Stamp Duty (SSD) bands, agent commission (plus GST), mortgage interest, holding costs, CPF refunds with accrued interest, and legal fees, and charts how breakeven shifts as the SSD clock runs down.

> This is a calculation tool, not financial advice.

## Stack

- [React 18](https://react.dev/)
- [Vite](https://vite.dev/) (dev server + build)
- [Recharts](https://recharts.org/) (breakeven chart)

The entire app lives in `src/App.jsx`.

## Prerequisites

- [Node.js](https://nodejs.org/) 18+ (tested on 22)
- [pnpm](https://pnpm.io/) 10+

## Getting started

```bash
pnpm install          # install dependencies (lifecycle scripts blocked by default)
pnpm run dev          # start the dev server at http://localhost:5173
```

Other scripts:

```bash
pnpm run build        # production build into dist/
pnpm run preview      # serve the production build locally
pnpm run audit        # report known vulnerabilities (moderate and above)
```

## Security posture

npm's biggest practical risk is a malicious dependency running code on your machine during install via a `postinstall` lifecycle script. This project is set up to neutralize that:

- **Lifecycle scripts are blocked by default.** pnpm v10 does not run dependency build scripts unless they are explicitly allow-listed. The only allow-listed package is `esbuild` (a Vite dependency that needs to set up its platform binary), declared under `pnpm.onlyBuiltDependencies` in `package.json` after vetting. See `.npmrc` for the rationale.
- **The lockfile is committed.** `pnpm-lock.yaml` pins the exact dependency tree. For reproducible, tamper-evident installs use `pnpm install --frozen-lockfile`.
- **Minimal dependency surface.** Only React, Recharts, Vite, and the React plugin are pulled in. No linter or extra tooling, to keep the install small and auditable.
- **Run `pnpm run audit`** before adopting new packages, and prefer letting a release age a couple of weeks before upgrading, since compromised versions are usually caught and pulled quickly.

`pnpm audit` only flags *known, published* vulnerabilities. It does not detect a freshly malicious package, so the script-blocking above is the primary defense.

## Project structure

```
.
├── index.html          # Vite entry HTML
├── package.json        # scripts, pinned deps, build-script allowlist
├── vite.config.js      # Vite + React plugin config
├── .npmrc              # install hardening
├── .gitignore
└── src/
    ├── main.jsx        # React entry point
    ├── App.jsx         # the calculator (all logic + UI)
    └── index.css       # minimal global styles
```
