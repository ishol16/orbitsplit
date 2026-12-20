# OrbitSplit

OrbitSplit is a Stellar milestone escrow and split payout app for freelancers and small remote teams.

A client locks a milestone payment in a Stellar claimable balance. The freelancer can claim it, while the client refund path opens only after the deadline predicate. The invoice itself stays off chain, only its SHA-256 hash is anchored in the transaction memo. Team payout can then be split across several recipients in one Stellar transaction, with exact stroop level rounding and a public receipt.

## Why Stellar

- Claimable balances provide native escrow without a custodian.
- Claimant predicates encode the refund window on chain.
- Memo hash anchors an invoice without publishing private invoice details.
- Multi operation transactions pay the whole team atomically.
- Horizon gives judges and users a simple audit trail.

## Live testnet proof

Generated 2026-12-20 on Stellar testnet.

- Escrow transaction: `06ef84001524a436badca06b0f66e345922ac95b641af08bd48209d39734c9c9`
- Claim transaction: `c21114fe3300ccfc2162a9dc419a970197bab0eb0f20bd5161e03b94cd7a9186`
- Split transaction: `d6de8c464b8848b90d82b8f31a4acebf9bc40f694cc22fab23ddb82292ee5237`
- Claimable balance ID: `0000000069bfc725172ef974c5ecf014b33e5e6b2a7bf3003342291852b0e906e850a4fc`
- Invoice hash: `a56936e1c9a26f759c10d532bcabb1a8df2a2e4b28110c93e877fcd323979060`

Explorer links are in `public/proof.json` and shown in the web UI.

## How to run

Requirements: Node.js 20 or newer.

```bash
npm install
npm test
npm start
```

Open `http://localhost:4173`.

Generate a fresh end to end Stellar testnet proof:

```bash
npm run demo:testnet
```

The demo creates four testnet accounts, funds them with Friendbot, creates a 25 XLM milestone escrow, claims it as the freelancer, then splits 10 XLM across freelancer, designer, and reviewer in one transaction. It writes public proof to `public/proof.json`. Secret keys are generated in memory for the demo and are never written to disk or printed.

## Environment

No secrets are required for the testnet demo.

Optional variables:

- `PORT`, web server port, default `4173`.
- `STELLAR_HORIZON_URL`, default `https://horizon-testnet.stellar.org`.
- `STELLAR_FRIENDBOT_URL`, default `https://friendbot.stellar.org`.

## Architecture

- `src/core.js`, invoice hashing and exact split calculation.
- `src/stellar.js`, Horizon integration, claimable balance escrow, claim, and split payout.
- `scripts/demo-testnet.js`, reproducible judge demo.
- `public/`, static product UI and proof viewer.
- `test/`, unit tests for hashing and stroop preservation.

## Current limits, stated honestly

- This hackathon version uses native XLM on testnet. Stablecoin assets such as USDC are the next step.
- Wallet signing in the browser is not wired yet. The reproducible demo signs with fresh in memory testnet keys.
- Milestone approval is represented by the freelancer claim in the demo. A production version should add client approval, dispute evidence, and notifications.
- No mainnet funds are used.

## Roadmap

1. Freighter and WalletConnect signing.
2. USDC and EURC milestone escrow.
3. Client approval and dispute window.
4. Invoice PDF import and receipt export.
5. Recurring retainer splits for agencies.

## License

MIT
