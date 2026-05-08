# BlindBid RWA

Confidential RWA treasury dark pool with FHE solvency-weighted rates, x402-ready agent bidding, and solvency-gated treasury payouts.

BlindBid is a Zama FHEVM Builder Track dApp. A borrower posts encrypted loan terms and encrypted reserve data, lenders or agents submit encrypted dark-pool bids, and the contract privately computes eligibility, stress-test status, effective discounted rates, encrypted winner flags, private collateral revaluations, x402-style bid/access gates, and solvency-gated payout approvals.

## The Killer Feature

**FHE Solvency-Weighted Rate Discount**

The reserve stress test is not just a badge. A hidden solvency score directly reduces lender rates during private matching:

- strong encrypted solvency score: up to 30 percent discount
- healthy score: medium discount
- passing score: small discount
- failing stress test: offers are not eligible

The public sees safe metadata only. Borrower reserves, risk score, lender rates, max sizes, compliance scores, effective rates, x402 bid fees, payout access fees, and losing offers stay encrypted.

## Dark Pool Features

- **Sealed dark-pool bids:** lenders or AI agents submit encrypted rate, max size, compliance score, and x402-style bid fee.
- **x402-ready bid gate:** the contract checks that the encrypted bid fee clears the private dark-pool access requirement before the offer can win.
- **Private best-offer matching:** matching uses encrypted solvency, encrypted lender capacity, encrypted compliance, encrypted x402 fee status, and encrypted effective rates.

## Treasury Features

BlindBid now acts like a private treasury desk for tokenized RWA issuers:

- **Private collateral revaluation:** the borrower can update encrypted collateral and reserve values after a deal is created. The contract recomputes the hidden solvency score and uses the latest treasury health for future actions.
- **Private payout streams:** after a matched loan, the borrower can create encrypted payout streams for remittances, payroll, invoices, or distributions. Each execution is gated by the latest encrypted solvency state.
- **x402-ready payout gate:** payout streams can include an encrypted agent/service fee. A recipient or agent submits an encrypted payment amount, and the contract privately checks that the fee covers access before allowing payout execution.
- **Treasury executor:** the UI groups credit requests, collateral revaluation, matching, and payout execution into one operating desk. Contracts do not run in the background; every treasury action is executed by a transaction and checked against private solvency on-chain.

## Stack

- Zama FHEVM Solidity
- Foundry
- Next.js
- Wagmi/RainbowKit
- `@zama-fhe/react-sdk`

## Key Files

- `packages/foundry/src/BlindBid.sol`
- `packages/foundry/script/DeployBlindBid.s.sol`
- `packages/nextjs/app/page.tsx`
- `packages/nextjs/hooks/blindbid/useBlindBid.tsx`
- `packages/nextjs/contracts/BlindBid.ts`

## Local Commands

```bash
pnpm install
pnpm contracts:install
pnpm contracts:build
pnpm start
```

## Sepolia Deployment

Copy `.env.example` to `.env.local`, then set:

```bash
SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
DEPLOYER_PRIVATE_KEY=<burner-wallet-private-key>
ETHERSCAN_API_KEY=
```

Then run:

```bash
pnpm deploy:sepolia
```

After deployment, run `pnpm generate` if needed so the frontend receives the deployed BlindBid address and ABI.

## Demo Script

1. Connect wallet.
2. Borrower submits encrypted credit request plus reserve stress package.
3. Lender or agent submits encrypted dark-pool bid with x402 bid fee.
4. Borrower clicks `Match best private offer`.
5. Borrower optionally updates collateral/reserves with `Revalue collateral`.
6. Borrower creates a private payout stream for the matched deal.
7. Recipient or agent submits the encrypted x402 fee.
8. Borrower, recipient, or any caller executes the due payout.
9. Authorized wallets decrypt solvency score, stress pass, effective rate, winner flag, bid x402 fee status, payout x402 settlement status, payout amount, and payout allowed flag.

Pitch line:

> BlindBid lets tokenized RWA issuers borrow, revalue collateral, accept x402-ready dark-pool bids, and run private treasury payouts from strong encrypted reserves, while lender rates, institutional compliance limits, agent fees, and payout amounts stay confidential on a public chain.
