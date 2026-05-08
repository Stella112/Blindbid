"use client";

import { ReactNode, useMemo, useState } from "react";
import { useAccount } from "wagmi";
import {
  ArrowPathIcon,
  BanknotesIcon,
  CheckCircleIcon,
  KeyIcon,
  LockClosedIcon,
  MagnifyingGlassIcon,
  PlayIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import { RainbowKitCustomConnectButton } from "~~/components/helper/RainbowKitCustomConnectButton";
import { BorrowerForm, OfferForm, PayoutForm, useBlindBid } from "~~/hooks/blindbid/useBlindBid";

type View = "borrower" | "offer" | "treasury" | "results";

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.045] px-4 py-3 text-base text-stone-100 outline-none transition placeholder:text-stone-500 focus:border-amber-300/60 focus:bg-white/[0.07] focus:shadow-[0_0_0_3px_rgba(245,193,90,0.08)]";
const labelClass = "text-xs font-semibold uppercase text-stone-400";
const primaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-amber-300 px-5 py-3 text-sm font-semibold text-stone-950 shadow-[0_0_32px_rgba(245,193,90,0.18)] transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:bg-stone-700 disabled:text-stone-500";
const secondaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.045] px-5 py-3 text-sm font-semibold text-stone-100 transition hover:border-amber-300/40 hover:bg-white/[0.07] disabled:cursor-not-allowed disabled:bg-stone-900 disabled:text-stone-600";

const glassPanel =
  "rounded-lg border border-white/10 bg-[linear-gradient(145deg,rgba(31,34,39,0.78),rgba(13,16,20,0.66)_62%,rgba(245,193,90,0.08))] shadow-[inset_0_1px_rgba(255,255,255,0.08),0_18px_60px_rgba(0,0,0,0.32)] backdrop-blur-xl";

const glassSurface = "rounded-lg border border-white/10 bg-white/[0.045] backdrop-blur-xl";

const defaults: BorrowerForm = {
  collateralLabel: "Lagos tokenized real-estate pool A",
  maturity: "180",
  requestedAmount: "250000",
  collateralValue: "640000",
  riskScore: "620",
  cash: "260000",
  treasuries: "420000",
  rwaCollateral: "380000",
  receivables: "190000",
  liabilities: "760000",
};

const offerDefaults: OfferForm = {
  dealId: "1",
  baseRateBps: "1200",
  maxLoanAmount: "300000",
  complianceScore: "820",
  x402BidFeePaid: "100",
};

const payoutDefaults: PayoutForm = {
  dealId: "1",
  recipient: "",
  cadenceDays: "0",
  totalPeriods: "3",
  perPeriodAmount: "25000",
  totalBudget: "75000",
  x402FeeDue: "250",
  x402FeePaid: "250",
};

const statusLabel = (status?: number) => {
  if (status === 1) return "Offers open";
  if (status === 2) return "Matched";
  return "Not loaded";
};

const shortAddress = (value?: string) => {
  if (!value || value === "0x0000000000000000000000000000000000000000") return "-";
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
};

