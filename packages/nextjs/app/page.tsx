"use client";

import { ReactNode, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccount } from "wagmi";
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  ArrowRightIcon,
  BanknotesIcon,
  CheckCircleIcon,
  ClockIcon,
  DocumentCheckIcon,
  EyeIcon,
  KeyIcon,
  LockClosedIcon,
  MagnifyingGlassIcon,
  PlayIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UserGroupIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { RainbowKitCustomConnectButton } from "~~/components/helper/RainbowKitCustomConnectButton";
import { BorrowerForm, OfferForm, PayoutForm, useBlindBid } from "~~/hooks/blindbid/useBlindBid";

type View = "borrower" | "offer" | "treasury" | "results";

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/[0.045] px-4 py-3 text-base text-stone-100 outline-none transition placeholder:text-stone-500 focus:border-amber-300/60 focus:bg-white/[0.07] focus:shadow-[0_0_0_3px_rgba(245,193,90,0.08)]";
const labelClass = "text-xs font-semibold uppercase text-stone-400";
const primaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-amber-300 px-5 py-3 text-sm font-bold text-stone-950 shadow-[0_0_36px_rgba(245,193,90,0.22)] transition hover:bg-amber-200 hover:shadow-[0_0_54px_rgba(245,193,90,0.28)] disabled:cursor-not-allowed disabled:bg-stone-700 disabled:text-stone-500";
const secondaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/[0.055] px-5 py-3 text-sm font-bold text-stone-100 shadow-[inset_0_1px_rgba(255,255,255,0.1)] backdrop-blur-2xl transition hover:border-amber-300/45 hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:bg-stone-900 disabled:text-stone-600";

const glassPanel =
  "rounded-lg border border-white/15 bg-[linear-gradient(145deg,rgba(255,255,255,0.12),rgba(20,22,27,0.58)_34%,rgba(7,8,10,0.46)_72%,rgba(245,193,90,0.11))] shadow-[inset_0_1px_rgba(255,255,255,0.18),inset_0_-1px_rgba(245,193,90,0.08),0_24px_90px_rgba(0,0,0,0.42)] backdrop-blur-2xl";

const glassSurface =
  "rounded-lg border border-white/15 bg-[linear-gradient(145deg,rgba(255,255,255,0.105),rgba(255,255,255,0.035)_48%,rgba(245,193,90,0.055))] shadow-[inset_0_1px_rgba(255,255,255,0.14),0_12px_42px_rgba(0,0,0,0.22)] backdrop-blur-2xl";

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

const communityDefaults: BorrowerForm = {
  collateralLabel: "Lagos apartment token",
  maturity: "120",
  requestedAmount: "150000",
  collateralValue: "480000",
  riskScore: "650",
  cash: "180000",
  treasuries: "220000",
  rwaCollateral: "300000",
  receivables: "90000",
  liabilities: "420000",
};

const communityOfferDefaults: OfferForm = {
  dealId: "1",
  baseRateBps: "1100",
  maxLoanAmount: "220000",
  complianceScore: "820",
  x402BidFeePaid: "100",
};

