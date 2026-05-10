"use client";

import { useCallback, useMemo, useState } from "react";
import { useAllow, useEncrypt, useIsAllowed, useUserDecrypt } from "@zama-fhe/react-sdk";
import { bytesToHex, keccak256, toBytes } from "viem";
import { useAccount, useChainId, usePublicClient, useReadContract, useWriteContract } from "wagmi";
import { BlindBid } from "~~/contracts/BlindBid";
import { deploymentFor } from "~~/utils/contract";

type PrivateDealHandles = readonly [`0x${string}`, `0x${string}`, `0x${string}`, `0x${string}`, `0x${string}`];
type OfferHandles = readonly [`0x${string}`, `0x${string}`, `0x${string}`, `0x${string}`, `0x${string}`, `0x${string}`];
type PayoutHandles = readonly [
  `0x${string}`,
  `0x${string}`,
  `0x${string}`,
  `0x${string}`,
  `0x${string}`,
  `0x${string}`,
  `0x${string}`,
];

export type BorrowerForm = {
  collateralLabel: string;
  maturity: string;
  requestedAmount: string;
  collateralValue: string;
  riskScore: string;
  cash: string;
  treasuries: string;
  rwaCollateral: string;
  receivables: string;
  liabilities: string;
};

export type OfferForm = {
  dealId: string;
  baseRateBps: string;
  maxLoanAmount: string;
  complianceScore: string;
  x402BidFeePaid: string;
};

export type PayoutForm = {
  dealId: string;
  recipient: string;
  cadenceDays: string;
  totalPeriods: string;
  perPeriodAmount: string;
  totalBudget: string;
  x402FeeDue: string;
  x402FeePaid: string;
};

const asBig = (value: string, fallback = 0n) => {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return BigInt(trimmed);
};

