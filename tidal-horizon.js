"use strict";

function createHorizon(){
  const full = Tide.initial();
  const orders = Tide.legal(full,0);
  const key = a => a.t*1000 + (a.ships[0]*5+a.ships[1])*10 + a.lights[0]*3 + a.lights[1];
  const ids = new Map(orders.map((a,i)=>[key(a),i]));
  const rounds = new Map(), teams = new Map(), cache = new Map();
  let budget = 0;

  function code(round, energy, blocked) {
    // Even paying 4 each turn only requires 4 + 2*(turns-1) now.
    let e = Math.min(energy, 4 + 2*(5-round));
    if (round === 5 && e < 3) e = 0;
    return e*10 + (Tide.cost(blocked) > e ? 0 : blocked);
  }
  function team(round, id) {
    const tag = round*1000+id;
    if (teams.has(tag)) return teams.get(tag);
    const e = Math.floor(id/10), b = id%10;
    const s = {...full,round,energy:[e,e],blocked:[b,b]};
    const moves = Tide.legal(s,0).map(a=>ids.get(key(a)));
    const next = new Map();
    for (const i of moves) {
      const a = orders[i];
      if (next.has(a.t)) continue;
      const {next:n} = Tide.step(s,a,a);
      next.set(a.t, code(round+1,n.energy[0],n.blocked[0]));
    }
    const result = {moves,next};
    teams.set(tag,result);
    return result;
  }
  function stage(round) {
    if (rounds.has(round)) return rounds.get(round);
    const s = {...full,round};
    const scores = new Map();
    // A delivery depends only on the sending fleet and opposing lamps.
    function delivery(a,b) {
      const ship = (a.ships[0]*5+a.ships[1])*4 + (a.t<=3 ? a.t : 0);
      const lamp = (b.lights[0]*3+b.lights[1])*4 + (b.t>=4 ? b.t-3 : 0);
      const k = ship*32+lamp;
      if (!scores.has(k)) scores.set(k,Tide.step(s,a,b).points[0]);
      return scores.get(k);
    }
    const table = orders.map(a=>Int8Array.from(orders,b=>delivery(a,b)-delivery(b,a)));
    rounds.set(round,table);
    return table;
  }
  function normalize(p) {
    const total = p.reduce((a,b)=>a+b,0);
    if (total===0) return p.fill(1/p.length);
    for (let i=0;i<p.length;i++) p[i]/=total;
    return p;
  }
  // Dictionary simplex for max sum(q) subject to (shift + payoff) q <= 1.
  // The positive shift exceeds the largest remaining margin. Dual prices give the row mix.
  function matrixGame(table,m,n,limit) {
    const basic = Int32Array.from({length:m},(_,i)=>n+i);
    const free = Int32Array.from({length:n},(_,j)=>j);
    const cost = table[m] = new Float64Array(n+1).fill(-1);
    cost[n]=0;
    let pivots=0;
    const eps=1e-11;
    while (pivots < limit) {
      let enter=-1, leave=-1, least=-eps;
      for (let j=0;j<n;j++) if (cost[j]<least) {least=cost[j];enter=j;}
      if (enter<0) break;
      let ratio=Infinity;
      for (let i=0;i<m;i++) {
        const v = table[i][enter];
        if (v<=eps) continue;
        const r=table[i][n]/v;
        if (r<ratio-eps || (Math.abs(r-ratio)<=eps && basic[i]<basic[leave])) {
          leave=i; ratio=r;
        }
      }
      if (leave<0) break;
      const row=table[leave], inv=1/row[enter];
      row[enter]=1;
      for (let j=0;j<=n;j++) row[j]*=inv;
      for (let i=0;i<=m;i++) {
        if (i===leave) continue;
        const other=table[i], factor=other[enter];
        if (factor===0) continue;
        other[enter]=0;
        for (let j=0;j<=n;j++) other[j]-=factor*row[j];
      }
      const old=basic[leave];
      basic[leave]=free[enter]; free[enter]=old;
      pivots++;
    }
    const p=new Float64Array(m), q=new Float64Array(n);
    for (let i=0;i<m;i++) if (basic[i]<n) q[basic[i]]=Math.max(0,table[i][n]);
    for (let j=0;j<n;j++) if (free[j]>=n) p[free[j]-n]=Math.max(0,cost[j]);
    return {p:normalize(p),q:normalize(q),pivots};
  }
  const terminal = {lower:0,upper:0};
  function visit(round,x,y) {
    if (round===6) return terminal;
    if (x>y) {
      const v=visit(round,y,x);
      return {p:v.q,q:v.p,lower:-v.upper,upper:-v.lower,pivots:v.pivots,reducedPairs:v.reducedPairs};
    }
    const tag=(round*128+x)*128+y;
    if (cache.has(tag)) return cache.get(tag);
    const A=team(round,x), B=team(round,y), gain=stage(round);
    const m=A.moves.length, n=B.moves.length;
    const future=[];
    for (const [t,a] of A.next) {
      future[t]=[];
      for (const [u,b] of B.next) future[t][u]=visit(round+1,a,b);
    }
    // A restricted matrix grows by each player's best pure response. Every check
    // scans all legal actions, including all 15 ways to divide the fleet.
    const ia=[0], ib=[0], p=new Float64Array(m), q=new Float64Array(n);
    function response(moves,opp,indices,mix,reverse) {
      const values=new Float64Array(moves.length);
      const mid=new Float64Array(7), high=new Float64Array(7);
      const tactics=reverse?B.next:A.next;
      for (let k=0;k<indices.length;k++) {
        const j=indices[k], weight=mix[j];
        if (!weight) continue;
        const id=opp[j], lane=gain[id], t=orders[id].t;
        for (let i=0;i<moves.length;i++) values[i]-=weight*lane[moves[i]];
        for (const u of tactics.keys()) {
          const v=reverse?future[t][u]:future[u][t];
          mid[u]+=weight*(reverse?-.5:.5)*(v.lower+v.upper);
          high[u]+=weight*(reverse?-v.lower:v.upper);
        }
      }
      let best=-Infinity, bound=-Infinity, at=-1;
      for (let i=0;i<moves.length;i++) {
        const t=orders[moves[i]].t;
        const value=values[i]+mid[t], limit=values[i]+high[t];
        if (value>best+1e-11) {best=value;at=i;}
        if (limit>bound) bound=limit;
      }
      return {at,bound};
    }
    let pivots=0, lower, upper;
    for (;;) {
      const table=ia.map(i=>{
        const a=A.moves[i], line=new Float64Array(ib.length+1), branch=future[orders[a].t];
        for (let j=0;j<ib.length;j++) {
          const b=B.moves[ib[j]], v=branch[orders[b].t];
          line[j]=20*(6-round)+gain[a][b]+(v.lower+v.upper)/2;
        }
        line[ib.length]=1;
        return line;
      });
      const game=matrixGame(table,ia.length,ib.length,budget-pivots);
      pivots+=game.pivots;
      for (let i=0;i<ia.length;i++) p[ia[i]]=game.p[i];
      for (let j=0;j<ib.length;j++) q[ib[j]]=game.q[j];
      if (x===y) for (const i of ia) p[i]=q[i]=(p[i]+q[i])/2;
      const left=response(A.moves,B.moves,ib,q,false);
      const right=x===y?left:response(B.moves,A.moves,ia,p,true);
      // Propagate the two extremal continuation values independently for the
      // returned policies. This also covers early exit at a low pivot budget.
      lower=-right.bound-1e-10;
      upper=left.bound+1e-10;
      if (pivots>=budget || (ia.includes(left.at) && ib.includes(right.at))) break;
      if (!ia.includes(left.at)) ia.push(left.at);
      if (!ib.includes(right.at)) ib.push(right.at);
    }
    const result={p,q,pivots,lower,upper,reducedPairs:ia.length*ib.length};
    cache.set(tag,result);
    return result;
  }
  function solve(state,side,iterations=2048) {
    const actions=Tide.legal(state,side);
    if (!actions.length || !Number.isSafeInteger(iterations) || iterations<1 || iterations>65536) {
      throw new RangeError("Invalid horizon or pivot budget");
    }
    if (budget!==iterations) {cache.clear();budget=iterations;}
    const {round,energy,blocked}=state;
    const x=code(round,energy[0],blocked[0]), y=code(round,energy[1],blocked[1]);
    const result=visit(round,x,y);
    const mix=side===0?result.p:result.q;
    const probs=Array.from(mix);
    // Past points add a constant. Bounds refer to the remaining score margin only.
    return {actions,probs,iterations,pivots:result.pivots,pairs:actions.length*Tide.legal(state,1-side).length,
      reducedPairs:result.reducedPairs,
      lower:side===0?result.lower:-result.upper,upper:side===0?result.upper:-result.lower};
  }
  return {solve};
}
const Horizon = createHorizon();