const communityPayoutDefaults: PayoutForm = {
  dealId: "1",
  recipient: "",
  cadenceDays: "0",
  totalPeriods: "3",
  perPeriodAmount: "50000",
  totalBudget: "150000",
  x402FeeDue: "100",
  x402FeePaid: "100",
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

const featureModules = [
  {
    tag: "Stress Test",
    title: "Private Credit Package",
    description: "Submit encrypted loan terms and treasury data. The contract runs a confidential reserve stress test.",
    plain:
      "The borrower proves they are healthy without exposing reserves, liabilities, property value, or requested amount.",
    icon: ShieldCheckIcon,
    featured: false,
  },
  {
    tag: "Signature",
    title: "FHE Solvency-Weighted Rate Discount",
    description: "Strong hidden reserves automatically reduce the effective borrowing rate during matching.",
    plain: "Better private solvency earns better terms, but lenders never see the balance sheet.",
    icon: SparklesIcon,
    featured: true,
  },
  {
    tag: "x402-Ready",
    title: "RWA Dark Pool · Sealed-Bid Matching",
    description: "Lenders and AI agents submit encrypted bids. Capacity, compliance, fees, and rates stay hidden.",
    plain: "The market finds the best private offer without leaking the losing offers.",
    icon: BanknotesIcon,
    featured: false,
  },
  {
    tag: "Live",
    title: "Private Collateral Revaluation",
    description: "Update encrypted collateral and reserves after a deal so future actions use current treasury health.",
    plain: "A fresh appraisal can improve future rates without revealing the new appraisal.",
    icon: ArrowPathIcon,
    featured: false,
  },
  {
    tag: "Gated",
    title: "Private Remittance & Payroll Streams",
    description: "Encrypted payout streams for payroll, suppliers, dividends, or family support.",
    plain: "Recipients claim only their own flow, and each payout is checked against private solvency.",
    icon: PlayIcon,
    featured: false,
  },
  {
    tag: "Workflow",
    title: "Private Treasury Executor",
    description: "One console for credit, revaluation, dark-pool match, x402 access fees, and payout execution.",
    plain: "Every treasury action becomes one clear workflow with private health checks before execution.",
    icon: DocumentCheckIcon,
    featured: false,
  },
];

const flowSteps = [
  "Stress test",
  "Solvency score",
  "Rate discount",
  "Sealed lender bids",
  "Collateral revaluation",
  "x402 access gate",
  "Solvency-gated payout",
];

const encryptedPreview = [
  ["Reserves", "$4.82M"],
  ["Solvency", "0.92"],
  ["Effective APR", "4.18%"],
  ["Open bids", "7"],
];

function ThreadsBackdrop() {
  const strands = Array.from({ length: 18 }, (_, index) => index);

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden bg-[#090b0f]">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(9,11,15,0.36),rgba(9,11,15,0.72)_50%,rgba(4,5,6,0.96))]" />
      <div className="absolute left-1/2 top-0 h-[1080px] w-[1080px] -translate-x-1/2 opacity-80 mix-blend-screen">
        <div className="absolute inset-x-[-8%] top-[34%] h-[420px]">
          {strands.map(index => (
            <span
              key={index}
              className="absolute left-1/2 top-1/2 h-[1px] w-[1180px] origin-center -translate-x-1/2 rounded-full bg-amber-300/70 shadow-[0_0_18px_rgba(238,182,9,0.55)]"
              style={{
                transform: `translate(-50%, ${Math.sin(index * 0.7) * 32 + index * 7}px) rotate(${index * 1.65 - 15}deg) skewX(${index % 2 === 0 ? -18 : 18}deg)`,
                opacity: 0.18 + index * 0.018,
              }}
            />
          ))}
        </div>
        <div className="absolute inset-x-[-16%] top-[48%] h-[420px]">
          {strands.map(index => (
            <span
              key={index}
              className="absolute left-1/2 top-1/2 h-[1px] w-[1280px] origin-center -translate-x-1/2 rounded-full bg-amber-300/60 blur-[0.2px]"
              style={{
                transform: `translate(-50%, ${Math.cos(index * 0.58) * 46 + index * 5}px) rotate(${15 - index * 1.15}deg) skewX(${index % 2 === 0 ? 22 : -22}deg)`,
                opacity: 0.1 + index * 0.012,
              }}
            />
          ))}
        </div>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(9,11,15,0.18)_46%,rgba(9,11,15,0.92)_78%)]" />
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(rgba(245,193,90,0.018)_1px,transparent_1px),linear-gradient(90deg,rgba(245,193,90,0.018)_1px,transparent_1px)] bg-[size:64px_64px]" />
    </div>
  );
}

