# FlexToken Frontend

Public portal to interact with the FlexToken basket suite on Sepolia. Contract addresses are loaded from environment
configuration so that end users simply pick a basket, specify the mUSD amount, and execute the approval + buy/mint
flow from a single dashboard.

## Local setup

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev -- -p 3005
```

Then open <http://localhost:3005>.

### Required environment variables (`.env.local`)

- `NEXT_PUBLIC_RPC_URL`: Sepolia RPC endpoint (e.g. https://sepolia.infura.io/v3/…)
- `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`: WalletConnect project id for RainbowKit
- `NEXT_PUBLIC_TOKENS`: JSON array of basket definitions (id, label, basketAddress, optional minterAddress, optional musdAddress)

Optional helpers:

- `NEXT_PUBLIC_MUSD_ADDRESS`: fallback mUSD address if not provided per basket
- `NEXT_PUBLIC_BASKET_ADDRESS`: legacy single-basket fallback
- `NEXT_PUBLIC_MINTER_ADDRESS`: legacy single minter fallback
- `NEXT_PUBLIC_FALLBACK_RATE`: default mUSD→basket fallback conversion rate
- `NEXT_PUBLIC_ADMIN`: admin address for `/admin`

## NPM scripts

- `npm run dev`: start Next.js in development mode
- `npm run build` / `npm run start`: production build and start
- `npm run test`: unit tests (Vitest)
- `npm run test:e2e`: Playwright smoke tests
- `npm run prepare`: install Playwright browsers

## Structure

- `app/`: Next.js App Router (`/`, `/faq`, `/admin`)
- `components/`: reusable UI (connect card, balance card, acquisition form, toasts)
- `lib/`: environment parsing, wagmi config, Zustand stores, format utilities
- `abis/`: minimal ABIs for mUSD / Basket / Minter
- `tests/`: unit and E2E suites

## Notes

- Transactions and preferences are persisted locally via Zustand + `localStorage`.
- Basket and minter addresses are read-only and controlled by the environment configuration; use `NEXT_PUBLIC_TOKENS`
  to expose multiple baskets in the UI.
- The admin page only affects local state (no on-chain mutations).
- Ensure the connected wallet holds mUSD on Sepolia to test the full flow.
