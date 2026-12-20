# Coinfolio Pro

A local portfolio tracker with real Coinbase GBP markets, dated holdings and read-only Ethereum lookups. No exchange orders, private keys or custody.

## Start on a Mac

Extract the whole ZIP to a writable folder. Use Node.js 24 LTS or Node 22.13+ with node:sqlite enabled. Open Start.command, or open Terminal in this directory and run:

    node local.mjs

Open http://127.0.0.1:4173 in a browser. Keep the terminal open. Control-C stops the server. Windows and Linux users can use the same Node command. Do not open dist/index.html directly. The built files and local server are included, so running the app requires no package installation. Internet access is required for market and wallet data.

## Workflow

1. Browse Markets without an account. Choose a ticker to chart it. The streaming indicator follows Coinbase feed messages. Quotes are last trades, which may be old. Check the timestamp. HTTP updates run about once per minute while visible. Use Refresh to reload candles.
2. Create a local account with a separate password. There is no recovery service. A session lasts up to 12 hours and ends if the server restarts.
3. Record a buy, sell, deposit or withdrawal with the event time in local time. Enter amounts in GBP. Transactions are bookkeeping records only. Use Transactions to export, delete erroneous entries or import an unmodified Coinfolio export. Imports append records. Avoid importing the same file twice.
4. Older Coinfolio Live exports contain balances and average costs only. They become deposits dated at import time. Pro exports retain event times. Historical records before import cannot be inferred from an old balance. Blank or zero acquisition costs need a valid cost before import.
5. Portfolio charts use recorded quantities at each UTC day end and completed Coinbase closing prices. Missing days are omitted, and the chart connects available points. The range is at most 90 days. A portfolio opened today has no completed day yet. This is holdings value, not a cash-flow-adjusted performance index. Sales remove assets, and sale proceeds are not kept as a cash balance.
6. Stars save markets. Watchlist alerts display in the open window at the last known price. They are not background notifications. Settings changes the display currency using available GBP rates from ExchangeRate-API, including for past chart dates. It does not change recorded GBP costs.
7. Wallets accepts public Ethereum addresses, or requests a public address from an injected wallet. Review the address before adding. PublicNode receives the address to read native ETH, Ethereum mainnet USDC and gas. The Etherscan link opens external history. This does not import on-chain transactions or add balances to your portfolio.

## Calculations and data

The ledger uses Decimal.js for average-cost arithmetic. Acquisition fees increase cost. Sales realise proceeds less proportionate basis and fees. Withdrawals remove proportional cost and expense their fee. Deposits require original unit cost. Events at the same timestamp follow entry order. Overselling is rejected. These figures are not a tax calculation.

Analytics shows daily volatility, a two-standard-deviation flag and a local nearest-neighbour model. It ranks the latest three-day log-return window by distance to its fifth nearest historical neighbour, using up to 91 completed daily bars. No trading signals or forecasts are generated. Gaps in the source series can affect results.

## Storage and privacy

The server listens only on 127.0.0.1. Account data is stored in coinfolio.sqlite alongside the app by default. Stop the server before backing up that file. Do not publish a database, CSV or secrets. Passwords use salted scrypt hashes. Portfolio records are not encrypted on disk. Local users with file access can read them. This local HTTP configuration is not for public deployment. Public API providers receive requests from your browser for tickers, exchange rates and addresses as applicable. No remote accounts or cloud synchronisation are set up.

For a separate PostgreSQL database you administer, set DATABASE_URL before startup. The app creates the accounts table if absent. Switching databases does not migrate data. The default SQLite path was used for local testing.

## Source

Vue 3, TypeScript, Vite, Express, SQLite or PostgreSQL, ethers and TradingView Lightweight Charts. To rebuild from source with Node 24:

    npm ci
    npm test
    npm run build
    sh package-server.sh
    npm start

The development start script uses server.js and the compiled dist directory. local.mjs bundles the backend for distribution. Tests use a separate in-memory SQLite database. Third-party notices are included in THIRD-PARTY.txt. TradingView Lightweight Charts™ © 2026 TradingView, Inc. https://www.tradingview.com/
