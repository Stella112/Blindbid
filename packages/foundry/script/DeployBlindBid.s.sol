// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Script, console} from "forge-std/Script.sol";
import {BlindBid} from "../src/BlindBid.sol";

contract DeployBlindBid is Script {
    function run() external {
        vm.startBroadcast();

        BlindBid blindBid = new BlindBid();
        console.log("BlindBid deployed at:", address(blindBid));

        vm.stopBroadcast();
    }
}
