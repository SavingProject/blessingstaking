import React, { useState } from 'react';
import { ethers } from 'ethers';
import { GlobalState } from '../types';

interface AdminPanelProps {
  state: GlobalState;
  contract: ethers.Contract | null;
  tokenContract: ethers.Contract | null;
  refresh: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ state, contract, tokenContract, refresh }) => {
  const [loading, setLoading] = useState(false);
  const [params, setParams] = useState({
    rewardPerBlock: '',
    minStake: '',
    interval: '',
    feeBP: '',
    withdrawAmount: '',
    depositAmount: ''
  });

  const handleUpdate = async (method: string, value: string | number, isEther = false) => {
    if (!contract) return;
    try {
      setLoading(true);
      const formattedValue = isEther ? ethers.parseEther(value.toString()) : value;
      const tx = await contract[method](formattedValue);
      await tx.wait();
      refresh();
      alert('Parameter updated successfully!');
    } catch (err: any) {
      console.error(err);
      alert(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeposit = async () => {
    if (!contract || !tokenContract) return;
    try {
      setLoading(true);
      const amount = ethers.parseEther(params.depositAmount);
      
      const txApprove = await tokenContract.approve(await contract.getAddress(), amount);
      await txApprove.wait();

      const tx = await contract.depositRewards(amount);
      await tx.wait();
      refresh();
      alert('Rewards deposited!');
    } catch (err: any) {
      alert(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!state.isAdmin) return null;

  return (
    <div className="mt-12 p-6 rounded-xl border border-yellow-500/30 bg-yellow-900/10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-yellow-500 animate-pulse"></div>
          <h2 className="text-xl font-bold text-yellow-500">Admin Control Panel</h2>
        </div>
        
        {/* Real-time System Stats */}
        <div className="flex gap-4 text-sm font-mono">
            <div className="bg-slate-900/80 px-4 py-2 rounded-lg border border-yellow-500/20">
                <span className="text-gray-400 block text-xs">Total Staked (Global)</span>
                <span className="text-white font-bold">{parseFloat(state.totalStaked).toLocaleString()} BLESS</span>
            </div>
            <div className="bg-slate-900/80 px-4 py-2 rounded-lg border border-green-500/20">
                <span className="text-green-400 block text-xs">Rewards Pool Available</span>
                <span className="text-green-300 font-bold">{parseFloat(state.rewardsPoolBalance).toLocaleString()} BLESS</span>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        
        {/* Set Reward Per Block */}
        <div className="p-4 bg-slate-800 rounded-lg">
          <label className="block text-xs text-gray-400 mb-2">Reward Per Block (Currently: {state.rewardPerBlock})</label>
          <div className="flex gap-2">
            <input 
              type="text" 
              placeholder="0.04"
              className="flex-1 bg-slate-900 border border-slate-700 rounded p-2 text-sm"
              onChange={(e) => setParams({...params, rewardPerBlock: e.target.value})}
            />
            <button 
              disabled={loading}
              onClick={() => handleUpdate('setRewardPerBlock', params.rewardPerBlock, true)}
              className="px-3 bg-yellow-600 hover:bg-yellow-500 rounded text-sm font-bold disabled:opacity-50"
            >
              Set
            </button>
          </div>
        </div>

        {/* Set Min Stake */}
        <div className="p-4 bg-slate-800 rounded-lg">
          <label className="block text-xs text-gray-400 mb-2">Min Stake (Currently: {state.minNodeStake})</label>
          <div className="flex gap-2">
            <input 
              type="text" 
              placeholder="5000"
              className="flex-1 bg-slate-900 border border-slate-700 rounded p-2 text-sm"
              onChange={(e) => setParams({...params, minStake: e.target.value})}
            />
            <button 
              disabled={loading}
              onClick={() => handleUpdate('setMinNodeStake', params.minStake, true)}
              className="px-3 bg-yellow-600 hover:bg-yellow-500 rounded text-sm font-bold disabled:opacity-50"
            >
              Set
            </button>
          </div>
        </div>

        {/* Set Block Interval */}
        <div className="p-4 bg-slate-800 rounded-lg">
          <label className="block text-xs text-gray-400 mb-2">Block Interval (Seconds)</label>
          <div className="flex gap-2">
            <input 
              type="number" 
              placeholder="15"
              className="flex-1 bg-slate-900 border border-slate-700 rounded p-2 text-sm"
              onChange={(e) => setParams({...params, interval: e.target.value})}
            />
            <button 
              disabled={loading}
              onClick={() => handleUpdate('setBlockInterval', params.interval)}
              className="px-3 bg-yellow-600 hover:bg-yellow-500 rounded text-sm font-bold disabled:opacity-50"
            >
              Set
            </button>
          </div>
        </div>

         {/* Set Fee */}
         <div className="p-4 bg-slate-800 rounded-lg">
          <label className="block text-xs text-gray-400 mb-2">Withdraw Fee BP (Curr: {state.withdrawFeeBP})</label>
          <div className="flex gap-2">
            <input 
              type="number" 
              placeholder="100 (1%)"
              className="flex-1 bg-slate-900 border border-slate-700 rounded p-2 text-sm"
              onChange={(e) => setParams({...params, feeBP: e.target.value})}
            />
            <button 
              disabled={loading}
              onClick={() => handleUpdate('setWithdrawFeeBP', params.feeBP)}
              className="px-3 bg-yellow-600 hover:bg-yellow-500 rounded text-sm font-bold disabled:opacity-50"
            >
              Set
            </button>
          </div>
        </div>

        {/* Deposit Rewards */}
        <div className="p-4 bg-slate-800 rounded-lg border border-green-900">
          <label className="block text-xs text-green-400 mb-2">Fund Rewards Pool</label>
          <div className="flex gap-2">
            <input 
              type="text" 
              placeholder="Amount"
              className="flex-1 bg-slate-900 border border-slate-700 rounded p-2 text-sm"
              onChange={(e) => setParams({...params, depositAmount: e.target.value})}
            />
            <button 
              disabled={loading}
              onClick={handleDeposit}
              className="px-3 bg-green-600 hover:bg-green-500 rounded text-sm font-bold disabled:opacity-50"
            >
              Deposit
            </button>
          </div>
        </div>

        {/* Admin Withdraw */}
        <div className="p-4 bg-slate-800 rounded-lg border border-red-900">
          <label className="block text-xs text-red-400 mb-2">Emergency Withdraw</label>
          <div className="flex gap-2">
            <input 
              type="text" 
              placeholder="Amount"
              className="flex-1 bg-slate-900 border border-slate-700 rounded p-2 text-sm"
              onChange={(e) => setParams({...params, withdrawAmount: e.target.value})}
            />
            <button 
              disabled={loading}
              onClick={() => handleUpdate('adminWithdraw', params.withdrawAmount, true)}
              className="px-3 bg-red-600 hover:bg-red-500 rounded text-sm font-bold disabled:opacity-50"
            >
              Withdraw
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};