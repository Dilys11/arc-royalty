"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "nonpayable", inputs: [{ name: "title", type: "string" }, { name: "collaborators", type: "address[]" }, { name: "bps", type: "uint256[]" }], outputs: [] },
  { name: "pay", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "withdraw", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "shareOf", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "u", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "getWork", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "creator", type: "address" }, { name: "title", type: "string" }, { name: "collaborators", type: "address[]" }, { name: "bps", type: "uint256[]" }, { name: "totalReceived", type: "uint256" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "totalWorks", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"view"|"create">("view");
  const [viewId, setViewId] = useState("0");
  const [amt, setAmt] = useState("10");
  const [form, setForm] = useState({ title: "", rows: "" });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalWorks" });
  const { data: w, refetch: rW } = useReadContract({ address: ADDR, abi: ABI, functionName: "getWork", args: [BigInt(viewId||"0")] });
  const { data: share, refetch: rSh } = useReadContract({ address: ADDR, abi: ABI, functionName: "shareOf", args: w && address ? [BigInt(viewId), address] : undefined, query: { enabled: !!w && !!address } });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rTotal(); rW(); rSh(); reset(); setForm({title:"",rows:""}); setTab("view"); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const parsed = form.rows.split("\n").map(s=>s.trim()).filter(Boolean).map(l=>{const[a,p]=l.split(/[,\s]+/);return{a,p};}).filter(r=>r.a?.startsWith("0x")&&r.p);
  const totalPct = parsed.reduce((x,r)=>x+Number(r.p||"0"),0);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">🎵</span><span className="font-bold text-lg">Arc Royalty</span><span className="text-xs bg-pink-500/20 text-pink-400 border border-pink-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} works</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-pink-400 to-rose-500 bg-clip-text text-transparent">Royalties 🎵</h1><p className="text-gray-400 text-sm mt-1">Auto-split royalties to collaborators</p></div>
        {busy && <div className="text-center text-sm text-pink-400 bg-pink-500/10 border border-pink-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="flex gap-2">{(["view","create"] as const).map(t => <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-pink-500 text-white":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t==="create"?"Register Work":"Pay / Withdraw"}</button>)}</div>
        {tab === "create" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Work Title</label><input value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} placeholder="My Song" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-pink-500" /></div>
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">address,bps (must total 10000)</label><textarea value={form.rows} onChange={e=>setForm(f=>({...f,rows:e.target.value}))} rows={5} placeholder={"0x...,6000\n0x...,4000"} className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm font-mono focus:outline-none focus:border-pink-500 resize-none" /></div>
          <div className={`text-xs text-center ${totalPct===10000?"text-green-400":"text-gray-500"}`}>Total: {totalPct} bps {totalPct===10000?"✅":"(need 10000)"}</div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"create",args:[form.title,parsed.map(r=>r.a) as `0x${string}`[],parsed.map(r=>BigInt(r.p))]})} disabled={!isConnected||busy||totalPct!==10000||!form.title} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 text-white hover:opacity-90 disabled:opacity-40">{busy?"...":"Register Work 🎵"}</button>
        </div>}
        {tab === "view" && <div className="space-y-4">
          <input value={viewId} onChange={e=>setViewId(e.target.value)} placeholder="Work ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-pink-500" />
          {w && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div><h3 className="font-bold text-lg">{w.title}</h3><p className="text-xs text-gray-500">by {fmt(w.creator)} · received {formatEther(w.totalReceived)} USDC</p></div>
            <div className="space-y-1">{w.collaborators.map((c,i)=><div key={i} className="flex justify-between text-sm bg-gray-800 rounded-lg px-3 py-2"><span className="font-mono text-gray-300">{fmt(c)}</span><span className="text-pink-400">{Number(w.bps[i])/100}%</span></div>)}</div>
            {share !== undefined && share > 0n && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"withdraw",args:[BigInt(viewId)]})} disabled={busy} className="w-full py-3 bg-pink-500 text-white font-bold rounded-xl hover:bg-pink-400 disabled:opacity-40">{busy?"...":`Withdraw ${formatEther(share)} USDC`}</button>}
            <div className="flex gap-2"><input value={amt} onChange={e=>setAmt(e.target.value)} type="number" className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none" /><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"pay",args:[BigInt(viewId)],value:parseEther(amt||"0")})} disabled={!isConnected||busy} className="px-4 py-2 bg-gray-700 text-white font-semibold rounded-xl hover:bg-gray-600 disabled:opacity-40 text-sm">{busy?"...":"Pay royalty"}</button></div>
          </div>}
        </div>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-pink-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
