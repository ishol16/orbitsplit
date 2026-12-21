# OrbitSplit

OrbitSplit is a Stellar milestone escrow and split payout app for freelancers and small remote teams.

A client locks a milestone payment in a Stellar claimable balance. The freelancer can claim it, while the client refund path opens only after the deadline predicate. The invoice itself stays off chain, only its SHA-256 hash is anchored in the transaction memo. Team payout can then be split across several recipients in one atomic Stellar transaction, with exact stroop level rounding and a public Horizon receipt.

## What works now

- Freighter browser wallet signing. Connect, network check for Stellar testnet, sign escrow, claim, trustline, and split transactions in the wallet. The app never receives a secret key.
- XLM milestone escrow, claim, and split payout.
- Circle testnet USDC milestone escrow, claim, and split payout, including the USDC trustline step in the UI.
- Invoice hashing in the browser with Web Crypto.
- Exact split calculation with BigInt stroops, no floating point loss.
- Public testnet proof for both XLM and USDC flows.

## Why Stellar

- Claimable balances provide native escrow without a custodian.
- Claimant predicates encode the refund window on chain.
- Memo hash anchors an invoice without publishing private invoice details.
- Multi operation transactions pay the whole team atomically.
- Horizon gives judges and users a simple audit trail.

## Live demo

https://ishol16.github.io/orbitsplit/

To try wallet signing, install Freighter, switch it to Testnet, fund the account with Friendbot, then connect. For USDC, add the trustline from the app and get Circle testnet USDC from the Circle faucet, or acquire it on the Stellar testnet DEX.

## Live testnet proof

XLM flow, generated 2026-12-20:

- Escrow: `06ef84001524a436badca06b0f66e345922ac95b641af08bd48209d39734c9c9`
- Claim: `c21114fe3300ccfc2162a9dc419a970197bab0eb0f20bd5161e03b94cd7a9186`
- Split: `d6de8c464b8848b90d82b8f31a4acebf9bc40f694cc22fab23ddb82292ee5237`

Circle testnet USDC flow, generated 2026-12-21, asset `USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`:

- Client trustline: `f9a85b7bb59ae5e015faf8561e9297fc0492b4094ad81250f78ef8f8ab955006`
- Acquire 5 USDC by DEX path payment: `0fda4db00d22f1b562047f7716bfadf2358bae7ef6e60efca8da85da2f5c2b55`
- Escrow 5 USDC: `8eaeb04a01651dff5e8a384d0fcaf252369498a2b30e42ec7450e39312ee504d`
- Claim: `baf2f251490177f7fe2989e952f373a7fc7b81ae083940e825f0e4f2527dd8f9`
- Split 3, 1.25, and 0.75 USDC: `3542545f81d6ac0d541167d1e594cb73e196d77bb600147b58ffea145645d22d`
- Claimable balance ID: `00000000be554ca6ba4cc8450373b7e293a9bd40e6eb991a8f05770022a6e3d476edfe79`

Full proof JSON is in `public/proof.json` and `public/usdc-proof.json`, and shown in the web UI.

## How to run

Requirements: Node.js 20 or newer.

```bash
npm install
npm test
npm start
```

Open `http://localhost:4173`.

Generate a fresh Circle testnet USDC proof:

```bash
npm run proof:usdc
```

The proof script creates four testnet accounts, funds them with Friendbot, adds USDC trustlines, acquires 5 testnet USDC through a DEX path payment, creates a 5 USDC milestone escrow, claims it as the freelancer, then splits it across freelancer, designer, and reviewer in one transaction. Secret keys are generated in memory and are never written to disk or printed.

## Architecture

- `public/index.html`, product UI.
- `public/app.js`, Freighter signing, Horizon submission, escrow, claim, trustline, and split flows.
- `public/proof.js`, independent proof rendering with a bundled static fallback, so wallet SDK loading can never hide the testnet proof.
- `public/core.js`, asset config, BigInt split calculation, invoice canonicalization and hashing.
- `scripts/usdc-proof.js`, reproducible USDC testnet proof.
- `scripts/serve.js`, zero dependency static server.
- `test/core.test.js` and `test/proof.test.js`, unit tests for stroop preservation, amount parsing, USDC issuer, invoice hashing, and proof rendering without wallet SDK imports.

## Honest limits

- Testnet only in this hackathon version, no mainnet funds.
- Milestone approval is represented by the freelancer claim. A production version should add client approval, dispute evidence, and notifications.
- Freighter is the wired browser wallet. WalletConnect and other wallets are roadmap.

## Roadmap

1. Client approval and dispute window.
2. WalletConnect and more Stellar wallets.
3. EURC and recurring retainer splits.
4. Invoice PDF import and receipt export.

## License

MIT
