export default function FaqPage() {
  return (
    <main className="prose prose-invert prose-sm max-w-3xl dark:prose-invert">
      <h1>Frequently asked questions</h1>
      <h2>What is FlexToken?</h2>
      <p>
        FlexToken issues themed ERC-20 baskets that are fully collateralised by a base reserve asset (mUSD on Sepolia).
        Each basket mirrors a curated exposure (FX, bonds, mixed strategies) with fixed allocations. The on-chain
        BasketManager coordinates price updates, proof-of-reserve attestations, and mint/redeem flows, while end users
        interact with standard ERC-20 tokens.
      </p>
      <h3>Project overview (README excerpt)</h3>
      <p>
        The production architecture ingests off-chain market data (Yahoo, Google, Polygon, Chainlink) into a median
        oracle. BasketManager validates those inputs, enforces role-gated mint/redeem, and keeps NAV in sync. Every
        basket remains fully backed thanks to treasury proofs and reserve attestations. Wallets, custodians, and DeFi
        integrations can treat FlexToken baskets as conventional ERC-20 assets.
      </p>
      <h2>How do I acquire a basket?</h2>
      <p>
        Connect your wallet, make sure you hold mUSD on Sepolia, select one of the preconfigured baskets, and enter the
        desired mUSD amount. If the basket relies on a dedicated minter contract you will be prompted to approve mUSD
        before the purchase. Once the transaction confirms, the basket tokens are sent to the chosen recipient address.
      </p>
      <h2>Which baskets can I expose?</h2>
      <p>
        Define them in <code>NEXT_PUBLIC_TOKENS</code> as an array of objects containing <code>id</code>,
        <code>label</code>, <code>basketAddress</code>, and optionally <code>minterAddress</code> and
        <code>musdAddress</code>. Examples from the operational README include EUFX (Euro FX basket), ASFX (Asia FX),
        EUBOND (Euro bonds), ASBOND (Asia bonds), and EUAS (Euro-Asia blend).
      </p>
      <h2>How do I set up the project locally?</h2>
      <p>Clone the repository, move into the <code>frontend/</code> directory and run the following commands:</p>
      <pre>
        <code>{`cd frontend
npm install
cp .env.example .env.local
npm run dev -- -p 3005`}</code>
      </pre>
      <p>Then open <a href="http://localhost:3005">http://localhost:3005</a> in your browser.</p>
      <h2>Which environment variables are required?</h2>
      <p>Add these entries to <code>.env.local</code>:</p>
      <ul>
        <li><code>NEXT_PUBLIC_RPC_URL</code>: Sepolia RPC endpoint (e.g. https://sepolia.infura.io/v3/…)</li>
        <li><code>NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID</code>: WalletConnect project id for RainbowKit</li>
        <li><code>NEXT_PUBLIC_TOKENS</code>: JSON array of basket definitions (id, label, basketAddress, optional minterAddress, optional musdAddress)</li>
        <li><code>NEXT_PUBLIC_MUSD_ADDRESS</code> (optional): fallback mUSD address if not provided per basket</li>
        <li><code>NEXT_PUBLIC_BASKET_ADDRESS</code> (optional): legacy single-basket fallback</li>
        <li><code>NEXT_PUBLIC_MINTER_ADDRESS</code> (optional): legacy single minter fallback</li>
        <li><code>NEXT_PUBLIC_FALLBACK_RATE</code> (optional): fallback mUSD→basket conversion rate</li>
        <li><code>NEXT_PUBLIC_ADMIN</code> (optional): admin address for the <code>/admin</code> page</li>
      </ul>
      <h2>What scripts are available?</h2>
      <ul>
        <li><code>npm run dev</code>: start Next.js in development mode</li>
        <li><code>npm run build</code> / <code>npm run start</code>: production build and start</li>
        <li><code>npm run test</code>: unit tests (Vitest)</li>
        <li><code>npm run test:e2e</code>: Playwright smoke tests</li>
        <li><code>npm run prepare</code>: install Playwright browsers</li>
      </ul>
      <h2>How is the project structured?</h2>
      <ul>
        <li><code>app/</code>: Next.js App Router routes (<code>/</code>, <code>/faq</code>, <code>/admin</code>)</li>
        <li><code>components/</code>: reusable UI (connect card, balance card, acquisition form, toasts)</li>
        <li><code>lib/</code>: environment parsing, wagmi config, Zustand stores, formatting helpers</li>
        <li><code>abis/</code>: minimal ABIs for mUSD, Basket, and Minter contracts</li>
        <li><code>tests/</code>: unit and end-to-end suites</li>
      </ul>
      <h2>Are there any important notes?</h2>
      <ul>
        <li>Transactions and preferences are persisted locally via Zustand and <code>localStorage</code>.</li>
        <li>Basket and minter addresses are read-only: update <code>NEXT_PUBLIC_TOKENS</code> (and redeploy) to change them.</li>
        <li>The admin page only affects local state and never touches on-chain contracts.</li>
        <li>Make sure the connected wallet holds mUSD on Sepolia before attempting basket purchases.</li>
      </ul>
      <h2>Which networks are supported?</h2>
      <p>
        The portal currently targets Sepolia for testing. Switch your wallet to Sepolia in order to interact with
        the deployed contracts.
      </p>
      <h2>What happens if I reject a transaction?</h2>
      <p>
        The app shows a toast stating that the signature was rejected. No transaction is broadcast and you can try
        again whenever you are ready.
      </p>
      <h2>Where can I find setup instructions?</h2>
      <p>
        Refer to the project README (available in <code>frontend/README.md</code>) for the full list of environment
        variables, configuration examples, and developer commands.
      </p>
    </main>
  );
}
