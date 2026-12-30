"use strict";

function createTide(){
  const schedule = [[3,2,1], [1,3,3], [2,2,2], [3,1,2], [1,3,2]];
  const fees = [0,4,4,4,3,3,3];
  function integer(x, low, high) {
    if (!Number.isSafeInteger(x) || x < low || x > high) throw new RangeError("Invalid Tide integer");
    return x;
  }
  function vector(v, size, cap) {
    if (!Array.isArray(v) || v.length !== size) throw new TypeError("Invalid Tide vector");
    let sum = 0;
    for (let i = 0; i < size; i++) sum += integer(v[i], 0, cap);
    return sum;
  }
  function initial() {
    return {round:1, energy:[8,8], blocked:[0,0], score:[0,0]};
  }
  function values(round) {
    return schedule[integer(round, 1, schedule.length) - 1].slice();
  }
  function cost(t) {
    return fees[integer(t, 0, 6)];
  }
  function check(state, side, terminal = false) {
    integer(side, 0, 1);
    integer(state.round, 1, schedule.length + Number(terminal));
    vector(state.energy, 2, 12);
    vector(state.blocked, 2, 6);
    vector(state.score, 2, schedule.length * 18);
  }
  function splits(n) {
    const list = [];
    for (let i = n; i >= 0; i--) {
      for (let j = n-i; j >= 0; j--) list.push([i, j, n-i-j]);
    }
    return list;
  }
  const fleets = splits(4), beacons = splits(2);
  const available = (state, side, t) =>
    cost(t) <= state.energy[side] && (t === 0 || t !== state.blocked[side]);

  function legal(state, side) {
    check(state, side, true);
    const actions = [];
    if (state.round > schedule.length) return actions;
    for (let t = 0; t < fees.length; t++) {
      if (!available(state, side, t)) continue;
      for (const ships of fleets) {
        for (const lights of beacons) actions.push({ships:ships.slice(), lights:lights.slice(), t});
      }
    }
    return actions;
  }
  function validate(state, side, a) {
    if (vector(a.ships, 3, 4) !== 4 || vector(a.lights, 3, 2) !== 2 || !available(state, side, a.t)) {
      throw new RangeError("Illegal Tide action");
    }
  }
  function deploy({ships,lights,t}) {
    const fleet = ships.slice(), lamps = lights.slice();
    if (t >= 1 && t <= 3) fleet[t-1] += 2;
    if (t >= 4) lamps[t-4] += 2;
    return {fleet, lamps, fee:fees[t]};
  }
  function step(state, a, b) {
    check(state, 0);
    validate(state, 0, a);
    validate(state, 1, b);
    const lanes = values(state.round), teams = [deploy(a), deploy(b)];
    const caught = teams.map((team, i) => team.fleet.map((n, j) => Math.min(n, teams[1-i].lamps[j])));
    const through = teams.map((team, i) => team.fleet.map((n, j) => n - caught[i][j]));
    const points = through.map(row => row.reduce((sum, n, j) => sum + Math.min(3,n) * lanes[j], 0));
    const spent = teams.map(team => team.fee);
    const recharge = state.round < schedule.length ? 2 : 0;
    const next = {
      round:state.round+1, blocked:[a.t,b.t],
      energy:state.energy.map((n,i) => Math.min(12, n - spent[i] + recharge)),
      score:state.score.map((n,i) => n + points[i])
    };
    return {next, points, through, caught, spent};
  }

  // Keep the exhaustive search allocation-free inside each pair of deployments.
  function margin(lanes, a, b) {
    let score = 0;
    for (let k = 0; k < 3; k++) {
      const x = a.fleet[k] - b.lamps[k], y = b.fleet[k] - a.lamps[k];
      score += lanes[k] * ((x > 3 ? 3 : x > 0 ? x : 0) - (y > 3 ? 3 : y > 0 ? y : 0));
    }
    return score;
  }
  function best(state, side, enemy) {
    check(state, side);
    validate(state, 1-side, enemy);
    const target = deploy(enemy), lanes = values(state.round);
    let action, high = -Infinity;
    for (const move of legal(state, side)) {
      const score = margin(lanes, deploy(move), target);
      if (score > high) { high = score; action = move; }
    }
    return {action, margin:high};
  }

  function player(n) {
    return {mix:new Float64Array(n).fill(1/n), regret:new Float64Array(n),
      gain:new Float64Array(n), sum:new Float64Array(n)};
  }
  function evaluate(matrix, mix, gain) {
    gain.fill(0);
    const stride = gain.length;
    for (let j = 0; j < mix.length; j++) {
      const weight = mix[j];
      if (!weight) continue;
      const offset = j * stride;
      for (let i = 0; i < stride; i++) gain[i] += matrix[offset+i] * weight;
    }
  }
  function update(matrix, opponent, self, weight) {
    const {mix, regret, gain, sum} = self;
    evaluate(matrix, opponent.mix, gain);
    let mean = 0, total = 0;
    for (let i = 0; i < gain.length; i++) mean += mix[i] * gain[i];
    for (let i = 0; i < gain.length; i++) {
      const r = regret[i] + gain[i] - mean;
      regret[i] = r > 0 ? r : 0;
      const predicted = regret[i] + gain[i] - mean;
      mix[i] = predicted > 0 ? predicted : 0;
      total += mix[i];
    }
    for (let i = 0; i < gain.length; i++) {
      mix[i] = total ? mix[i] / total : 1 / gain.length;
      sum[i] += weight * mix[i];
    }
  }
  function average(p) {
    const total = p.sum.reduce((a,b) => a+b, 0);
    return Array.from(p.sum, x => x/total);
  }
  function solve(state, side, iterations = 512) {
    check(state, side);
    integer(iterations, 1, 65536);
    const actions = [legal(state, 0), legal(state, 1)];
    const rows = actions[0].map(deploy), cols = actions[1].map(deploy);
    const m = rows.length, n = cols.length, lanes = values(state.round);
    const a = player(m), b = player(n);
    // Twice the utility fits in [-48,48]. Price remaining energy before recharge, except in round five.
    const own = new Int8Array(m*n), rival = new Int8Array(m*n);
    const balance = state.energy[0] - state.energy[1];
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        const energy = state.round === schedule.length ? 0 : balance - rows[i].fee + cols[j].fee;
        const utility = 2 * margin(lanes, rows[i], cols[j]) + energy;
        own[j*m+i] = utility;
        rival[i*n+j] = -utility;
      }
    }
    // Predictive regret matching+, alternating in fixed team order, with quadratic averaging.
    for (let k = 1; k <= iterations; k++) {
      update(own, b, a, k*k);
      update(rival, a, b, k*k);
    }
    const probs = [average(a), average(b)];
    evaluate(rival, probs[0], b.gain);
    evaluate(own, probs[1], a.gain);
    const high = [Math.max(...a.gain)/2, Math.max(...b.gain)/2];
    return {actions:actions[side], probs:probs[side], lower:-high[1-side], upper:high[side],
      iterations, pairs:m*n};
  }
  function sample(solution, unit) {
    if (!Number.isFinite(unit) || unit < 0 || unit >= 1) throw new RangeError("Invalid sample");
    const {actions, probs} = solution;
    if (!actions.length || actions.length !== probs.length) throw new RangeError("Mismatched distribution");
    let sum = 0, chosen = -1, last = -1;
    for (let i = 0; i < probs.length; i++) {
      if (!Number.isFinite(probs[i]) || probs[i] < 0) throw new RangeError("Invalid probability");
      if (probs[i]) last = i;
      sum += probs[i];
      if (chosen < 0 && unit < sum) chosen = i;
    }
    if (Math.abs(sum-1) > 1e-9) throw new RangeError("Invalid distribution");
    const {ships, lights, t} = actions[chosen < 0 ? last : chosen];
    return {ships:ships.slice(), lights:lights.slice(), t};
  }
  return {initial, values, cost, legal, step, solve, best, sample, deploy, available};
}
const Tide = createTide();
