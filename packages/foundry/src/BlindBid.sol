// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.27;

import {FHE, ebool, euint16, euint64, externalEuint16, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title BlindBid
/// @notice Private RWA credit matching with FHE solvency-weighted rate discounts.
contract BlindBid is ZamaEthereumConfig {
    uint8 public constant MAX_OFFERS = 3;
    uint16 public constant SCORE_STRONG = 900;
    uint16 public constant SCORE_HEALTHY = 750;
    uint16 public constant DISCOUNT_STRONG_BPS = 3_000;
    uint16 public constant DISCOUNT_HEALTHY_BPS = 1_500;
    uint16 public constant DISCOUNT_PASS_BPS = 500;
    uint64 public constant X402_BID_FEE_MIN = 100;

    enum DealStatus {
        None,
        OffersOpen,
        Matched
    }

    struct Deal {
        address borrower;
        bytes32 collateralHash;
        uint64 maturity;
        DealStatus status;
        euint64 requestedAmount;
        euint64 collateralValue;
        euint16 borrowerRiskScore;
        euint64 stressedAssets;
        euint64 stressedLiabilities;
        euint64 privateBuffer;
        euint16 solvencyScore;
        ebool stressPass;
        bool stressSubmitted;
        uint8 offerCount;
    }

    struct Offer {
        address lender;
        euint16 baseRateBps;
        euint64 maxLoanAmount;
        euint16 complianceScore;
        euint64 x402BidFeePaid;
        euint16 effectiveRateBps;
        ebool eligible;
        ebool winner;
        ebool x402BidFeeSettled;
    }

    struct PayoutStream {
        uint256 dealId;
        address borrower;
        address recipient;
        uint64 cadenceDays;
        uint64 nextExecutionAt;
        uint16 periodsRemaining;
        bool active;
        euint64 perPeriodAmount;
        euint64 totalBudget;
        euint64 agentFeeDue;
        euint64 agentFeePaid;
        euint64 lastPayoutAmount;
        ebool lastPayoutAllowed;
        ebool agentFeeSettled;
    }

    uint256 public nextDealId = 1;
    uint256 public nextPayoutStreamId = 1;
    mapping(uint256 dealId => Deal) private deals;
    mapping(uint256 dealId => mapping(uint8 offerId => Offer)) private offers;
    mapping(uint256 streamId => PayoutStream) private payoutStreams;

    event DealRequested(uint256 indexed dealId, address indexed borrower, bytes32 collateralHash, uint64 maturity);
    event OfferSubmitted(uint256 indexed dealId, uint8 indexed offerId, address indexed lender);
    event StressComputed(uint256 indexed dealId);
    event CollateralRevalued(uint256 indexed dealId, bytes32 collateralHash);
    event MatchComputed(uint256 indexed dealId);
    event PayoutStreamCreated(uint256 indexed streamId, uint256 indexed dealId, address indexed recipient);
    event X402PaymentSubmitted(uint256 indexed streamId, address indexed payer);
    event PayoutExecuted(uint256 indexed streamId, uint256 indexed dealId);

    function requestCredit(
        bytes32 collateralHash,
        uint64 maturity,
        externalEuint64 encryptedRequestedAmount,
        externalEuint64 encryptedCollateralValue,
        externalEuint16 encryptedBorrowerRiskScore,
        bytes calldata inputProof
    ) external returns (uint256 dealId) {
        dealId = nextDealId++;
        Deal storage deal = deals[dealId];
        deal.borrower = msg.sender;
        deal.collateralHash = collateralHash;
        deal.maturity = maturity;
        deal.status = DealStatus.OffersOpen;
        deal.requestedAmount = FHE.fromExternal(encryptedRequestedAmount, inputProof);
        deal.collateralValue = FHE.fromExternal(encryptedCollateralValue, inputProof);
        deal.borrowerRiskScore = FHE.fromExternal(encryptedBorrowerRiskScore, inputProof);

        FHE.allowThis(deal.requestedAmount);
        FHE.allowThis(deal.collateralValue);
        FHE.allowThis(deal.borrowerRiskScore);
        FHE.allow(deal.requestedAmount, msg.sender);
        FHE.allow(deal.collateralValue, msg.sender);
        FHE.allow(deal.borrowerRiskScore, msg.sender);

        emit DealRequested(dealId, msg.sender, collateralHash, maturity);
    }

    function submitReserveStress(
        uint256 dealId,
        externalEuint64 encryptedCash,
        externalEuint64 encryptedTreasuries,
        externalEuint64 encryptedRwaCollateral,
        externalEuint64 encryptedReceivables,
        externalEuint64 encryptedLiabilities,
        bytes calldata inputProof
    ) external {
        Deal storage deal = deals[dealId];
        require(msg.sender == deal.borrower, "only borrower");
        require(deal.status == DealStatus.OffersOpen, "bad status");

        euint64 cash = FHE.fromExternal(encryptedCash, inputProof);
        euint64 treasuries = FHE.fromExternal(encryptedTreasuries, inputProof);
        euint64 rwaCollateral = FHE.fromExternal(encryptedRwaCollateral, inputProof);
        euint64 receivables = FHE.fromExternal(encryptedReceivables, inputProof);
        euint64 liabilities = FHE.fromExternal(encryptedLiabilities, inputProof);

        _computeStress(deal, cash, treasuries, rwaCollateral, receivables, liabilities);

        emit StressComputed(dealId);
    }

    function revalueCollateral(
        uint256 dealId,
        bytes32 collateralHash,
        externalEuint64 encryptedCollateralValue,
        externalEuint64 encryptedCash,
        externalEuint64 encryptedTreasuries,
        externalEuint64 encryptedRwaCollateral,
        externalEuint64 encryptedReceivables,
        externalEuint64 encryptedLiabilities,
        bytes calldata inputProof
    ) external {
        Deal storage deal = deals[dealId];
        require(msg.sender == deal.borrower, "only borrower");
        require(deal.status != DealStatus.None, "missing deal");

        deal.collateralHash = collateralHash;
        deal.collateralValue = FHE.fromExternal(encryptedCollateralValue, inputProof);

        FHE.allowThis(deal.collateralValue);
        FHE.allow(deal.collateralValue, msg.sender);

        euint64 cash = FHE.fromExternal(encryptedCash, inputProof);
        euint64 treasuries = FHE.fromExternal(encryptedTreasuries, inputProof);
        euint64 rwaCollateral = FHE.fromExternal(encryptedRwaCollateral, inputProof);
        euint64 receivables = FHE.fromExternal(encryptedReceivables, inputProof);
        euint64 liabilities = FHE.fromExternal(encryptedLiabilities, inputProof);

        _computeStress(deal, cash, treasuries, rwaCollateral, receivables, liabilities);

        emit CollateralRevalued(dealId, collateralHash);
    }

    function submitOffer(
        uint256 dealId,
        externalEuint16 encryptedRateBps,
        externalEuint64 encryptedMaxLoanAmount,
        externalEuint16 encryptedComplianceScore,
        externalEuint64 encryptedX402BidFeePaid,
        bytes calldata inputProof
    ) external returns (uint8 offerId) {
        Deal storage deal = deals[dealId];
        require(deal.status == DealStatus.OffersOpen, "offers closed");
        require(deal.offerCount < MAX_OFFERS, "offer limit");

        offerId = deal.offerCount++;
        Offer storage offer = offers[dealId][offerId];
        offer.lender = msg.sender;
        offer.baseRateBps = FHE.fromExternal(encryptedRateBps, inputProof);
        offer.maxLoanAmount = FHE.fromExternal(encryptedMaxLoanAmount, inputProof);
        offer.complianceScore = FHE.fromExternal(encryptedComplianceScore, inputProof);
        offer.x402BidFeePaid = FHE.fromExternal(encryptedX402BidFeePaid, inputProof);
        offer.x402BidFeeSettled = FHE.asEbool(false);

        FHE.allowThis(offer.baseRateBps);
        FHE.allowThis(offer.maxLoanAmount);
        FHE.allowThis(offer.complianceScore);
        FHE.allowThis(offer.x402BidFeePaid);
        FHE.allowThis(offer.x402BidFeeSettled);
        FHE.allow(offer.baseRateBps, msg.sender);
        FHE.allow(offer.maxLoanAmount, msg.sender);
        FHE.allow(offer.complianceScore, msg.sender);
        FHE.allow(offer.x402BidFeePaid, msg.sender);
        FHE.allow(offer.x402BidFeeSettled, msg.sender);

        emit OfferSubmitted(dealId, offerId, msg.sender);
    }

    function matchBestOffer(uint256 dealId) external {
        Deal storage deal = deals[dealId];
        require(msg.sender == deal.borrower, "only borrower");
        require(deal.status == DealStatus.OffersOpen, "bad status");
        require(deal.stressSubmitted, "stress required");
        require(deal.offerCount > 0, "no offers");

        euint16 bestRate = FHE.asEuint16(type(uint16).max);

        for (uint8 i = 0; i < MAX_OFFERS; i++) {
            if (i >= deal.offerCount) {
                continue;
            }
            Offer storage offer = offers[dealId][i];
            ebool canSizeLoan = FHE.ge(offer.maxLoanAmount, deal.requestedAmount);
            ebool compliant = FHE.ge(offer.complianceScore, uint16(700));
            ebool bidFeeSettled = FHE.ge(offer.x402BidFeePaid, X402_BID_FEE_MIN);
            ebool riskEligible = FHE.and(canSizeLoan, FHE.and(compliant, deal.stressPass));
            ebool eligible = FHE.and(riskEligible, bidFeeSettled);
            euint16 effectiveRate = _applySolvencyDiscount(offer.baseRateBps, deal.solvencyScore);
            ebool beatsBest = FHE.lt(effectiveRate, bestRate);

            offer.x402BidFeeSettled = bidFeeSettled;
            offer.eligible = eligible;
            offer.effectiveRateBps = effectiveRate;
            bestRate = FHE.select(FHE.and(eligible, beatsBest), effectiveRate, bestRate);

            FHE.allowThis(offer.x402BidFeeSettled);
            FHE.allowThis(offer.eligible);
            FHE.allowThis(offer.effectiveRateBps);
            FHE.allow(offer.x402BidFeePaid, deal.borrower);
            FHE.allow(offer.x402BidFeeSettled, offer.lender);
            FHE.allow(offer.x402BidFeeSettled, deal.borrower);
            FHE.allow(offer.eligible, offer.lender);
            FHE.allow(offer.effectiveRateBps, offer.lender);
            FHE.allow(offer.effectiveRateBps, deal.borrower);
        }

        for (uint8 i = 0; i < MAX_OFFERS; i++) {
            if (i >= deal.offerCount) {
                continue;
            }
            Offer storage offer = offers[dealId][i];
            offer.winner = FHE.and(offer.eligible, FHE.eq(offer.effectiveRateBps, bestRate));

            FHE.allowThis(offer.winner);
            FHE.allow(offer.winner, offer.lender);
            FHE.allow(offer.winner, deal.borrower);
        }

        deal.status = DealStatus.Matched;
        emit MatchComputed(dealId);
    }

    function createPayoutStream(
        uint256 dealId,
        address recipient,
        uint64 cadenceDays,
        uint16 totalPeriods,
        externalEuint64 encryptedPerPeriodAmount,
        externalEuint64 encryptedTotalBudget,
        externalEuint64 encryptedAgentFeeDue,
        bytes calldata inputProof
    ) external returns (uint256 streamId) {
        Deal storage deal = deals[dealId];
        require(msg.sender == deal.borrower, "only borrower");
        require(deal.status == DealStatus.Matched, "match required");
        require(deal.stressSubmitted, "stress required");
        require(recipient != address(0), "bad recipient");
        require(totalPeriods > 0, "bad periods");

        streamId = nextPayoutStreamId++;
        PayoutStream storage stream = payoutStreams[streamId];
        stream.dealId = dealId;
        stream.borrower = msg.sender;
        stream.recipient = recipient;
        stream.cadenceDays = cadenceDays;
        stream.nextExecutionAt = uint64(block.timestamp);
        stream.periodsRemaining = totalPeriods;
        stream.active = true;
        stream.perPeriodAmount = FHE.fromExternal(encryptedPerPeriodAmount, inputProof);
        stream.totalBudget = FHE.fromExternal(encryptedTotalBudget, inputProof);
        stream.agentFeeDue = FHE.fromExternal(encryptedAgentFeeDue, inputProof);
        stream.agentFeePaid = FHE.asEuint64(0);
        stream.lastPayoutAmount = FHE.asEuint64(0);
        stream.lastPayoutAllowed = FHE.asEbool(false);
        stream.agentFeeSettled = FHE.asEbool(false);

        FHE.allowThis(stream.perPeriodAmount);
        FHE.allowThis(stream.totalBudget);
        FHE.allowThis(stream.agentFeeDue);
        FHE.allowThis(stream.agentFeePaid);
        FHE.allowThis(stream.lastPayoutAmount);
        FHE.allowThis(stream.lastPayoutAllowed);
        FHE.allowThis(stream.agentFeeSettled);
        FHE.allow(stream.perPeriodAmount, msg.sender);
        FHE.allow(stream.perPeriodAmount, recipient);
        FHE.allow(stream.totalBudget, msg.sender);
        FHE.allow(stream.totalBudget, recipient);
        FHE.allow(stream.agentFeeDue, msg.sender);
        FHE.allow(stream.agentFeeDue, recipient);
        FHE.allow(stream.agentFeePaid, msg.sender);
        FHE.allow(stream.agentFeePaid, recipient);
        FHE.allow(stream.lastPayoutAmount, msg.sender);
        FHE.allow(stream.lastPayoutAmount, recipient);
        FHE.allow(stream.lastPayoutAllowed, msg.sender);
        FHE.allow(stream.lastPayoutAllowed, recipient);
        FHE.allow(stream.agentFeeSettled, msg.sender);
        FHE.allow(stream.agentFeeSettled, recipient);

        emit PayoutStreamCreated(streamId, dealId, recipient);
    }

    function submitX402Payment(uint256 streamId, externalEuint64 encryptedFeePaid, bytes calldata inputProof) external {
        PayoutStream storage stream = payoutStreams[streamId];
        require(stream.active, "inactive stream");

        stream.agentFeePaid = FHE.fromExternal(encryptedFeePaid, inputProof);
        stream.agentFeeSettled = FHE.ge(stream.agentFeePaid, stream.agentFeeDue);

        FHE.allowThis(stream.agentFeePaid);
        FHE.allowThis(stream.agentFeeSettled);
        FHE.allow(stream.agentFeePaid, stream.borrower);
        FHE.allow(stream.agentFeePaid, stream.recipient);
        FHE.allow(stream.agentFeePaid, msg.sender);
        FHE.allow(stream.agentFeeSettled, stream.borrower);
        FHE.allow(stream.agentFeeSettled, stream.recipient);
        FHE.allow(stream.agentFeeSettled, msg.sender);

        emit X402PaymentSubmitted(streamId, msg.sender);
    }

    function executePayout(uint256 streamId) external {
        PayoutStream storage stream = payoutStreams[streamId];
        require(stream.active, "inactive stream");
        require(stream.periodsRemaining > 0, "stream complete");
        require(block.timestamp >= stream.nextExecutionAt, "not due");

        Deal storage deal = deals[stream.dealId];
        ebool bufferCoversPayout = FHE.ge(deal.privateBuffer, stream.perPeriodAmount);
        ebool budgetCoversPayout = FHE.ge(stream.totalBudget, stream.perPeriodAmount);
        ebool feeCoversAccess = FHE.ge(stream.agentFeePaid, stream.agentFeeDue);
        ebool treasuryHealthy = FHE.and(deal.stressPass, FHE.and(bufferCoversPayout, budgetCoversPayout));
        ebool allowed = FHE.and(treasuryHealthy, feeCoversAccess);

        stream.agentFeeSettled = feeCoversAccess;
        stream.lastPayoutAllowed = allowed;
        stream.lastPayoutAmount = FHE.select(allowed, stream.perPeriodAmount, FHE.asEuint64(0));
        stream.periodsRemaining -= 1;
        stream.nextExecutionAt = uint64(block.timestamp + uint256(stream.cadenceDays) * 1 days);
        if (stream.periodsRemaining == 0) {
            stream.active = false;
        }

        FHE.allowThis(stream.agentFeeSettled);
        FHE.allowThis(stream.lastPayoutAllowed);
        FHE.allowThis(stream.lastPayoutAmount);
        FHE.allow(stream.agentFeeSettled, stream.borrower);
        FHE.allow(stream.agentFeeSettled, stream.recipient);
        FHE.allow(stream.lastPayoutAllowed, stream.borrower);
        FHE.allow(stream.lastPayoutAllowed, stream.recipient);
        FHE.allow(stream.lastPayoutAmount, stream.borrower);
        FHE.allow(stream.lastPayoutAmount, stream.recipient);

        emit PayoutExecuted(streamId, stream.dealId);
    }

    function getPublicDeal(uint256 dealId)
        external
        view
        returns (address borrower, bytes32 collateralHash, uint64 maturity, DealStatus status, uint8 offerCount)
    {
        Deal storage deal = deals[dealId];
        return (deal.borrower, deal.collateralHash, deal.maturity, deal.status, deal.offerCount);
    }

    function getPrivateDeal(uint256 dealId)
        external
        view
        returns (
            euint64 requestedAmount,
            euint64 collateralValue,
            euint16 riskScore,
            euint16 solvencyScore,
            ebool stressPass
        )
    {
        Deal storage deal = deals[dealId];
        require(msg.sender == deal.borrower, "only borrower");
        return (deal.requestedAmount, deal.collateralValue, deal.borrowerRiskScore, deal.solvencyScore, deal.stressPass);
    }

    function getMyOfferResult(uint256 dealId, uint8 offerId)
        external
        view
        returns (
            euint16 baseRateBps,
            euint16 effectiveRateBps,
            ebool eligible,
            ebool winner,
            euint64 x402BidFeePaid,
            ebool x402BidFeeSettled
        )
    {
        Offer storage offer = offers[dealId][offerId];
        require(msg.sender == offer.lender || msg.sender == deals[dealId].borrower, "not authorized");
        return (
            offer.baseRateBps,
            offer.effectiveRateBps,
            offer.eligible,
            offer.winner,
            offer.x402BidFeePaid,
            offer.x402BidFeeSettled
        );
    }

    function getPublicPayoutStream(uint256 streamId)
        external
        view
        returns (
            uint256 dealId,
            address borrower,
            address recipient,
            uint64 cadenceDays,
            uint64 nextExecutionAt,
            uint16 periodsRemaining,
            bool active
        )
    {
        PayoutStream storage stream = payoutStreams[streamId];
        return (
            stream.dealId,
            stream.borrower,
            stream.recipient,
            stream.cadenceDays,
            stream.nextExecutionAt,
            stream.periodsRemaining,
            stream.active
        );
    }

    function getPrivatePayoutStream(uint256 streamId)
        external
        view
        returns (
            euint64 perPeriodAmount,
            euint64 totalBudget,
            euint64 lastPayoutAmount,
            ebool lastPayoutAllowed,
            euint64 agentFeeDue,
            euint64 agentFeePaid,
            ebool agentFeeSettled
        )
    {
        PayoutStream storage stream = payoutStreams[streamId];
        require(msg.sender == stream.borrower || msg.sender == stream.recipient, "not authorized");
        return (
            stream.perPeriodAmount,
            stream.totalBudget,
            stream.lastPayoutAmount,
            stream.lastPayoutAllowed,
            stream.agentFeeDue,
            stream.agentFeePaid,
            stream.agentFeeSettled
        );
    }

    function _applySolvencyDiscount(euint16 baseRateBps, euint16 solvencyScore) internal returns (euint16) {
        ebool strong = FHE.ge(solvencyScore, SCORE_STRONG);
        ebool healthy = FHE.ge(solvencyScore, SCORE_HEALTHY);
        euint16 discountBps = FHE.select(
            strong,
            FHE.asEuint16(DISCOUNT_STRONG_BPS),
            FHE.select(healthy, FHE.asEuint16(DISCOUNT_HEALTHY_BPS), FHE.asEuint16(DISCOUNT_PASS_BPS))
        );
        euint16 discountAmount = FHE.div(FHE.mul(baseRateBps, discountBps), uint16(10_000));
        return FHE.sub(baseRateBps, discountAmount);
    }

    function _applyBps(euint64 value, uint64 bps) internal returns (euint64) {
        return FHE.div(FHE.mul(value, bps), uint64(10_000));
    }

    function _computeStress(
        Deal storage deal,
        euint64 cash,
        euint64 treasuries,
        euint64 rwaCollateral,
        euint64 receivables,
        euint64 liabilities
    ) internal {
        euint64 stressedTreasuries = _applyBps(treasuries, 9_800);
        euint64 stressedRwa = _applyBps(rwaCollateral, 7_500);
        euint64 stressedReceivables = _applyBps(receivables, 6_000);
        euint64 stressedAssets = FHE.add(FHE.add(cash, stressedTreasuries), FHE.add(stressedRwa, stressedReceivables));
        euint64 stressedLiabilities = _applyBps(liabilities, 11_500);

        ebool pass = FHE.ge(stressedAssets, stressedLiabilities);
        euint64 rawBuffer = FHE.sub(stressedAssets, stressedLiabilities);
        euint64 privateBuffer = FHE.select(pass, rawBuffer, FHE.asEuint64(0));
        ebool strong = FHE.ge(privateBuffer, uint64(300_000));
        ebool healthy = FHE.ge(privateBuffer, uint64(100_000));
        euint16 score = FHE.select(
            strong,
            FHE.asEuint16(950),
            FHE.select(healthy, FHE.asEuint16(800), FHE.select(pass, FHE.asEuint16(620), FHE.asEuint16(250)))
        );

        deal.stressedAssets = stressedAssets;
        deal.stressedLiabilities = stressedLiabilities;
        deal.privateBuffer = privateBuffer;
        deal.solvencyScore = score;
        deal.stressPass = pass;
        deal.stressSubmitted = true;

        FHE.allowThis(deal.stressedAssets);
        FHE.allowThis(deal.stressedLiabilities);
        FHE.allowThis(deal.privateBuffer);
        FHE.allowThis(deal.solvencyScore);
        FHE.allowThis(deal.stressPass);
        FHE.allow(deal.solvencyScore, deal.borrower);
        FHE.allow(deal.stressPass, deal.borrower);
    }
}