function LandingPage() {
  const [revealed, setRevealed] = useState(false);
  const [openFeature, setOpenFeature] = useState<(typeof featureModules)[number] | null>(null);

  return (
    <main className="min-h-screen overflow-hidden bg-[#090b0f] text-stone-100">
      <ThreadsBackdrop />

      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <Link className="flex items-center gap-3" href="/">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/40 bg-amber-300/10">
            <LockClosedIcon className="h-4 w-4 text-amber-300" />
          </span>
          <span>
            <span className="block text-sm font-extrabold text-amber-200">BlindBid RWA</span>
            <span className="block text-[10px] font-bold uppercase tracking-[0.24em] text-stone-500">
              FHE Treasury · Zama FHEVM
            </span>
          </span>
        </Link>
        <nav className="hidden items-center gap-8 text-sm text-stone-400 md:flex">
          <a className="transition hover:text-amber-200" href="#features">
            Features
          </a>
          <a className="transition hover:text-amber-200" href="#flow">
            Flow
          </a>
          <Link className="transition hover:text-amber-200" href="/treasury">
            Console
          </Link>
        </nav>
        <Link className={primaryButton + " rounded-full px-5"} href="/treasury">
          Launch Treasury
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </header>

      <section className="relative z-10 mx-auto flex min-h-[660px] max-w-7xl flex-col items-center justify-center px-6 pb-20 pt-16 text-center">
        <div className="rounded-full border border-amber-300/30 bg-white/[0.07] px-4 py-2 text-xs font-extrabold text-amber-200 shadow-[inset_0_1px_rgba(255,255,255,0.18),0_10px_34px_rgba(245,193,90,0.1)] backdrop-blur-2xl">
          Confidential RWA · Built on Zama FHEVM
        </div>
        <h1 className="mt-8 max-w-5xl text-5xl font-black leading-[0.98] text-stone-50 drop-shadow-[0_12px_44px_rgba(0,0,0,0.45)] md:text-8xl">
          A confidential <span className="text-amber-300">treasury dark pool</span> for tokenized assets.
        </h1>
        <p className="mt-6 max-w-2xl text-lg font-semibold leading-8 text-stone-300">
          Private credit, private solvency, private collateral updates, sealed lender bids, and x402-ready payout
          execution, all encrypted on Ethereum.
        </p>
        <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
          <Link className={primaryButton + " rounded-full px-6"} href="/treasury">
            Open Treasury Console
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
          <a className={secondaryButton + " rounded-full px-6"} href="#features">
            Read the protocol
          </a>
        </div>

        <div className={glassPanel + " mt-14 w-full max-w-3xl p-5 text-left ring-1 ring-amber-300/10"}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-stone-400">
              <SparklesIcon className="h-4 w-4 text-amber-300" />
              Live encrypted state
            </div>
            <button
              className="flex items-center gap-2 text-xs text-stone-500 transition hover:text-amber-200"
              onClick={() => setRevealed(!revealed)}
            >
              <EyeIcon className="h-4 w-4" />
              {revealed ? "Hide" : "Demo reveal"}
            </button>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-4">
            {encryptedPreview.map(([label, value]) => (
              <div key={label}>
                <div className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-stone-500">{label}</div>
                <div
                  className={`mt-2 font-mono text-xl font-black text-amber-200 transition ${
                    revealed ? "" : "select-none blur-sm"
                  }`}
                >
                  {value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="relative z-10 mx-auto max-w-6xl px-6 py-16">
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-300">Core System</p>
        <h2 className="mt-3 text-3xl font-black text-stone-50 md:text-5xl">Everything in one private workflow</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {featureModules.map(feature => {
            const Icon = feature.icon;
            return (
              <button
                key={feature.title}
                className={`${glassPanel} group p-6 text-left transition hover:-translate-y-1 hover:border-amber-300/50 hover:bg-white/[0.08] ${
                  feature.featured ? "ring-1 ring-amber-300/45 shadow-[0_0_80px_rgba(245,193,90,0.16)]" : ""
                }`}
                onClick={() => setOpenFeature(feature)}
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-300/30 bg-amber-300/10">
                    <Icon className="h-5 w-5 text-amber-300" />
                  </span>
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-amber-300">
                    {feature.tag}
                  </span>
                </div>
                <h3 className="mt-6 text-xl font-black text-stone-50">{feature.title}</h3>
                <p className="mt-3 min-h-20 text-sm font-medium leading-6 text-stone-300">{feature.description}</p>
                <div className="mt-5 flex items-center gap-2 text-sm font-extrabold text-amber-300">
                  Open module
                  <ArrowRightIcon className="h-4 w-4 transition group-hover:translate-x-1" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section id="flow" className="relative z-10 mx-auto max-w-6xl px-6 py-16">
        <div className={glassPanel + " p-8"}>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-300">End-to-End Flow</p>
          <h2 className="mt-3 text-3xl font-black text-stone-50 md:text-5xl">
            From stress test to <span className="text-amber-300">solvency-gated payout</span>
          </h2>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            {flowSteps.map((step, index) => (
              <div key={step} className="flex items-center gap-3">
                <span className="rounded-full border border-amber-300/30 bg-white/[0.07] px-4 py-2 text-sm font-bold text-stone-100 shadow-[inset_0_1px_rgba(255,255,255,0.14)] backdrop-blur-2xl">
                  {step}
                </span>
                {index < flowSteps.length - 1 && <ArrowRightIcon className="h-4 w-4 text-stone-600" />}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-6xl px-6 py-16">
        <div className={glassPanel + " overflow-hidden p-10 text-center"}>
          <LockClosedIcon className="mx-auto h-8 w-8 text-amber-300" />
          <h2 className="mx-auto mt-5 max-w-3xl text-3xl font-black text-stone-50 md:text-5xl">
            One private treasury. Every action gated by encrypted solvency.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm font-medium leading-6 text-stone-300">
            Combine credit requests, dark-pool bidding, collateral revaluation, x402 access fees, and payout streams in
            a single confidential workflow.
          </p>
          <Link className={primaryButton + " mt-7 rounded-full px-7"} href="/treasury">
            Enter the dark pool
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/10 px-6 py-8 text-center text-xs text-stone-600">
        BlindBid RWA · Confidential by construction · FHE on Ethereum
      </footer>

      {openFeature && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <button className="absolute inset-0 cursor-default" onClick={() => setOpenFeature(null)} />
          <aside className="relative h-full w-full max-w-lg border-l border-amber-300/20 bg-[#0b0d10] p-6 shadow-2xl">
            <button
              className="absolute right-5 top-5 rounded-full border border-white/10 p-2 text-stone-400 hover:text-stone-50"
              onClick={() => setOpenFeature(null)}
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
            <div className="pr-12">
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">{openFeature.tag}</div>
              <h3 className="mt-3 text-3xl font-semibold text-stone-50">{openFeature.title}</h3>
              <p className="mt-4 leading-7 text-stone-400">{openFeature.description}</p>
            </div>
            <div className={glassSurface + " mt-8 p-5"}>
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-500">In Plain English</div>
              <p className="mt-3 text-sm leading-6 text-stone-300">{openFeature.plain}</p>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              {encryptedPreview.map(([label, value]) => (
                <div key={label} className={glassSurface + " p-4"}>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-stone-500">{label}</div>
                  <div className="mt-2 font-mono text-sm font-semibold text-amber-200 blur-sm">{value}</div>
                </div>
              ))}
            </div>
            <Link className={primaryButton + " mt-7 w-full rounded-full"} href="/treasury">
              Run this module
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </aside>
        </div>
      )}
    </main>
  );
}

export default function Home() {
  const pathname = usePathname();
  if (pathname !== "/treasury") return <LandingPage />;
  return <TreasuryConsole />;
}

function TreasuryConsole() {
  const { isConnected } = useAccount();
  const blindBid = useBlindBid();
  const [activeView, setActiveView] = useState<View>("borrower");
  const [communityMode, setCommunityMode] = useState(false);
  const [role, setRole] = useState<"borrower" | "co-submit" | "lender" | "recipient">("borrower");
  const [coSigner, setCoSigner] = useState("");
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

  const copy = communityMode
    ? {
        heroTitle: "Private credit and treasury for real people",
        heroBody:
          "Families, SMEs, and small RWA issuers can privately borrow against tokenized assets, prove financial health, and send encrypted support or payouts without exposing their financial life on-chain.",
        borrowerTab: "My Safe Treasury",
        offerTab: "Private Credit Market",
        treasuryTab: "Send Private Money",
        resultsTab: "My Private Results",
        borrowerPanel: "My Safe Treasury",
        offerPanel: "Private Credit Market",
        treasuryPanel: "Send Private Money",
        creditTerms: "Private Credit Request",
        reservePack: "Private Money Health",
        collateralLabel: "Asset or remittance note",
        maturity: "Repayment days",
        requestedAmount: "Amount I need",
        collateralValue: "Asset value",
        riskScore: "Trust score",
        cash: "Cash available",
        treasuries: "Savings buffer",
        rwaCollateral: "Property value",
        receivables: "Expected income",
        liabilities: "Money owed",
        submitPackage: "Ask Privately",
        revalueCollateral: "Update Asset Value",
        submitBid: "Offer Private Credit",
        x402BidFee: "Agent access fee",
        payX402: "Pay Access Fee",
        executePayout: "Send Now",
        createStream: "Create Support Stream",
      }
    : {
        heroTitle: "Confidential RWA treasury dark pool",
        heroBody: "Private credit, live collateral, x402 agent bidding, and solvency-gated treasury payouts.",
        borrowerTab: "Borrower",
        offerTab: "Dark Pool Bid",
        treasuryTab: "Treasury",
        resultsTab: "Results",
        borrowerPanel: "Borrower Package",
        offerPanel: "Dark Pool Bid",
        treasuryPanel: "Treasury Payout",
        creditTerms: "Credit Terms",
        reservePack: "Reserve Stress Pack",
        collateralLabel: "Collateral label",
        maturity: "Maturity days",
        requestedAmount: "Requested loan",
        collateralValue: "Collateral value",
        riskScore: "Borrower risk score",
        cash: "Cash reserves",
        treasuries: "Treasury reserves",
        rwaCollateral: "RWA reserves",
        receivables: "Receivables",
        liabilities: "Liabilities",
        submitPackage: "Submit Package",
        revalueCollateral: "Revalue Collateral",
        submitBid: "Submit Bid",
        x402BidFee: "x402 bid fee",
        payX402: "Pay x402 Fee",
        executePayout: "Execute Payout",
        createStream: "Create Stream",
      };

  const communityCards = [
    "Raise credit against my Lagos apartment",
    "Send private monthly support to family",
    "Pay freelancers without exposing amounts",
  ];

  const setMode = (enabled: boolean) => {
    setCommunityMode(enabled);
    setBorrowerForm(enabled ? communityDefaults : defaults);
    setOfferForm(enabled ? communityOfferDefaults : offerDefaults);
    setPayoutForm(enabled ? communityPayoutDefaults : payoutDefaults);
  };

  const transactionSteps = [
    ["Encrypt", blindBid.hasContract ? "Ready" : "Waiting"],
    ["Submit", blindBid.isProcessing ? "Running" : "Manual"],
    ["Match", statusLabel(publicDeal?.status)],
    ["Decrypt", blindBid.isDecrypting || blindBid.isAllowing ? "Authorizing" : "On demand"],
  ];

  const timeline = [
    ["Credit request", publicDeal ? "Created" : "Pending"],
    ["Reserve stress", blindBid.dealHandles?.[4] ? "Encrypted proof live" : "Not loaded"],
    ["Best bid", publicDeal?.status === 2 ? "Matched" : `${publicDeal?.offerCount ?? 0} bid(s)`],
    ["Collateral update", publicDeal?.collateralHash ? "Hash committed" : "No update"],
    ["Payout stream", publicPayout?.active ? "Active" : "Pending"],
  ];

  const workflowCards: Array<{
    title: string;
    body: string;
    view: View;
    role: typeof role;
    cta: string;
    community?: boolean;
  }> = [
    {
      title: "Prove my treasury is healthy",
      body: "Encrypt the credit request, reserves, liabilities, and collateral so the contract can score solvency privately.",
      view: "borrower",
      role: "borrower",
      cta: "Open safe treasury",
    },
    {
      title: "Find private lender bids",
      body: "Let lenders or agents submit encrypted rate, capacity, compliance, and x402 access fees into the dark pool.",
      view: "offer",
      role: "lender",
      cta: "Open credit market",
    },
    {
      title: "Send private money",
      body: "Create encrypted remittance, payroll, dividend, or supplier payout streams gated by latest solvency.",
      view: "treasury",
      role: "recipient",
      cta: "Open payout flow",
      community: true,
    },
    {
      title: "Reveal only my result",
      body: "Load authorized encrypted handles, then decrypt solvency, bid, and payout outputs only for permitted wallets.",
      view: "results",
      role: "co-submit",
      cta: "Open results",
    },
  ];

  const activeWorkflow = workflowCards.find(card => card.view === activeView) ?? workflowCards[0];

  const openWorkflow = (workflow: (typeof workflowCards)[number]) => {
    setActiveView(workflow.view);
    setRole(workflow.role);
    if (workflow.community && !communityMode) setMode(true);
  };

  const setWorkflowDealId = (value: string) => {
    blindBid.setActiveDealId(value);
    setOfferForm(current => ({ ...current, dealId: value }));
    setPayoutForm(current => ({ ...current, dealId: value }));
  };

  const setWorkflowPayoutStreamId = (value: string) => {
    blindBid.setActivePayoutStreamId(value);
  };

  if (!isConnected) {
    return (
      <main className="min-h-screen bg-[#090b0f] text-stone-100">
        <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(245,193,90,0.14),transparent_30%),linear-gradient(180deg,#0b0a06_0%,#090b0f_62%,#060708_100%)]" />
        <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
          <Link className="flex items-center gap-3" href="/">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/40 bg-amber-300/10">
              <LockClosedIcon className="h-4 w-4 text-amber-300" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-amber-200">BlindBid RWA</span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.24em] text-stone-500">
                Treasury Console
              </span>
            </span>
          </Link>
          <Link className={secondaryButton + " rounded-full"} href="/">
            <ArrowLeftIcon className="h-4 w-4" />
            Back to landing
          </Link>
        </header>
        <section className="relative z-10 mx-auto flex min-h-[calc(100vh-96px)] max-w-5xl flex-col justify-center px-6">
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
    <main className="min-h-screen overflow-hidden bg-[#090b0f] text-stone-100">
      <div className="pointer-events-none fixed inset-0 opacity-70">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(245,193,90,0.13),transparent_32%),linear-gradient(180deg,#0b0a06_0%,#090b0f_58%,#060708_100%)]" />
        <div className="absolute inset-x-0 top-[30rem] h-80 bg-[repeating-radial-gradient(ellipse_at_center,rgba(245,193,90,0.28)_0_1px,transparent_1px_18px)] opacity-35 [transform:perspective(900px)_rotateX(68deg)]" />
      </div>
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <Link className="flex items-center gap-3" href="/">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/40 bg-amber-300/10">
            <LockClosedIcon className="h-4 w-4 text-amber-300" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-amber-200">BlindBid RWA</span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.24em] text-stone-500">
              Treasury Console
            </span>
          </span>
        </Link>
        <Link className={secondaryButton + " rounded-full"} href="/">
          <ArrowLeftIcon className="h-4 w-4" />
          Back to landing
        </Link>
      </header>

      <section className="relative z-10 mx-auto max-w-7xl px-6 pb-6">
        <div className={glassPanel + " grid gap-6 p-6 lg:grid-cols-[1fr_360px] lg:items-end"}>
          <div className="relative">
            <p className="text-sm font-semibold uppercase text-amber-300">BlindBid RWA</p>
            <h1 className="mt-3 text-4xl font-semibold text-stone-50">{copy.heroTitle}</h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-stone-400">{copy.heroBody}</p>
          </div>
          <div className="relative space-y-3">
            <div className={glassPanel + " p-4 text-sm"}>
              <div className="text-stone-500">Sepolia contract</div>
              <div className="mt-1 break-all font-mono text-xs text-stone-200">
                {blindBid.address || "Deploy BlindBid to Sepolia"}
              </div>
            </div>
            <button
              className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition ${
                communityMode
                  ? "border-amber-300/60 bg-amber-300 text-stone-950"
                  : "border-white/10 bg-white/[0.045] text-stone-200 hover:border-amber-300/40"
              }`}
              onClick={() => setMode(!communityMode)}
            >
              <span>
                <span className="block text-sm font-semibold">Community Mode</span>
                <span className={`block text-xs ${communityMode ? "text-stone-800" : "text-stone-500"}`}>
                  {communityMode ? "Family and SME defaults active" : "Switch to people-first flow"}
                </span>
              </span>
              <span
                className={`h-6 w-11 rounded-full p-1 transition ${communityMode ? "bg-stone-950/80" : "bg-stone-800"}`}
              >
                <span
                  className={`block h-4 w-4 rounded-full bg-stone-50 transition ${
                    communityMode ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
        {communityMode && (
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {communityCards.map(card => (
              <div key={card} className={glassSurface + " px-4 py-3 text-sm font-semibold text-stone-100"}>
                {card}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="relative z-10 mx-auto max-w-7xl space-y-6 px-6 py-6">
        <div className="grid gap-3 md:grid-cols-4">
          <ViewButton
            active={activeView === "borrower"}
            icon={<LockClosedIcon className="h-5 w-5" />}
            label={copy.borrowerTab}
            onClick={() => setActiveView("borrower")}
          />
          <ViewButton
            active={activeView === "offer"}
            icon={<BanknotesIcon className="h-5 w-5" />}
            label={copy.offerTab}
            onClick={() => setActiveView("offer")}
          />
          <ViewButton
            active={activeView === "treasury"}
            icon={<PlayIcon className="h-5 w-5" />}
            label={copy.treasuryTab}
            onClick={() => setActiveView("treasury")}
          />
          <ViewButton
            active={activeView === "results"}
            icon={<KeyIcon className="h-5 w-5" />}
            label={copy.resultsTab}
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
          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Start Here</p>
              <h2 className="mt-2 text-2xl font-semibold text-stone-50">Choose the workflow you want to demo</h2>
            </div>
            <p className="max-w-xl text-sm leading-6 text-stone-400">
              Each path maps directly to a real BlindBid feature: private solvency, sealed bids, collateral updates,
              x402-gated payouts, and authorized decrypt.
            </p>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {workflowCards.map(workflow => {
              const isActive = workflow.view === activeView;
              return (
                <button
                  key={workflow.title}
                  className={`rounded-lg border p-4 text-left transition hover:-translate-y-0.5 ${
                    isActive
                      ? "border-amber-300/70 bg-amber-300 text-stone-950 shadow-[0_0_36px_rgba(245,193,90,0.14)]"
                      : "border-white/10 bg-white/[0.045] text-stone-100 hover:border-amber-300/40"
                  }`}
                  onClick={() => openWorkflow(workflow)}
                >
                  <div className={`text-xs font-semibold uppercase ${isActive ? "text-stone-700" : "text-amber-300"}`}>
                    {workflow.cta}
                  </div>
                  <h3 className="mt-3 text-base font-semibold">{workflow.title}</h3>
                  <p className={`mt-3 min-h-20 text-sm leading-6 ${isActive ? "text-stone-800" : "text-stone-400"}`}>
                    {workflow.body}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <section className={glassPanel + " p-5"}>
          <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr] lg:items-end">
            <div>
              <div className="flex items-center gap-2">
                <UserGroupIcon className="h-5 w-5 text-amber-300" />
                <h2 className="font-semibold text-stone-50">Actors for this action</h2>
              </div>
              <p className="mt-2 text-sm leading-6 text-stone-400">
                Pick who is acting in the demo. Co-submit is a UI queue for a future multi-party approval flow; the live
                contract actions remain permissioned by the connected wallet.
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-4">
                {[
                  ["borrower", "Borrower"],
                  ["co-submit", "Co-submit"],
                  ["lender", "Lender"],
                  ["recipient", "Recipient"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={`rounded-lg border px-3 py-3 text-sm font-semibold transition ${
                      role === value
                        ? "border-amber-300/70 bg-amber-300 text-stone-950"
                        : "border-white/10 bg-white/[0.045] text-stone-300 hover:border-amber-300/40"
                    }`}
                    onClick={() => setRole(value as typeof role)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <Field label="Co-submitter wallet" value={coSigner} onChange={setCoSigner} />
              <button className={secondaryButton} disabled={!coSigner}>
                <DocumentCheckIcon className="h-5 w-5" />
                Queue Co-Sign
              </button>
            </div>
          </div>
        </section>

        <section className={glassPanel + " p-5"}>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-300/30 bg-amber-300/10">
              <SparklesIcon className="h-5 w-5 text-amber-300" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Current Module</p>
              <h2 className="mt-1 text-xl font-semibold text-stone-50">{activeWorkflow.title}</h2>
              <p className="mt-2 text-sm leading-6 text-stone-400">{activeWorkflow.body}</p>
            </div>
          </div>
        </section>

        <section className={glassPanel + " p-5"}>
          <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
            <Field label="Active deal" value={blindBid.activeDealId} onChange={setWorkflowDealId} />
            <Field label="Offer id" value={blindBid.activeOfferId} onChange={blindBid.setActiveOfferId} />
            <Field label="Payout stream" value={blindBid.activePayoutStreamId} onChange={setWorkflowPayoutStreamId} />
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

        <section className={glassPanel + " p-5"}>
          <div className="flex items-center gap-2">
            <ClockIcon className="h-5 w-5 text-amber-300" />
            <h2 className="font-semibold text-stone-50">Transaction Stepper</h2>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-4">
            {transactionSteps.map(([label, status], index) => (
              <div key={label} className={glassSurface + " p-4"}>
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-300 text-xs font-bold text-stone-950">
                    {index + 1}
                  </span>
                  <span className="font-semibold text-stone-100">{label}</span>
                </div>
                <div className="mt-3 font-mono text-xs text-amber-200">{status}</div>
              </div>
            ))}
          </div>
        </section>

        {activeView === "borrower" && (
          <Panel
            title={copy.borrowerPanel}
            actions={
              <>
                <button
                  className={secondaryButton}
                  disabled={!blindBid.hasContract || blindBid.isProcessing}
                  onClick={() => blindBid.revalueCollateral(borrowerForm)}
                >
                  <ArrowPathIcon className="h-5 w-5" />
                  {copy.revalueCollateral}
                </button>
                <button
                  className={primaryButton}
                  disabled={!blindBid.hasContract || blindBid.isProcessing}
                  onClick={() => blindBid.submitBorrowerPackage(borrowerForm)}
                >
                  <LockClosedIcon className="h-5 w-5" />
                  {copy.submitPackage}
                </button>
              </>
            }
          >
            <div className={glassSurface + " mb-6 p-4 text-sm leading-6 text-stone-300"}>
              <span className="font-semibold text-amber-200">What happens:</span> your browser encrypts the request,
              collateral, reserves, income, and liabilities. The contract stores encrypted handles and computes private
              solvency for matching and payout checks.
            </div>
            <div className="grid gap-8 xl:grid-cols-2">
              <div>
                <h3 className="mb-5 text-sm font-semibold uppercase text-stone-500">{copy.creditTerms}</h3>
                <div className="grid gap-5 md:grid-cols-2">
                  <Field
                    label={copy.collateralLabel}
                    value={borrowerForm.collateralLabel}
                    onChange={value => setBorrowerForm({ ...borrowerForm, collateralLabel: value })}
                  />
                  <Field
                    label={copy.maturity}
                    value={borrowerForm.maturity}
                    onChange={value => setBorrowerForm({ ...borrowerForm, maturity: value })}
                  />
                  <Field
                    label={copy.requestedAmount}
                    value={borrowerForm.requestedAmount}
                    onChange={value => setBorrowerForm({ ...borrowerForm, requestedAmount: value })}
                  />
                  <Field
                    label={copy.collateralValue}
                    value={borrowerForm.collateralValue}
                    onChange={value => setBorrowerForm({ ...borrowerForm, collateralValue: value })}
                  />
                </div>
              </div>
              <div>
                <h3 className="mb-5 text-sm font-semibold uppercase text-stone-500">{copy.reservePack}</h3>
                <div className="grid gap-5 md:grid-cols-2">
                  <Field
                    label={copy.riskScore}
                    value={borrowerForm.riskScore}
                    onChange={value => setBorrowerForm({ ...borrowerForm, riskScore: value })}
                  />
                  <Field
                    label={copy.cash}
                    value={borrowerForm.cash}
                    onChange={value => setBorrowerForm({ ...borrowerForm, cash: value })}
                  />
                  <Field
                    label={copy.treasuries}
                    value={borrowerForm.treasuries}
                    onChange={value => setBorrowerForm({ ...borrowerForm, treasuries: value })}
                  />
                  <Field
                    label={copy.rwaCollateral}
                    value={borrowerForm.rwaCollateral}
                    onChange={value => setBorrowerForm({ ...borrowerForm, rwaCollateral: value })}
                  />
                  <Field
                    label={copy.receivables}
                    value={borrowerForm.receivables}
                    onChange={value => setBorrowerForm({ ...borrowerForm, receivables: value })}
                  />
                  <Field
                    label={copy.liabilities}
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
            title={copy.offerPanel}
            actions={
              <button
                className={primaryButton}
                disabled={!blindBid.hasContract || blindBid.isProcessing}
                onClick={() => blindBid.submitOffer({ ...offerForm, dealId: blindBid.activeDealId })}
              >
                <BanknotesIcon className="h-5 w-5" />
                {copy.submitBid}
              </button>
            }
          >
            <div className={glassSurface + " mb-6 p-4 text-sm leading-6 text-stone-300"}>
              <span className="font-semibold text-amber-200">What happens:</span> the lender or AI agent submits an
              encrypted offer. Rate, capacity, compliance score, and x402 bid fee stay hidden while the contract checks
              whether the bid can win.
            </div>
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
                label={copy.x402BidFee}
                value={offerForm.x402BidFeePaid}
                onChange={value => setOfferForm({ ...offerForm, x402BidFeePaid: value })}
              />
            </div>
          </Panel>
        )}

        {activeView === "treasury" && (
          <Panel
            title={copy.treasuryPanel}
            actions={
              <>
                <button
                  className={secondaryButton}
                  disabled={!blindBid.hasContract || blindBid.isProcessing}
                  onClick={() => blindBid.submitX402Payment(payoutForm)}
                >
                  <KeyIcon className="h-5 w-5" />
                  {copy.payX402}
                </button>
                <button
                  className={secondaryButton}
                  disabled={!blindBid.hasContract || blindBid.isProcessing}
                  onClick={blindBid.executePayout}
                >
                  <PlayIcon className="h-5 w-5" />
                  {copy.executePayout}
                </button>
                <button
                  className={primaryButton}
                  disabled={!blindBid.hasContract || blindBid.isProcessing}
                  onClick={() => blindBid.createPayoutStream({ ...payoutForm, dealId: blindBid.activeDealId })}
                >
                  <LockClosedIcon className="h-5 w-5" />
                  {copy.createStream}
                </button>
              </>
            }
          >
            <div className={glassSurface + " mb-6 p-4 text-sm leading-6 text-stone-300"}>
              <span className="font-semibold text-amber-200">What happens:</span> the borrower creates a private payout
              stream for remittance, payroll, dividends, or suppliers. Each execution is gated by latest encrypted
              solvency and optional x402 access payment.
            </div>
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
            <div className={glassSurface + " mb-6 p-4 text-sm leading-6 text-stone-300"}>
              <span className="font-semibold text-amber-200">What happens:</span> load encrypted handles from the
              contract, then decrypt only values your wallet is allowed to see. This is the selective disclosure moment
              for the video.
            </div>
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

        <section className="grid gap-4 lg:grid-cols-3">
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
          <div className={glassPanel + " p-5 text-stone-100"}>
            <div className="flex items-center gap-2">
              <ClockIcon className="h-5 w-5 text-amber-300" />
              <h2 className="font-semibold text-stone-50">Deal Timeline</h2>
            </div>
            <div className="mt-4 space-y-3">
              {timeline.map(([label, status]) => (
                <div key={label} className="flex items-start gap-3">
                  <span className="mt-1 h-2 w-2 rounded-full bg-amber-300" />
                  <span>
                    <span className="block text-sm font-semibold text-stone-200">{label}</span>
                    <span className="block font-mono text-xs text-stone-500">{status}</span>
                  </span>
                </div>
              ))}
            </div>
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
