import { NetworkConfig } from './types';

export const BLESSING_TOKEN_ADDRESS = "0x2830b5a25e70ABb6f82B3333f3DF4A88379Cc91a";
export const STAKING_CONTRACT_ADDRESS = "0xfb01fb2b08AAA891E1C7bBC263349bB86d8342e7";

export const TUXA_NETWORK: NetworkConfig = {
  chainId: "0x4e4542e3", // 1313161955 in hex
  chainName: "TuxaChain",
  nativeCurrency: {
    name: "WNEAR",
    symbol: "WNEAR",
    decimals: 18,
  },
  rpcUrls: ["https://0x4e4542e3.rpc.aurora-cloud.dev"],
  blockExplorerUrls: ["https://0x4e4542e3.explorer.aurora-cloud.dev/"],
};

export const ERC20_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)"
];

export const STAKING_ABI = [
  // Read Globals
  "function admin() view returns (address)",
  "function minNodeStake() view returns (uint256)",
  "function rewardPerBlock() view returns (uint256)",
  "function blockInterval() view returns (uint256)",
  "function withdrawFeeBP() view returns (uint256)",
  "function totalStaked() view returns (uint256)",
  "function nodeCount() view returns (uint256)",
  
  // Read Structures
  // The auto-generated getter for public mapping(uint256 => Node) returns the primitive fields in order.
  // It excludes the nested mapping (users).
  "function nodes(uint256) view returns (address owner, uint256 ownerStake, uint256 totalStake, uint256 subNodeShareBP, bool active, uint256 lastRewardTime, uint256 accOwnerRewardPerShare, uint256 accSubRewardPerShare)",
  "function pendingRewards(uint256 nodeId, address user) view returns (uint256)",
  
  // Write Functions
  "function createNode(uint256 amount, uint256 subnodeShareBP)",
  "function stakeToNode(uint256 nodeId, uint256 amount)",
  "function unstakeFromNode(uint256 nodeId, uint256 amount)",
  "function claimRewards(uint256 nodeId)",
  "function depositRewards(uint256 amount)",
  
  // Admin Functions
  "function setWithdrawFeeBP(uint256 bp)",
  "function setRewardPerBlock(uint256 amount)",
  "function setBlockInterval(uint256 interval)",
  "function setMinNodeStake(uint256 amount)",
  "function adminWithdraw(uint256 amount)",

  // Events (Required for frontend calculation of user stakes)
  "event Staked(uint256 indexed nodeId, address user, uint256 amount)",
  "event Unstaked(uint256 indexed nodeId, address user, uint256 amount)",
  "event NodeCreated(uint256 indexed nodeId, address owner)",
  "event NodeDeactivated(uint256 indexed nodeId)"
];