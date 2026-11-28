# Condo Breakeven Calculator

An interactive calculator for the **resale economics of a Singapore private condominium**. It computes the breakeven sale price for any holding period, models a specific sale price, and solves for the price needed to hit a target annual return — accounting for SSD, agent commission (plus GST), mortgage interest, holding costs, CPF refunds with accrued interest, and legal fees.

> This is a calculation tool, not financial advice.

React 18 + Vite + Recharts. The entire app lives in `src/App.jsx`.

## Getting started

Requires [Node.js](https://nodejs.org/) 20.19+ or 22.12+ (Vite 8 requirement) and [pnpm](https://pnpm.io/) 10+.

```bash
pnpm install          # install dependencies
pnpm run dev          # start the dev server at http://localhost:5173
pnpm run build        # production build into dist/
pnpm run preview      # serve the production build locally
pnpm run audit        # report known vulnerabilities (moderate and above)
```

Dependency lifecycle scripts are blocked. pnpm 10+ blocks them by default and runs them only for allowlisted packages. pnpm 10 reads the empty `pnpm.onlyBuiltDependencies` allowlist in `package.json`. pnpm 11 ignores that field and uses `allowBuilds` in `pnpm-workspace.yaml`. `ignore-scripts=true` in `.npmrc` protects npm users. pnpm 11 does not read that setting from `.npmrc`. Vet any package before you allow its build scripts.