const asNumber = (value: string, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const useBlindBid = () => {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const deployment = useMemo(() => deploymentFor(BlindBid, chainId), [chainId]);
  const encrypt = useEncrypt();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const [message, setMessage] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeDealId, setActiveDealId] = useState("1");
  const [activeOfferId, setActiveOfferId] = useState("0");
  const [activePayoutStreamId, setActivePayoutStreamId] = useState("1");
  const [dealHandles, setDealHandles] = useState<PrivateDealHandles | undefined>();
  const [offerHandles, setOfferHandles] = useState<OfferHandles | undefined>();
  const [payoutHandles, setPayoutHandles] = useState<PayoutHandles | undefined>();
  const [decryptEnabled, setDecryptEnabled] = useState(false);

  const deployedAddress = deployment?.address as string | undefined;
  const hasContract = Boolean(deployedAddress && deployedAddress !== "0x0000000000000000000000000000000000000000");
  const contractAddress = deployment?.address as `0x${string}` | undefined;
  const allowanceAddress = (contractAddress ?? "0x0000000000000000000000000000000000000000") as `0x${string}`;
  const abi = deployment?.abi;
  const dealId = asBig(activeDealId, 1n);
  const offerId = asNumber(activeOfferId, 0);
  const payoutStreamId = asBig(activePayoutStreamId, 1n);

  const nextDealRead = useReadContract({
    address: hasContract ? contractAddress : undefined,
    abi,
    functionName: "nextDealId",
    query: { enabled: Boolean(hasContract && isConnected), refetchOnWindowFocus: false },
  });

  const nextPayoutStreamRead = useReadContract({
    address: hasContract ? contractAddress : undefined,
    abi,
    functionName: "nextPayoutStreamId",
    query: { enabled: Boolean(hasContract && isConnected), refetchOnWindowFocus: false },
  });

  const publicDealRead = useReadContract({
    address: hasContract ? contractAddress : undefined,
    abi,
    functionName: "getPublicDeal",
    args: [dealId],
    query: { enabled: Boolean(hasContract && isConnected && dealId > 0n), refetchOnWindowFocus: false, retry: false },
  });

  const publicPayoutStreamRead = useReadContract({
    address: hasContract ? contractAddress : undefined,
    abi,
    functionName: "getPublicPayoutStream",
    args: [payoutStreamId],
    query: {
      enabled: Boolean(hasContract && isConnected && payoutStreamId > 0n),
      refetchOnWindowFocus: false,
      retry: false,
    },
  });

  const privateDealRead = useReadContract({
    address: hasContract ? contractAddress : undefined,
    abi,
    functionName: "getPrivateDeal",
    args: [dealId],
    query: { enabled: false, retry: false },
  });

  const offerResultRead = useReadContract({
    address: hasContract ? contractAddress : undefined,
    abi,
    functionName: "getMyOfferResult",
    args: [dealId, offerId],
    query: { enabled: false, retry: false },
  });

  const payoutStreamRead = useReadContract({
    address: hasContract ? contractAddress : undefined,
    abi,
    functionName: "getPrivatePayoutStream",
    args: [payoutStreamId],
    query: { enabled: false, retry: false },
  });

  const decryptTargets = useMemo(() => {
    const targets: Array<{ handle: `0x${string}`; contractAddress: `0x${string}` }> = [];
    if (contractAddress && dealHandles) {
      for (const handle of dealHandles) targets.push({ handle, contractAddress });
    }
    if (contractAddress && offerHandles) {
      for (const handle of offerHandles) targets.push({ handle, contractAddress });
    }
    if (contractAddress && payoutHandles) {
      for (const handle of payoutHandles) targets.push({ handle, contractAddress });
    }
    return targets;
  }, [contractAddress, dealHandles, offerHandles, payoutHandles]);

  const { mutate: allow, isPending: isAllowing } = useAllow();
  const { data: isAllowed } = useIsAllowed({ contractAddresses: [allowanceAddress] });
  const decrypt = useUserDecrypt({ handles: decryptTargets }, { enabled: decryptEnabled && Boolean(isAllowed) });

  const decrypted = decrypt.data ?? {};

  const refresh = useCallback(() => {
    nextDealRead.refetch();
    nextPayoutStreamRead.refetch();
    publicDealRead.refetch();
    publicPayoutStreamRead.refetch();
  }, [nextDealRead, nextPayoutStreamRead, publicDealRead, publicPayoutStreamRead]);

  const waitForSuccess = useCallback(
    async (hash: `0x${string}`, label: string) => {
      if (!publicClient) return;
      setMessage(`${label} submitted. Waiting for Sepolia confirmation...`);
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") {
        throw new Error(`${label} reverted onchain. Check the deal id and required previous step.`);
      }
    },
    [publicClient],
  );

  const submitBorrowerPackage = useCallback(
    async (form: BorrowerForm) => {
      if (!hasContract || !contractAddress || !address || !abi || isProcessing) return;
      setIsProcessing(true);
      try {
        setMessage("Encrypting borrower request...");
        const request = await encrypt.mutateAsync({
          values: [
            { value: asBig(form.requestedAmount), type: "euint64" },
            { value: asBig(form.collateralValue), type: "euint64" },
            { value: asBig(form.riskScore), type: "euint16" },
          ],
          contractAddress,
          userAddress: address,
        });
        const collateralHash = keccak256(toBytes(form.collateralLabel || "Lagos tokenized real-estate pool"));
        const maturity = BigInt(asNumber(form.maturity, 180));

        setMessage("Submitting encrypted credit request...");
        const requestHash = await writeContractAsync({
          address: contractAddress,
          abi,
          functionName: "requestCredit",
          args: [
            collateralHash,
            maturity,
            bytesToHex(request.handles[0]!),
            bytesToHex(request.handles[1]!),
            bytesToHex(request.handles[2]!),
            bytesToHex(request.inputProof),
          ],
          gas: 15_000_000n,
        });
        await waitForSuccess(requestHash, "Credit request");

        const next = nextDealRead.data ? BigInt(nextDealRead.data as bigint) : dealId;
        setActiveDealId(next.toString());

        setMessage("Encrypting reserve stress data...");
        const reserve = await encrypt.mutateAsync({
          values: [
            { value: asBig(form.cash), type: "euint64" },
            { value: asBig(form.treasuries), type: "euint64" },
            { value: asBig(form.rwaCollateral), type: "euint64" },
            { value: asBig(form.receivables), type: "euint64" },
            { value: asBig(form.liabilities), type: "euint64" },
          ],
          contractAddress,
          userAddress: address,
        });

        setMessage("Running encrypted solvency stress test...");
        const stressHash = await writeContractAsync({
          address: contractAddress,
          abi,
          functionName: "submitReserveStress",
          args: [
            next,
            bytesToHex(reserve.handles[0]!),
            bytesToHex(reserve.handles[1]!),
            bytesToHex(reserve.handles[2]!),
            bytesToHex(reserve.handles[3]!),
            bytesToHex(reserve.handles[4]!),
            bytesToHex(reserve.inputProof),
          ],
          gas: 15_000_000n,
        });
        await waitForSuccess(stressHash, "Reserve stress test");
        setMessage(`Deal ${next.toString()} created and stress-tested.`);
        refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : String(error));
      } finally {
        setIsProcessing(false);
      }
    },
    [
      abi,
      address,
      contractAddress,
      dealId,
      encrypt,
      hasContract,
      isProcessing,
      nextDealRead.data,
      refresh,
      waitForSuccess,
      writeContractAsync,
    ],
  );

  const submitOffer = useCallback(
    async (form: OfferForm) => {
      if (!hasContract || !contractAddress || !address || !abi || isProcessing) return;
      setIsProcessing(true);
      try {
        setMessage("Encrypting lender offer...");
        const targetDealId = asBig(form.dealId, 1n);
        const currentDeal = publicDealRead.data as readonly [string, string, bigint, number, number] | undefined;
        if (activeDealId === form.dealId && currentDeal && Number(currentDeal[3]) !== 1) {
          throw new Error("That deal is not open for offers. Create/stress-test a borrower package first.");
        }
        const encrypted = await encrypt.mutateAsync({
          values: [
            { value: asBig(form.baseRateBps), type: "euint16" },
            { value: asBig(form.maxLoanAmount), type: "euint64" },
            { value: asBig(form.complianceScore), type: "euint16" },
            { value: asBig(form.x402BidFeePaid), type: "euint64" },
          ],
          contractAddress,
          userAddress: address,
        });
        const offerHash = await writeContractAsync({
          address: contractAddress,
          abi,
          functionName: "submitOffer",
          args: [
            targetDealId,
            bytesToHex(encrypted.handles[0]!),
            bytesToHex(encrypted.handles[1]!),
            bytesToHex(encrypted.handles[2]!),
            bytesToHex(encrypted.handles[3]!),
            bytesToHex(encrypted.inputProof),
          ],
          gas: 15_000_000n,
        });
        await waitForSuccess(offerHash, "Encrypted offer");
        setActiveDealId(form.dealId || "1");
        setMessage("Encrypted offer confirmed.");
        refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : String(error));
      } finally {
        setIsProcessing(false);
      }
    },
    [
      abi,
      activeDealId,
      address,
      contractAddress,
      encrypt,
      hasContract,
      isProcessing,
      publicDealRead.data,
      refresh,
      waitForSuccess,
      writeContractAsync,
    ],
  );

  const revalueCollateral = useCallback(
    async (form: BorrowerForm) => {
      if (!hasContract || !contractAddress || !address || !abi || isProcessing) return;
      setIsProcessing(true);
      try {
        setMessage("Encrypting updated collateral and reserves...");
        const encrypted = await encrypt.mutateAsync({
          values: [
            { value: asBig(form.collateralValue), type: "euint64" },
            { value: asBig(form.cash), type: "euint64" },
            { value: asBig(form.treasuries), type: "euint64" },
            { value: asBig(form.rwaCollateral), type: "euint64" },
            { value: asBig(form.receivables), type: "euint64" },
            { value: asBig(form.liabilities), type: "euint64" },
          ],
          contractAddress,
          userAddress: address,
        });
        const collateralHash = keccak256(toBytes(form.collateralLabel || "updated-tokenized-rwa-collateral"));
        const revalueHash = await writeContractAsync({
          address: contractAddress,
          abi,
          functionName: "revalueCollateral",
          args: [
            dealId,
            collateralHash,
            bytesToHex(encrypted.handles[0]!),
            bytesToHex(encrypted.handles[1]!),
            bytesToHex(encrypted.handles[2]!),
            bytesToHex(encrypted.handles[3]!),
            bytesToHex(encrypted.handles[4]!),
            bytesToHex(encrypted.handles[5]!),
            bytesToHex(encrypted.inputProof),
          ],
          gas: 15_000_000n,
        });
        await waitForSuccess(revalueHash, "Collateral revaluation");
        setMessage("Encrypted collateral revaluation confirmed. New solvency is active for treasury actions.");
        refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : String(error));
      } finally {
        setIsProcessing(false);
      }
    },
    [
      abi,
      address,
      contractAddress,
      dealId,
      encrypt,
      hasContract,
      isProcessing,
      refresh,
      waitForSuccess,
      writeContractAsync,
    ],
  );

  const matchBestOffer = useCallback(async () => {
    if (!hasContract || !contractAddress || !abi || isProcessing) return;
    setIsProcessing(true);
    try {
      setMessage("Computing solvency-weighted private match...");
      const matchHash = await writeContractAsync({
        address: contractAddress,
        abi,
        functionName: "matchBestOffer",
        args: [dealId],
        gas: 15_000_000n,
      });
      await waitForSuccess(matchHash, "Private match");
      setMessage("Match confirmed. Authorized parties can decrypt their result.");
      refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setIsProcessing(false);
    }
  }, [abi, contractAddress, dealId, hasContract, isProcessing, refresh, waitForSuccess, writeContractAsync]);

  const createPayoutStream = useCallback(
    async (form: PayoutForm) => {
      if (!hasContract || !contractAddress || !address || !abi || isProcessing) return;
      setIsProcessing(true);
      try {
        setMessage("Encrypting private payout stream...");
        const encrypted = await encrypt.mutateAsync({
          values: [
            { value: asBig(form.perPeriodAmount), type: "euint64" },
            { value: asBig(form.totalBudget), type: "euint64" },
            { value: asBig(form.x402FeeDue), type: "euint64" },
          ],
          contractAddress,
          userAddress: address,
        });
        const targetDealId = asBig(form.dealId, dealId);
        const recipient = (form.recipient.trim() || address) as `0x${string}`;
        const streamHash = await writeContractAsync({
          address: contractAddress,
          abi,
          functionName: "createPayoutStream",
          args: [
            targetDealId,
            recipient,
            BigInt(asNumber(form.cadenceDays, 0)),
            asNumber(form.totalPeriods, 1),
            bytesToHex(encrypted.handles[0]!),
            bytesToHex(encrypted.handles[1]!),
            bytesToHex(encrypted.handles[2]!),
            bytesToHex(encrypted.inputProof),
          ],
          gas: 15_000_000n,
        });
        await waitForSuccess(streamHash, "Payout stream");
        const nextStream = nextPayoutStreamRead.data ? BigInt(nextPayoutStreamRead.data as bigint) : payoutStreamId;
        setActivePayoutStreamId(nextStream.toString());
        setMessage(`Private payout stream ${nextStream.toString()} confirmed.`);
        refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : String(error));
      } finally {
        setIsProcessing(false);
      }
    },
    [
      abi,
      address,
      contractAddress,
      dealId,
      encrypt,
      hasContract,
      isProcessing,
      nextPayoutStreamRead.data,
      payoutStreamId,
      refresh,
      waitForSuccess,
      writeContractAsync,
    ],
  );

  const submitX402Payment = useCallback(
    async (form: PayoutForm) => {
      if (!hasContract || !contractAddress || !address || !abi || isProcessing) return;
      setIsProcessing(true);
      try {
        setMessage("Encrypting x402 agent payment...");
        const encrypted = await encrypt.mutateAsync({
          values: [{ value: asBig(form.x402FeePaid), type: "euint64" }],
          contractAddress,
          userAddress: address,
        });
        const paymentHash = await writeContractAsync({
          address: contractAddress,
          abi,
          functionName: "submitX402Payment",
          args: [payoutStreamId, bytesToHex(encrypted.handles[0]!), bytesToHex(encrypted.inputProof)],
          gas: 15_000_000n,
        });
        await waitForSuccess(paymentHash, "x402 payment");
        setMessage("Encrypted x402 payment confirmed. Payout access can now be verified privately.");
        refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : String(error));
      } finally {
        setIsProcessing(false);
      }
    },
    [
      abi,
      address,
      contractAddress,
      encrypt,
      hasContract,
      isProcessing,
      payoutStreamId,
      refresh,
      waitForSuccess,
      writeContractAsync,
    ],
  );

  const executePayout = useCallback(async () => {
    if (!hasContract || !contractAddress || !abi || isProcessing) return;
    setIsProcessing(true);
    try {
      setMessage("Executing solvency-gated private payout...");
      const payoutHash = await writeContractAsync({
        address: contractAddress,
        abi,
        functionName: "executePayout",
        args: [payoutStreamId],
        gas: 15_000_000n,
      });
      await waitForSuccess(payoutHash, "Private payout execution");
      setMessage("Payout execution confirmed. Borrower or recipient can decrypt the result.");
      refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setIsProcessing(false);
    }
  }, [abi, contractAddress, hasContract, isProcessing, payoutStreamId, refresh, waitForSuccess, writeContractAsync]);

  const readPrivateDeal = useCallback(async () => {
    if (!hasContract || !contractAddress || !abi) return;
    try {
      const currentDeal = publicDealRead.data as readonly [string, string, bigint, number, number] | undefined;
      if (currentDeal && address && currentDeal[0].toLowerCase() !== address.toLowerCase()) {
        setMessage(
          "Borrower result is only available to the borrower wallet. Use Load offer result for this lender wallet.",
        );
        return;
      }
      setMessage("Reading encrypted deal result...");
      const result = await privateDealRead.refetch();
      if (result.error) throw result.error;
      if (!result.data) throw new Error("No private deal handles returned.");
      setDealHandles(result.data as PrivateDealHandles);
      setMessage("Private deal handles loaded.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }, [abi, address, contractAddress, hasContract, privateDealRead, publicDealRead.data]);

  const readOfferResult = useCallback(async () => {
    if (!hasContract || !contractAddress || !abi) return;
    try {
      const currentDeal = publicDealRead.data as readonly [string, string, bigint, number, number] | undefined;
      if (currentDeal && offerId >= Number(currentDeal[4])) {
        setMessage("That offer id has not been submitted for this deal yet.");
        return;
      }
      setMessage("Reading encrypted offer result...");
      const result = await offerResultRead.refetch();
      if (result.error) throw result.error;
      if (!result.data) throw new Error("No offer result handles returned.");
      setOfferHandles(result.data as OfferHandles);
      setMessage("Offer result handles loaded.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }, [abi, contractAddress, hasContract, offerId, offerResultRead, publicDealRead.data]);

  const readPayoutStream = useCallback(async () => {
    if (!hasContract || !contractAddress || !abi) return;
    try {
      const currentStream = publicPayoutStreamRead.data as
        | readonly [bigint, string, string, bigint, bigint, number, boolean]
        | undefined;
      if (
        currentStream &&
        address &&
        currentStream[1].toLowerCase() !== address.toLowerCase() &&
        currentStream[2].toLowerCase() !== address.toLowerCase()
      ) {
        setMessage("Payout result is only available to the borrower or recipient wallet for this stream.");
        return;
      }
      setMessage("Reading encrypted payout stream...");
      const result = await payoutStreamRead.refetch();
      if (result.error) throw result.error;
      if (!result.data) throw new Error("No payout handles returned.");
      setPayoutHandles(result.data as PayoutHandles);
      setMessage("Payout handles loaded.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }, [abi, address, contractAddress, hasContract, payoutStreamRead, publicPayoutStreamRead.data]);

  const decryptLoadedHandles = useCallback(() => {
    if (!contractAddress || decryptTargets.length === 0) {
      setMessage("Load encrypted result handles first.");
      return;
    }
    setDecryptEnabled(true);
    if (!isAllowed) {
      setMessage("Authorizing decryption...");
      allow([contractAddress]);
      return;
    }
    setMessage("Decrypting authorized result handles...");
  }, [allow, contractAddress, decryptTargets.length, isAllowed]);

  return {
    address: contractAddress,
    walletAddress: address,
    hasContract,
    message,
    isProcessing,
    activeDealId,
    setActiveDealId,
    activeOfferId,
    setActiveOfferId,
    activePayoutStreamId,
    setActivePayoutStreamId,
    nextDealId: nextDealRead.data?.toString(),
    nextPayoutStreamId: nextPayoutStreamRead.data?.toString(),
    publicDeal: publicDealRead.data,
    publicPayoutStream: publicPayoutStreamRead.data,
    submitBorrowerPackage,
    submitOffer,
    revalueCollateral,
    matchBestOffer,
    createPayoutStream,
    submitX402Payment,
    executePayout,
    readPrivateDeal,
    readOfferResult,
    readPayoutStream,
    decryptLoadedHandles,
    isAllowing,
    isDecrypting: decrypt.isFetching,
    dealHandles,
    offerHandles,
    payoutHandles,
    decrypted,
  };
};
