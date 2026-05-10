# BlindBid RWA

> Confidential RWA credit desk for encrypted solvency, sealed lender bids, private rate discounts, and treasury payouts.

[![Built with Zama FHEVM](https://img.shields.io/badge/Built%20with-Zama%20FHEVM-f5c15a?style=for-the-badge)](https://www.zama.ai/)
[![Network Sepolia](https://img.shields.io/badge/Network-Sepolia-627eea?style=for-the-badge)](https://sepolia.etherscan.io/address/0x14367569Aa6e63247f88776e8feCaE1166666319)
[![Track Onchain Finance](https://img.shields.io/badge/Track-Onchain%20Finance-111827?style=for-the-badge)](#hackathon-track-targeted)
[![Live Demo](https://img.shields.io/badge/Demo-Live%20Frontend-22c55e?style=for-the-badge)](https://blindbid-nextjs.vercel.app)

## Live Links

- Demo website: [https://blindbid-nextjs.vercel.app](https://blindbid-nextjs.vercel.app)
- Smart contract and frontend repo: [https://github.com/Stella112/Blindbid](https://github.com/Stella112/Blindbid)
- Sepolia contract: [`0x14367569Aa6e63247f88776e8feCaE1166666319`](https://sepolia.etherscan.io/address/0x14367569Aa6e63247f88776e8feCaE1166666319)
- Main contract: [`packages/foundry/src/BlindBid.sol`](packages/foundry/src/BlindBid.sol)

## The Problem

Public blockchains are powerful, but they expose too much. A borrower who wants credit against tokenized real estate, invoices, receivables, or treasury assets should not have to reveal reserves, liabilities, collateral value, interest rates, payroll flows, or family support payments to the entire internet.

That privacy gap blocks real adoption. Families, SMEs, diaspora communities, and RWA issuers need a way to prove financial health, receive competitive credit bids, and execute treasury payouts without turning their balance sheet into public data.

## The Solution

BlindBid RWA is a confidential credit and treasury dark pool built with Zama FHEVM.

It lets users:

- Prove solvency privately with encrypted reserve stress tests.
- Receive sealed lender bids without exposing rates, limits, compliance scores, or losing offers.
- Run encrypted treasury payouts for remittances, payroll, suppliers, dividends, or family support.

The user experience is simple: submit encrypted financial data, let the contract compute private eligibility and rate discounts, then reveal only the result each wallet is authorized to see.

## Why It Matters

BlindBid turns confidentiality into a real financial primitive:

- Borrowers can get better terms without exposing their books.
- Lenders can compete privately without leaking strategy.
- Recipients can receive payouts without public amount leakage.
- RWA issuers can keep collateral values current through encrypted revaluation.
- AI agents can participate through x402-style encrypted access fees.

## Core Features

### 1. Private RWA Credit Package

Borrowers submit encrypted requested loan amount, collateral value, risk score, reserves, receivables, and liabilities. The contract stores encrypted handles and computes a private stress-test result.

### 2. FHE Solvency-Weighted Rate Discount

The solvency score is not just a badge. It directly changes economics:

- Strong encrypted solvency: up to 30 percent rate discount.
- Healthy encrypted solvency: medium discount.
- Passing encrypted solvency: small discount.
- Failed stress test: bids are not eligible.

### 3. RWA Dark Pool With Sealed Bids

Lenders or AI agents submit encrypted base rate, max loan size, compliance score, and x402-style bid fee. The contract privately checks eligibility and computes effective rates.

### 4. Private Collateral Revaluation

Borrowers can update encrypted collateral and reserve values after a deal is created. The contract recomputes hidden solvency so future treasury actions use current financial health.

### 5. Solvency-Gated Payout Streams

After a match, borrowers create encrypted payout streams for remittances, payroll, invoices, dividends, or suppliers. Each execution is checked against encrypted solvency and x402-style access payment status.

### 6. Authorized Result Decryption

Borrowers, lenders, and recipients only load and decrypt the encrypted results they are allowed to see. Public users see workflow metadata only.

## Architecture

```mermaid
flowchart LR
    A["Borrower encrypts credit request"] --> B["BlindBid.sol stores ciphertext handles"]
    A2["Borrower encrypts reserves"] --> C["FHE stress test"]
    C --> D["Encrypted solvency score"]
    E["Lenders encrypt sealed bids"] --> F["Private matching engine"]
    D --> F
    F --> G["Encrypted winner and effective rate"]
    H["Collateral revaluation"] --> C
    G --> I["Encrypted payout stream"]
    J["x402-style encrypted access fee"] --> I
    I --> K["Solvency-gated payout execution"]
    K --> L["Authorized decrypt by borrower, lender, or recipient"]
```

## Technical Flow

1. Browser encrypts borrower credit data with `@zama-fhe/react-sdk`.
2. Contract converts encrypted inputs with `FHE.fromExternal(..., inputProof)`.
3. Contract persists ciphertexts and grants itself access with `FHE.allowThis`.
4. Borrower reserve data feeds an encrypted stress test.
5. Lender sealed bids are encrypted and submitted onchain.
6. Contract uses FHE comparisons and `FHE.select` to compute eligibility and effective rates.
7. Borrower matches the best private offer.
8. Borrower creates encrypted payout streams.
9. Authorized wallets load ciphertext handles and decrypt only their allowed values.

## Tech Stack

- Zama FHEVM Solidity
- Foundry
- Next.js
- TypeScript
- Wagmi and RainbowKit
- `@zama-fhe/react-sdk`
- Sepolia testnet

## Hackathon Track Targeted

### Zama Developer Program Mainnet Season 2: Builder Track

BlindBid targets the **Onchain Finance** category. It demonstrates a real-world FHE use case for confidential RWA credit, private lending markets, solvency-aware finance, and encrypted treasury execution.

It satisfies the Builder Track requirements by including:

- Functioning dApp demo using the Zama Protocol.
- Smart contract and frontend implementation.
- Real-world use case for FHE in RWA finance.
- Clear documentation and demo flow.
- Sepolia deployment.

## Deployed Contract

| Network | Contract | Address |
| --- | --- | --- |
| Sepolia | BlindBid | [`0x14367569Aa6e63247f88776e8feCaE1166666319`](https://sepolia.etherscan.io/address/0x14367569Aa6e63247f88776e8feCaE1166666319) |

## Key Files

| Area | File |
| --- | --- |
| Smart contract | [`packages/foundry/src/BlindBid.sol`](packages/foundry/src/BlindBid.sol) |
| Deployment script | [`packages/foundry/script/DeployBlindBid.s.sol`](packages/foundry/script/DeployBlindBid.s.sol) |
| Frontend UI | [`packages/nextjs/app/page.tsx`](packages/nextjs/app/page.tsx) |
| FHE transaction hook | [`packages/nextjs/hooks/blindbid/useBlindBid.tsx`](packages/nextjs/hooks/blindbid/useBlindBid.tsx) |
| ABI and deployed address | [`packages/nextjs/contracts/BlindBid.ts`](packages/nextjs/contracts/BlindBid.ts) |

## Quick Start

```bash
pnpm install
pnpm contracts:install
pnpm contracts:build
pnpm start
```

Open:

```text
http://localhost:3000/treasury
```

## Environment

Create `.env.local` from `.env.example`:

```bash
cp .env.example .env.local
```

Example values:

```bash
SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
NEXT_PUBLIC_SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
DEPLOYER_PRIVATE_KEY=<your-testnet-private-key>
ETHERSCAN_API_KEY=
NEXT_PUBLIC_ALCHEMY_API_KEY=
```

## Deploy To Sepolia

```bash
pnpm deploy:sepolia
pnpm generate
```

Current Sepolia deployment:

```text
0x14367569Aa6e63247f88776e8feCaE1166666319
```

## Test And Build

```bash
pnpm contracts:test
pnpm next:check-types
pnpm next:build
```

## Demo Flow

1. Connect wallet on Sepolia.
2. Open `/treasury`.
3. Borrower submits encrypted credit request and reserve stress pack.
4. Lender or AI agent submits encrypted dark-pool bid.
5. Borrower clicks `Match Bid`.
6. Borrower optionally updates collateral and reserves.
7. Borrower creates encrypted payout stream.
8. Recipient or agent submits encrypted x402-style access fee.
9. Execute payout.
10. Authorized wallets decrypt only their own result handles.

## Submission Description

```text
Confidential RWA credit desk for encrypted solvency, sealed lender bids, private rate discounts, and treasury payouts.
```

## Pitch

BlindBid RWA makes public Ethereum usable for private credit. Borrowers prove solvency without revealing reserves, lenders bid without leaking strategy, and treasury payouts execute only when encrypted financial health stays strong.
