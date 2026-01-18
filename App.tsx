import React, { useEffect, useState, useCallback } from 'react';
import { ethers } from 'ethers';
import { Header } from './components/Header';
import { AdminPanel } from './components/AdminPanel';
import { TUXA_NETWORK, ERC20_ABI, STAKING_ABI, BLESSING_TOKEN_ADDRESS, STAKING_CONTRACT_ADDRESS } from './constants';
import { GlobalState, NodeData } from './types';

declare global {
  interface Window {
    ethereum: any;
  }
}

// Icons
const PlusIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>;
const RefreshIcon = ({spin}: {spin: boolean}) => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={`w-5 h-5 ${spin ? 'animate-spin' : ''}`}><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>;

function App() {
  // --- State ---
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [signer, setSigner] = useState<ethers.JsonRpcSigner | null>(null);
  const [stakingContract, setStakingContract] = useState<ethers.Contract | null>(null);
  const [tokenContract, setTokenContract] = useState<ethers.Contract | null>(null);

  const [globalState, setGlobalState] = useState<GlobalState>({
    account: null,
    chainId: null,
    tuxaBalance: '0',
    blessingBalance: '0',
    isAdmin: false,
    minNodeStake: '0',
    withdrawFeeBP: 0,
    rewardPerBlock: '0',
    totalStaked: '0',
    rewardsPoolBalance: '0'
  });

  const [nodes, setNodes] = useState<NodeData[]>([]);
  const [isCorrectNetwork, setIsCorrectNetwork] = useState(true);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({ amount: '', shareBP: '1000' });
  const [stakeAmount, setStakeAmount] = useState<{ [key: number]: string }>({});
  const [unstakeAmount, setUnstakeAmount] = useState<{ [key: number]: string }>({});

  // --- Connection Logic ---

  const connectWallet = async () => {
    if (window.ethereum) {
      try {
        const _provider = new ethers.BrowserProvider(window.ethereum);
        const _signer = await _provider.getSigner();
        const _account = await _signer.getAddress();
        const _network = await _provider.getNetwork();

        setProvider(_provider);
        setSigner(_signer);
        
        // Initialize contracts
        const _staking = new ethers.Contract(STAKING_CONTRACT_ADDRESS, STAKING_ABI, _signer);
        const _token = new ethers.Contract(BLESSING_TOKEN_ADDRESS, ERC20_ABI, _signer);
        
        setStakingContract(_staking);
        setTokenContract(_token);

        checkNetwork(Number(_network.chainId));
        
        setGlobalState(prev => ({
          ...prev,
          account: _account,
          chainId: _network.chainId.toString()
        }));
      } catch (err) {
        console.error("Connection failed", err);
      }
    } else {
      alert("Please install MetaMask!");
    }
  };

  const checkNetwork = (chainId: number) => {
    const required = parseInt(TUXA_NETWORK.chainId, 16);
    setIsCorrectNetwork(chainId === required);
  };

  const switchNetwork = async () => {
    if (!window.ethereum) return;
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: TUXA_NETWORK.chainId }],
      });
    } catch (switchError: any) {
      // This error code indicates that the chain has not been added to MetaMask.
      if (switchError.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [{
              chainId: TUXA_NETWORK.chainId,
              chainName: TUXA_NETWORK.chainName,
              rpcUrls: TUXA_NETWORK.rpcUrls,
              nativeCurrency: TUXA_NETWORK.nativeCurrency,
              blockExplorerUrls: TUXA_NETWORK.blockExplorerUrls
            }],
          });
        } catch (addError) {
          console.error(addError);
        }
      }
    }
  };

  // --- Data Fetching ---

  const fetchData = useCallback(async (isSilent = false) => {
    if (!stakingContract || !tokenContract || !globalState.account || !isCorrectNetwork) return;
    if (!isSilent) setRefreshing(true);

    try {
      const user = globalState.account;
      
      // 1. Critical Data: Balances & Admin Check
      const [tuxaBal, blessBal, adminAddr, minStake, feeBP, rwPerBlock, totalStakedContract, contractTokenBal] = await Promise.all([
        provider!.getBalance(user),
        tokenContract.balanceOf(user),
        stakingContract.admin(),
        stakingContract.minNodeStake(),
        stakingContract.withdrawFeeBP(),
        stakingContract.rewardPerBlock(),
        stakingContract.totalStaked(),
        tokenContract.balanceOf(STAKING_CONTRACT_ADDRESS)
      ]);

      const isAdmin = adminAddr.toLowerCase() === user.toLowerCase();
      const totalStakedVal = parseFloat(ethers.formatEther(totalStakedContract));
      const contractBalVal = parseFloat(ethers.formatEther(contractTokenBal));
      
      const rewardsPool = Math.max(0, contractBalVal - totalStakedVal);

      // 2. Nodes Data
      const nodeCount = Number(await stakingContract.nodeCount());
      
      const nodePromises = [];
      for (let i = 1; i <= nodeCount; i++) {
        nodePromises.push(
            (async () => {
                const [n, pending] = await Promise.all([
                    stakingContract.nodes(i),
                    stakingContract.pendingRewards(i, user)
                ]);

                // Calculate Global Share
                const nodeTotal = parseFloat(ethers.formatEther(n.totalStake));
                const share = totalStakedVal > 0 ? (nodeTotal / totalStakedVal) * 100 : 0;

                // User Stake Calculation
                let myStake = BigInt(0);
                
                if (n.owner.toLowerCase() === user.toLowerCase()) {
                    myStake = n.ownerStake;
                } else {
                    // For subnodes/delegators, we read the 'users' mapping from storage slots
                    // because the standard 'nodes' getter does not return the nested mapping.
                    // Slot calculation: 
                    // Nodes mapping is at slot 6. 
                    // Node struct users mapping is at offset 8.
                    try {
                        const coder = ethers.AbiCoder.defaultAbiCoder();
                        // Slot of nodes[i] = keccak256(encode(i, 6))
                        const nodeSlot = ethers.keccak256(coder.encode(['uint256', 'uint256'], [i, 6]));
                        // Slot of users mapping = nodeSlot + 8
                        const usersMapSlot = BigInt(nodeSlot) + 8n;
                        // Slot of users[user] = keccak256(encode(user, usersMapSlot))
                        const userSlot = ethers.keccak256(coder.encode(['address', 'uint256'], [user, usersMapSlot]));
                        
                        const data = await provider!.getStorage(STAKING_CONTRACT_ADDRESS, userSlot);
                        myStake = BigInt(data);
                    } catch (e) {
                        console.error("Error reading storage for user stake", e);
                        myStake = BigInt(0);
                    }
                }

                // Node Active Logic: 
                const meetsMinStake = n.totalStake >= minStake;
                const isActive = n.active && meetsMinStake;

                return {
                    id: i,
                    owner: n.owner,
                    ownerStake: ethers.formatEther(n.ownerStake),
                    totalStake: ethers.formatEther(n.totalStake),
                    subNodeShareBP: Number(n.subNodeShareBP),
                    active: isActive,
                    lastRewardTime: Number(n.lastRewardTime),
                    userPendingRewards: ethers.formatEther(pending),
                    userStake: ethers.formatEther(myStake),
                    globalShare: share.toFixed(2)
                };
            })()
        );
      }

      let results = await Promise.all(nodePromises);

      // Filter: Remove inactive nodes with 0 total stake (effectively dead nodes)
      results = results.filter(node => !(!node.active && parseFloat(node.totalStake) === 0));

      // Sort: User participating nodes first
      results.sort((a, b) => {
          const aIsMine = parseFloat(a.userStake) > 0 || a.owner.toLowerCase() === user.toLowerCase();
          const bIsMine = parseFloat(b.userStake) > 0 || b.owner.toLowerCase() === user.toLowerCase();

          if (aIsMine && !bIsMine) return -1;
          if (!aIsMine && bIsMine) return 1;
          return a.id - b.id; // Secondary sort by ID
      });
      
      setNodes(results);
      setGlobalState(prev => ({
        ...prev,
        tuxaBalance: ethers.formatEther(tuxaBal),
        blessingBalance: ethers.formatEther(blessBal),
        isAdmin,
        minNodeStake: ethers.formatEther(minStake),
        withdrawFeeBP: Number(feeBP),
        rewardPerBlock: ethers.formatEther(rwPerBlock),
        totalStaked: ethers.formatEther(totalStakedContract),
        rewardsPoolBalance: rewardsPool.toString()
      }));

    } catch (err) {
      console.error("Fetch error:", err);
    } finally {
      if (!isSilent) setRefreshing(false);
    }
  }, [stakingContract, tokenContract, globalState.account, isCorrectNetwork, provider]);

  // Initial & Interval fetch
  useEffect(() => {
    if (globalState.account) {
      fetchData();
    }
  }, [globalState.account, fetchData]);

  useEffect(() => {
    if (!globalState.account) return;
    const interval = setInterval(() => {
      fetchData(true); // Silent update every 10s
    }, 10000); 
    return () => clearInterval(interval);
  }, [globalState.account, fetchData]);

  // Event Listeners for Network Change
  useEffect(() => {
    if (window.ethereum) {
      window.ethereum.on('accountsChanged', (accounts: string[]) => {
         if (accounts.length > 0) {
           connectWallet(); 
         } else {
           setGlobalState(prev => ({...prev, account: null}));
         }
      });
      window.ethereum.on('chainChanged', (_chainId: string) => {
         window.location.reload();
      });
    }
  }, []);

  // --- Transactions ---

  const handleCreateNode = async () => {
    if (!tokenContract || !stakingContract) return;
    try {
      setLoading(true);
      const amountWei = ethers.parseEther(createForm.amount);
      
      // Approve
      const approvalTx = await tokenContract.approve(STAKING_CONTRACT_ADDRESS, amountWei);
      await approvalTx.wait();

      // Create
      const tx = await stakingContract.createNode(amountWei, createForm.shareBP);
      await tx.wait();
      
      setShowCreateModal(false);
      fetchData(true); // Silent update
      alert("Node Created Successfully!");
    } catch (e: any) {
      alert("Error: " + (e.reason || e.message));
    } finally {
      setLoading(false);
    }
  };

  const handleStake = async (nodeId: number) => {
    if (!tokenContract || !stakingContract) return;
    const val = stakeAmount[nodeId];
    if (!val) return;

    try {
      setLoading(true);

      // Check for pending rewards and claim if necessary
      const node = nodes.find(n => n.id === nodeId);
      if (node && node.userPendingRewards && parseFloat(node.userPendingRewards) > 0) {
          const claimTx = await stakingContract.claimRewards(nodeId);
          await claimTx.wait();
      }

      const amountWei = ethers.parseEther(val);
      
      const approvalTx = await tokenContract.approve(STAKING_CONTRACT_ADDRESS, amountWei);
      await approvalTx.wait();

      const tx = await stakingContract.stakeToNode(nodeId, amountWei);
      await tx.wait();
      
      setStakeAmount(prev => ({...prev, [nodeId]: ''})); // Clear input
      fetchData(true); // Silent update
    } catch (e: any) {
      alert("Error: " + (e.reason || e.message));
    } finally {
      setLoading(false);
    }
  };

  const handleUnstake = async (nodeId: number) => {
    if (!stakingContract) return;
    const val = unstakeAmount[nodeId];
    if (!val) return;

    try {
      setLoading(true);

      // Check for pending rewards and claim if necessary
      const node = nodes.find(n => n.id === nodeId);
      if (node && node.userPendingRewards && parseFloat(node.userPendingRewards) > 0) {
          const claimTx = await stakingContract.claimRewards(nodeId);
          await claimTx.wait();
      }

      const amountWei = ethers.parseEther(val);
      const tx = await stakingContract.unstakeFromNode(nodeId, amountWei);
      await tx.wait();
      
      setUnstakeAmount(prev => ({...prev, [nodeId]: ''})); // Clear input
      fetchData(true); // Silent update
    } catch (e: any) {
      alert("Error: " + (e.reason || e.message));
    } finally {
      setLoading(false);
    }
  };

  const handleClaim = async (nodeId: number) => {
    if (!stakingContract) return;
    try {
      setLoading(true);
      const tx = await stakingContract.claimRewards(nodeId);
      await tx.wait();
      fetchData(true); // Silent update
    } catch (e: any) {
      alert("Error: " + (e.reason || e.message));
    } finally {
      setLoading(false);
    }
  };

  // --- Render ---

  return (
    <div className="min-h-screen bg-brand-dark text-white font-sans selection:bg-purple-500 selection:text-white">
      <Header 
        state={globalState} 
        connect={connectWallet} 
        isCorrectNetwork={isCorrectNetwork}
        switchNetwork={switchNetwork}
      />

      <main className="max-w-7xl mx-auto p-4 md:p-8">
        
        {/* Hero Section */}
        <div className="mb-12 text-center md:text-left flex flex-col md:flex-row justify-between items-end gap-6">
          <div>
            <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-2">
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-brand-accent to-blue-500">
                Staking Dashboard
              </span>
            </h2>
            <p className="text-slate-400 text-lg max-w-2xl mb-4">
              Stake Blessing tokens in high-performance nodes. Create your own node or delegate to earn passive income in real-time.
            </p>
            
            {/* Real-time Rewards Pool Display for User */}
            <div className="inline-flex items-center gap-2 bg-emerald-900/30 border border-emerald-500/30 px-4 py-2 rounded-lg animate-pulse">
              <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
              <span className="text-emerald-200 text-sm font-mono">
                Rewards Pool: <span className="font-bold text-emerald-100">{parseFloat(globalState.rewardsPoolBalance).toLocaleString()} BLESS</span>
              </span>
            </div>
          </div>
          
          <div className="flex gap-4">
            <button 
              onClick={() => fetchData()} 
              className="p-3 bg-slate-800 rounded-full hover:bg-slate-700 transition-colors border border-slate-700"
              title="Refresh Data"
            >
              <RefreshIcon spin={refreshing} />
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              disabled={!globalState.account || !isCorrectNetwork}
              className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-brand-accent to-purple-600 hover:from-purple-600 hover:to-brand-accent rounded-xl font-bold shadow-lg shadow-purple-900/40 transform hover:-translate-y-1 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <PlusIcon /> Create Node
            </button>
          </div>
        </div>

        {/* Admin Panel */}
        <AdminPanel 
          state={globalState} 
          contract={stakingContract} 
          tokenContract={tokenContract}
          refresh={fetchData} 
        />

        {/* Nodes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 mt-8">
          {nodes.length === 0 && !loading && (
             <div className="col-span-full text-center py-20 text-slate-600">
               No nodes created yet. Be the first!
             </div>
          )}
          
          {nodes.map(node => (
            <div key={node.id} className={`relative group glass-panel rounded-2xl p-6 transition-all hover:border-purple-500/50 ${!node.active ? 'opacity-75 grayscale' : ''}`}>
              {/* Status Badge */}
              <div className="flex justify-between items-start mb-4">
                <div className={`px-3 py-1 rounded-full text-xs font-bold ${node.active ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 'bg-red-500/20 text-red-400'}`}>
                    {node.active ? 'ACTIVE' : 'INACTIVE'}
                </div>
                <div className="px-3 py-1 rounded-full text-xs font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                    {node.globalShare}% of Pool
                </div>
              </div>

              {/* Node Header */}
              <div className="mb-6">
                <h3 className="text-xl font-bold text-white mb-1">Node #{node.id}</h3>
                <a 
                  href={`${TUXA_NETWORK.blockExplorerUrls[0]}address/${node.owner}`}
                  target="_blank" 
                  rel="noreferrer"
                  className="text-xs text-purple-400 hover:text-purple-300 font-mono truncate block"
                >
                  Owner: {node.owner.slice(0,8)}...{node.owner.slice(-6)}
                  {node.owner.toLowerCase() === globalState.account?.toLowerCase() && " (You)"}
                </a>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-slate-900/50 p-3 rounded-lg">
                  <span className="text-xs text-gray-500 block">Total Stake</span>
                  <span className="text-lg font-bold text-white">{parseFloat(node.totalStake).toFixed(2)}</span>
                </div>
                <div className="bg-slate-900/50 p-3 rounded-lg">
                  <span className="text-xs text-gray-500 block">SubNode Share</span>
                  <span className="text-lg font-bold text-cyan-400">{(node.subNodeShareBP / 100).toFixed(2)}%</span>
                </div>

                {/* New: My Stake display */}
                <div className="bg-slate-800/80 border border-slate-600 p-3 rounded-lg col-span-2 flex justify-between items-center">
                    <div>
                        <span className="text-xs text-gray-400 block">My Staked Amount</span>
                        <span className="text-md font-bold text-white">
                            {parseFloat(node.userStake).toFixed(4)} BLESS
                        </span>
                    </div>
                    {parseFloat(node.userStake) > 0 && (
                        <span className="text-xs bg-brand-accent/20 text-brand-accent px-2 py-1 rounded">Staking</span>
                    )}
                </div>

                <div className="bg-slate-900/50 p-3 rounded-lg border border-purple-500/20 relative overflow-hidden col-span-2">
                  <div className="absolute inset-0 bg-purple-500/5 animate-pulse"></div>
                  <div className="flex justify-between items-center relative z-10">
                    <div>
                        <span className="text-xs text-purple-300 block">Pending Rewards</span>
                        <span className="text-lg font-bold text-purple-400">
                            {node.userPendingRewards && parseFloat(node.userPendingRewards) > 0 
                            ? parseFloat(node.userPendingRewards).toFixed(6) 
                            : '0.00'
                            }
                        </span>
                    </div>
                    <button 
                        onClick={() => handleClaim(node.id)}
                        disabled={loading || !node.userPendingRewards || parseFloat(node.userPendingRewards) <= 0}
                        className="px-4 py-2 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Claim
                    </button>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-3">
                {/* Stake Input */}
                {node.active && (
                  <div className="flex gap-2">
                    <input 
                      type="number" 
                      placeholder="Amount to Stake"
                      value={stakeAmount[node.id] || ''}
                      onChange={(e) => setStakeAmount({...stakeAmount, [node.id]: e.target.value})}
                      className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500 transition-colors"
                    />
                    <button 
                      onClick={() => handleStake(node.id)}
                      disabled={loading || !stakeAmount[node.id]}
                      className="px-4 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-bold transition-colors disabled:opacity-50"
                    >
                      Stake
                    </button>
                  </div>
                )}

                {/* Unstake Input (Updated) */}
                <div className="flex gap-2">
                  <input 
                    type="number" 
                    placeholder="Amount to Unstake"
                    value={unstakeAmount[node.id] || ''}
                    onChange={(e) => setUnstakeAmount({...unstakeAmount, [node.id]: e.target.value})}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-red-500 transition-colors"
                  />
                  <button 
                    onClick={() => handleUnstake(node.id)}
                    disabled={loading || parseFloat(node.userStake) <= 0 || !unstakeAmount[node.id]}
                    className="px-4 bg-slate-700 hover:bg-slate-600 border border-slate-600 rounded-lg text-sm font-bold transition-colors disabled:opacity-50"
                  >
                    Unstake
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* Create Node Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-purple-500/30 rounded-2xl p-8 max-w-md w-full shadow-2xl shadow-purple-900/50">
            <h3 className="text-2xl font-bold text-white mb-6">Create New Node</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">Initial Stake (Blessing)</label>
                <div className="text-xs text-brand-warning mb-2">Min Requirement: {parseFloat(globalState.minNodeStake).toLocaleString()} BLESS</div>
                <input 
                  type="number" 
                  value={createForm.amount}
                  onChange={(e) => setCreateForm({...createForm, amount: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none"
                  placeholder="0.00"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">SubNode Share (Basis Points)</label>
                <div className="text-xs text-gray-500 mb-2">1000 = 10%. This is the % of rewards given to subnodes.</div>
                <input 
                  type="number" 
                  value={createForm.shareBP}
                  onChange={(e) => setCreateForm({...createForm, shareBP: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none"
                  placeholder="1000"
                  max="10000"
                />
              </div>

              <div className="pt-4 flex gap-3">
                <button 
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 rounded-xl font-bold transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleCreateNode}
                  disabled={loading}
                  className="flex-1 py-3 bg-brand-accent hover:bg-purple-600 rounded-xl font-bold transition-colors disabled:opacity-50"
                >
                  {loading ? 'Processing...' : 'Create Node'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div className="fixed bottom-8 right-8 bg-blue-600 text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-3 animate-bounce">
          <RefreshIcon spin={true} />
          Processing Transaction...
        </div>
      )}
    </div>
  );
}

export default App;