const Field = ({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) => (
  <label className="space-y-2">
    <span className={labelClass}>{label}</span>
    <input className={inputClass} type={type} value={value} onChange={event => onChange(event.target.value)} />
  </label>
);

const ViewButton = ({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) => (
  <button
    className={`flex min-h-14 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold transition ${
      active
        ? "border-amber-300/70 bg-amber-300 text-stone-950 shadow-[0_0_30px_rgba(245,193,90,0.16)]"
        : "border-white/10 bg-white/[0.045] text-stone-300 hover:border-amber-300/40 hover:text-stone-50"
    }`}
    onClick={onClick}
  >
    {icon}
    {label}
  </button>
);

const Stat = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className={glassSurface + " p-4"}>
    <div className="text-xs font-semibold uppercase text-stone-500">{label}</div>
    <div className="mt-2 min-h-6 break-all text-lg font-semibold text-stone-100">{value}</div>
  </div>
);

const Panel = ({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) => (
  <section className={glassPanel}>
    <div className="flex flex-col gap-4 border-b border-white/10 px-6 py-5 md:flex-row md:items-center md:justify-between">
      <h2 className="text-2xl font-semibold text-stone-50">{title}</h2>
      {actions && <div className="flex flex-col gap-3 sm:flex-row">{actions}</div>}
    </div>
    <div className="p-6 text-stone-100">{children}</div>
  </section>
);

const HandleValue = ({
  label,
  handle,
  decrypted,
}: {
  label: string;
  handle?: string;
  decrypted: Record<`0x${string}`, bigint | boolean | string> | Record<string, unknown>;
}) => {
  const values = decrypted as Record<string, unknown>;
  const clear = handle ? values[handle] : undefined;
  return (
    <div className={glassSurface + " p-5"}>
      <div className="text-xs font-semibold uppercase text-stone-500">{label}</div>
      <div className="mt-3 min-h-10 break-all font-mono text-xs leading-5 text-stone-500">
        {handle || "No handle loaded"}
      </div>
      <div className="mt-4 text-base font-semibold text-stone-100">
        {clear === undefined ? "Encrypted" : typeof clear === "bigint" ? clear.toString() : String(clear)}
      </div>
    </div>
  );
};

export default function Home() {
  const { isConnected } = useAccount();
  const blindBid = useBlindBid();
  const [activeView, setActiveView] = useState<View>("borrower");
  const [borrowerForm, setBorrowerForm] = useState<BorrowerForm>(defaults);
  const [offerForm, setOfferForm] = useState<OfferForm>(offerDefaults);
  const [payoutForm, setPayoutForm] = useState<PayoutForm>(payoutDefaults);

  const publicDeal = useMemo(() => {
    const data = blindBid.publicDeal as readonly [string, string, bigint, number, number] | undefined;
    if (!data) return undefined;
    return {
      borrower: data[0],
      collateralHash: data[1],
      maturity: data[2].toString(),
      status: Number(data[3]),
      offerCount: Number(data[4]),
    };
  }, [blindBid.publicDeal]);

  const publicPayout = useMemo(() => {
    const data = blindBid.publicPayoutStream as
      | readonly [bigint, string, string, bigint, bigint, number, boolean]
      | undefined;
    if (!data) return undefined;
    return {
      dealId: data[0].toString(),
      borrower: data[1],
      recipient: data[2],
      cadenceDays: data[3].toString(),
      nextExecutionAt: data[4].toString(),
      periodsRemaining: Number(data[5]),
      active: data[6],
    };
  }, [blindBid.publicPayoutStream]);

  if (!isConnected) {
    return (
      <main className="min-h-screen bg-[#090b0f] text-stone-100">
        <section className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6">
          <p className="text-sm font-semibold uppercase text-amber-300">BlindBid RWA</p>
          <h1 className="mt-4 max-w-4xl text-5xl font-semibold leading-tight text-stone-50">
            Confidential RWA treasury dark pool.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-stone-400">
            Private solvency, sealed lender bids, x402-ready agent access, and encrypted treasury payouts.
          </p>
          <div className="mt-8">
            <RainbowKitCustomConnectButton />
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090b0f] text-stone-100">
      <section className="relative overflow-hidden border-b border-white/10 bg-[linear-gradient(180deg,#0b0e12_0%,#090b0f_100%)] text-stone-100">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(245,193,90,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(245,193,90,0.035)_1px,transparent_1px)] bg-[size:48px_48px]" />
        <div className="mx-auto grid max-w-7xl gap-6 px-6 py-8 lg:grid-cols-[1fr_420px] lg:items-end">
          <div className="relative">
            <p className="text-sm font-semibold uppercase text-amber-300">BlindBid RWA</p>
            <h1 className="mt-3 text-4xl font-semibold text-stone-50">Confidential RWA treasury dark pool</h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-stone-400">
              Private credit, live collateral, x402 agent bidding, and solvency-gated treasury payouts.
            </p>
          </div>
          <div className={glassPanel + " relative p-4 text-sm"}>
            <div className="text-stone-500">Sepolia contract</div>
            <div className="mt-1 break-all font-mono text-xs text-stone-200">
              {blindBid.address || "Deploy BlindBid to Sepolia"}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        <div className="grid gap-3 md:grid-cols-4">
          <ViewButton
            active={activeView === "borrower"}
            icon={<LockClosedIcon className="h-5 w-5" />}
            label="Borrower"
            onClick={() => setActiveView("borrower")}
          />
          <ViewButton
            active={activeView === "offer"}
            icon={<BanknotesIcon className="h-5 w-5" />}
            label="Dark Pool Bid"
            onClick={() => setActiveView("offer")}
          />
          <ViewButton
            active={activeView === "treasury"}
            icon={<PlayIcon className="h-5 w-5" />}
            label="Treasury"
            onClick={() => setActiveView("treasury")}
          />
          <ViewButton
            active={activeView === "results"}
            icon={<KeyIcon className="h-5 w-5" />}
            label="Results"
            onClick={() => setActiveView("results")}
          />
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Stat label="Active deal" value={blindBid.activeDealId} />
          <Stat label="Deal status" value={statusLabel(publicDeal?.status)} />
          <Stat label="Bid count" value={publicDeal?.offerCount ?? "-"} />
          <Stat label="Active stream" value={blindBid.activePayoutStreamId} />
        </div>

        <section className={glassPanel + " p-5"}>
          <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
            <Field label="Active deal" value={blindBid.activeDealId} onChange={blindBid.setActiveDealId} />
            <Field label="Offer id" value={blindBid.activeOfferId} onChange={blindBid.setActiveOfferId} />
            <Field
              label="Payout stream"
              value={blindBid.activePayoutStreamId}
              onChange={blindBid.setActivePayoutStreamId}
            />
            <button
              className={`${primaryButton} lg:min-w-52`}
              disabled={!blindBid.hasContract || blindBid.isProcessing}
              onClick={blindBid.matchBestOffer}
            >
              <CheckCircleIcon className="h-5 w-5" />
              Match Bid
            </button>
          </div>
        </section>

        {activeView === "borrower" && (
          <Panel
            title="Borrower Package"
            actions={
              <>
                <button
                  className={secondaryButton}
                  disabled={!blindBid.hasContract || blindBid.isProcessing}
                  onClick={() => blindBid.revalueCollateral(borrowerForm)}
                >
                  <ArrowPathIcon className="h-5 w-5" />
                  Revalue Collateral
                </button>
                <button
                  className={primaryButton}
                  disabled={!blindBid.hasContract || blindBid.isProcessing}
                  onClick={() => blindBid.submitBorrowerPackage(borrowerForm)}
                >
                  <LockClosedIcon className="h-5 w-5" />
                  Submit Package
                </button>
              </>
            }
          >
            <div className="grid gap-8 xl:grid-cols-2">
              <div>
                <h3 className="mb-5 text-sm font-semibold uppercase text-stone-500">Credit Terms</h3>
                <div className="grid gap-5 md:grid-cols-2">
                  <Field
                    label="Collateral label"
                    value={borrowerForm.collateralLabel}
                    onChange={value => setBorrowerForm({ ...borrowerForm, collateralLabel: value })}
                  />
                  <Field
                    label="Maturity days"
                    value={borrowerForm.maturity}
                    onChange={value => setBorrowerForm({ ...borrowerForm, maturity: value })}
                  />
                  <Field
                    label="Requested loan"
                    value={borrowerForm.requestedAmount}
                    onChange={value => setBorrowerForm({ ...borrowerForm, requestedAmount: value })}
                  />
                  <Field
                    label="Collateral value"
                    value={borrowerForm.collateralValue}
                    onChange={value => setBorrowerForm({ ...borrowerForm, collateralValue: value })}
                  />
                </div>
              </div>
              <div>
                <h3 className="mb-5 text-sm font-semibold uppercase text-stone-500">Reserve Stress Pack</h3>
                <div className="grid gap-5 md:grid-cols-2">
                  <Field
                    label="Borrower risk score"
                    value={borrowerForm.riskScore}
                    onChange={value => setBorrowerForm({ ...borrowerForm, riskScore: value })}
                  />
                  <Field
                    label="Cash reserves"
                    value={borrowerForm.cash}
                    onChange={value => setBorrowerForm({ ...borrowerForm, cash: value })}
                  />
                  <Field
                    label="Treasury reserves"
                    value={borrowerForm.treasuries}
                    onChange={value => setBorrowerForm({ ...borrowerForm, treasuries: value })}
                  />
                  <Field
                    label="RWA reserves"
                    value={borrowerForm.rwaCollateral}
                    onChange={value => setBorrowerForm({ ...borrowerForm, rwaCollateral: value })}
                  />
                  <Field
                    label="Receivables"
                    value={borrowerForm.receivables}
                    onChange={value => setBorrowerForm({ ...borrowerForm, receivables: value })}
                  />
                  <Field
                    label="Liabilities"
                    value={borrowerForm.liabilities}
                    onChange={value => setBorrowerForm({ ...borrowerForm, liabilities: value })}
                  />
                </div>
              </div>
            </div>
          </Panel>
        )}

        {activeView === "offer" && (
          <Panel
            title="Dark Pool Bid"
            actions={
              <button
                className={primaryButton}
                disabled={!blindBid.hasContract || blindBid.isProcessing}
                onClick={() => blindBid.submitOffer(offerForm)}
              >
                <BanknotesIcon className="h-5 w-5" />
                Submit Bid
              </button>
            }
          >
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-5">
              <Field
                label="Deal id"
                value={offerForm.dealId}
                onChange={value => setOfferForm({ ...offerForm, dealId: value })}
              />
              <Field
                label="Base rate bps"
                value={offerForm.baseRateBps}
                onChange={value => setOfferForm({ ...offerForm, baseRateBps: value })}
              />
              <Field
                label="Max loan"
                value={offerForm.maxLoanAmount}
                onChange={value => setOfferForm({ ...offerForm, maxLoanAmount: value })}
              />
              <Field
                label="Compliance score"
                value={offerForm.complianceScore}
                onChange={value => setOfferForm({ ...offerForm, complianceScore: value })}
              />
              <Field
                label="x402 bid fee"
                value={offerForm.x402BidFeePaid}
                onChange={value => setOfferForm({ ...offerForm, x402BidFeePaid: value })}
              />
            </div>
          </Panel>
        )}

        {activeView === "treasury" && (
          <Panel
            title="Treasury Payout"
            actions={
              <>
                <button
                  className={secondaryButton}
                  disabled={!blindBid.hasContract || blindBid.isProcessing}
                  onClick={() => blindBid.submitX402Payment(payoutForm)}
                >
                  <KeyIcon className="h-5 w-5" />
                  Pay x402 Fee
                </button>
                <button
                  className={secondaryButton}
                  disabled={!blindBid.hasContract || blindBid.isProcessing}
                  onClick={blindBid.executePayout}
                >
                  <PlayIcon className="h-5 w-5" />
                  Execute Payout
                </button>
                <button
                  className={primaryButton}
                  disabled={!blindBid.hasContract || blindBid.isProcessing}
                  onClick={() => blindBid.createPayoutStream(payoutForm)}
                >
                  <LockClosedIcon className="h-5 w-5" />
                  Create Stream
                </button>
              </>
            }
          >
            <div className="grid gap-8 xl:grid-cols-[1fr_360px]">
              <div className="grid gap-5 md:grid-cols-2">
                <Field
                  label="Deal id"
                  value={payoutForm.dealId}
                  onChange={value => setPayoutForm({ ...payoutForm, dealId: value })}
                />
                <Field
                  label="Recipient"
                  value={payoutForm.recipient}
                  onChange={value => setPayoutForm({ ...payoutForm, recipient: value })}
                />
                <Field
                  label="Cadence days"
                  value={payoutForm.cadenceDays}
                  onChange={value => setPayoutForm({ ...payoutForm, cadenceDays: value })}
                />
                <Field
                  label="Total periods"
                  value={payoutForm.totalPeriods}
                  onChange={value => setPayoutForm({ ...payoutForm, totalPeriods: value })}
                />
                <Field
                  label="Per-period amount"
                  value={payoutForm.perPeriodAmount}
                  onChange={value => setPayoutForm({ ...payoutForm, perPeriodAmount: value })}
                />
                <Field
                  label="Total budget"
                  value={payoutForm.totalBudget}
                  onChange={value => setPayoutForm({ ...payoutForm, totalBudget: value })}
                />
                <Field
                  label="x402 fee due"
                  value={payoutForm.x402FeeDue}
                  onChange={value => setPayoutForm({ ...payoutForm, x402FeeDue: value })}
                />
                <Field
                  label="x402 fee paid"
                  value={payoutForm.x402FeePaid}
                  onChange={value => setPayoutForm({ ...payoutForm, x402FeePaid: value })}
                />
              </div>
              <div className={glassSurface + " space-y-3 p-4"}>
                <Stat label="Next stream" value={blindBid.nextPayoutStreamId || "-"} />
                <Stat label="Stream active" value={publicPayout ? String(publicPayout.active) : "-"} />
                <Stat label="Periods left" value={publicPayout?.periodsRemaining ?? "-"} />
                <Stat label="Recipient" value={shortAddress(publicPayout?.recipient)} />
              </div>
            </div>
          </Panel>
        )}

        {activeView === "results" && (
          <Panel
            title="Authorized Results"
            actions={
              <>
                <button className={secondaryButton} disabled={!blindBid.hasContract} onClick={blindBid.readPrivateDeal}>
                  <MagnifyingGlassIcon className="h-5 w-5" />
                  Borrower
                </button>
                <button className={secondaryButton} disabled={!blindBid.hasContract} onClick={blindBid.readOfferResult}>
                  <MagnifyingGlassIcon className="h-5 w-5" />
                  Offer
                </button>
                <button
                  className={secondaryButton}
                  disabled={!blindBid.hasContract}
                  onClick={blindBid.readPayoutStream}
                >
                  <MagnifyingGlassIcon className="h-5 w-5" />
                  Payout
                </button>
                <button
                  className={primaryButton}
                  disabled={!blindBid.hasContract}
                  onClick={blindBid.decryptLoadedHandles}
                >
                  <KeyIcon className="h-5 w-5" />
                  {blindBid.isDecrypting ? "Decrypting" : blindBid.isAllowing ? "Authorizing" : "Decrypt"}
                </button>
              </>
            }
          >
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <HandleValue label="Solvency score" handle={blindBid.dealHandles?.[3]} decrypted={blindBid.decrypted} />
              <HandleValue label="Stress pass" handle={blindBid.dealHandles?.[4]} decrypted={blindBid.decrypted} />
              <HandleValue label="Base rate" handle={blindBid.offerHandles?.[0]} decrypted={blindBid.decrypted} />
              <HandleValue label="Effective rate" handle={blindBid.offerHandles?.[1]} decrypted={blindBid.decrypted} />
              <HandleValue label="Winner flag" handle={blindBid.offerHandles?.[3]} decrypted={blindBid.decrypted} />
              <HandleValue label="Bid x402 fee" handle={blindBid.offerHandles?.[4]} decrypted={blindBid.decrypted} />
              <HandleValue label="Bid fee settled" handle={blindBid.offerHandles?.[5]} decrypted={blindBid.decrypted} />
              <HandleValue label="Payout amount" handle={blindBid.payoutHandles?.[2]} decrypted={blindBid.decrypted} />
              <HandleValue label="Payout allowed" handle={blindBid.payoutHandles?.[3]} decrypted={blindBid.decrypted} />
              <HandleValue label="x402 fee due" handle={blindBid.payoutHandles?.[4]} decrypted={blindBid.decrypted} />
              <HandleValue label="x402 fee paid" handle={blindBid.payoutHandles?.[5]} decrypted={blindBid.decrypted} />
              <HandleValue label="x402 settled" handle={blindBid.payoutHandles?.[6]} decrypted={blindBid.decrypted} />
            </div>
          </Panel>
        )}

        <section className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <div className={glassPanel + " p-5"}>
            <div className="flex items-center gap-2">
              <ShieldCheckIcon className="h-5 w-5 text-amber-300" />
              <h2 className="font-semibold text-stone-50">Deal Snapshot</h2>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <Stat label="Next deal" value={blindBid.nextDealId || "-"} />
              <Stat label="Borrower" value={shortAddress(publicDeal?.borrower)} />
              <Stat label="Maturity" value={publicDeal?.maturity || "-"} />
              <Stat
                label="Collateral hash"
                value={publicDeal?.collateralHash ? shortAddress(publicDeal.collateralHash) : "-"}
              />
            </div>
          </div>
          <div className={glassPanel + " p-5 text-stone-100"}>
            <div className="flex items-center gap-2">
              <LockClosedIcon className="h-5 w-5 text-amber-300" />
              <h2 className="font-semibold text-stone-50">Private Rate Engine</h2>
            </div>
            <p className="mt-3 text-sm leading-6 text-stone-400">
              Strong hidden reserves can reduce the effective lender rate by up to 30 percent.
            </p>
          </div>
        </section>
      </section>

      {blindBid.message && (
        <div className="fixed bottom-4 left-1/2 w-[min(760px,calc(100vw-2rem))] -translate-x-1/2 rounded-lg border border-amber-300/20 bg-stone-950/95 px-4 py-3 text-sm text-stone-100 shadow-[0_18px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl">
          {blindBid.message}
        </div>
      )}
    </main>
  );
}
