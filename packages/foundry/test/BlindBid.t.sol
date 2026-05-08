// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Test} from "forge-std/Test.sol";
import {BlindBid} from "../src/BlindBid.sol";

contract BlindBidTest is Test {
    BlindBid blindBid;

    function setUp() public {
        blindBid = new BlindBid();
    }

    function test_initialDealId() public view {
        assertEq(blindBid.nextDealId(), 1);
    }

    function test_maxOffers() public view {
        assertEq(blindBid.MAX_OFFERS(), 3);
    }

    function test_initialPayoutStreamId() public view {
        assertEq(blindBid.nextPayoutStreamId(), 1);
    }
}
