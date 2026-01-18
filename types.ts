export interface NetworkConfig {
  chainId: string;
  chainName: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
  rpcUrls: string[];
  blockExplorerUrls: string[];
}

export interface NodeData {
  id: number;
  owner: string;
  ownerStake: string; // formatted ether
  totalStake: string; // formatted ether
  subNodeShareBP: number;
  active: boolean;
  lastRewardTime: number;
  // Dynamic user specific data
  userPendingRewards?: string; // formatted ether
  userStake: string; // formatted ether
  globalShare: string; // percentage string
}

export interface GlobalState {
  account: string | null;
  chainId: string | null;
  tuxaBalance: string;
  blessingBalance: string;
  isAdmin: boolean;
  minNodeStake: string;
  withdrawFeeBP: number;
  rewardPerBlock: string;
  totalStaked: string;
  rewardsPoolBalance: string;
}