import React from 'react';
import { GlobalState } from '../types';

interface HeaderProps {
  state: GlobalState;
  connect: () => void;
  isCorrectNetwork: boolean;
  switchNetwork: () => void;
}

export const Header: React.FC<HeaderProps> = ({ state, connect, isCorrectNetwork, switchNetwork }) => {
  return (
    <header className="sticky top-0 z-50 w-full glass-panel border-b border-white/10 p-4 shadow-lg shadow-purple-900/20">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
        
        {/* Logo / Title */}
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-lg flex items-center justify-center font-bold text-xl shadow-lg shadow-purple-500/30">
            B
          </div>
          <div>
            <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-purple-200">
              Blessing Staking
            </h1>
            <p className="text-xs text-gray-400 tracking-wider">WEB3 NODE PROTOCOL</p>
          </div>
        </div>

        {/* Stats & Connect */}
        <div className="flex flex-wrap justify-center md:justify-end items-center gap-4">
          
          {state.account ? (
             <>
              {!isCorrectNetwork ? (
                <button 
                  onClick={switchNetwork}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold transition-all animate-pulse"
                >
                  Wrong Network - Switch to TuxaChain
                </button>
              ) : (
                <div className="flex gap-4 text-sm font-mono">
                  <div className="bg-slate-800/80 px-4 py-2 rounded-lg border border-slate-700">
                    <span className="text-gray-400 block text-xs">WNEAR Balance</span>
                    <span className="text-brand-success font-bold">{parseFloat(state.tuxaBalance).toFixed(4)} WNEAR</span>
                  </div>
                  <div className="bg-slate-800/80 px-4 py-2 rounded-lg border border-slate-700">
                    <span className="text-gray-400 block text-xs">Blessing Balance</span>
                    <span className="text-brand-accent font-bold">{parseFloat(state.blessingBalance).toFixed(4)} BLESS</span>
                  </div>
                  <div className="bg-slate-800/80 px-4 py-2 rounded-lg border border-slate-700 flex flex-col justify-center">
                    <span className="text-xs text-gray-400">Wallet</span>
                    <span className="text-white font-bold truncate w-24 md:w-auto">
                      {state.account.slice(0, 6)}...{state.account.slice(-4)}
                    </span>
                  </div>
                </div>
              )}
             </>
          ) : (
            <button
              onClick={connect}
              className="px-6 py-2 bg-brand-accent hover:bg-purple-600 text-white font-bold rounded-lg transition-all shadow-lg shadow-purple-500/20"
            >
              Connect Wallet
            </button>
          )}
        </div>
      </div>
    </header>
  );
};