"use strict";

const TideLeague = (() => {
  const format = "occ-tide-league-1";

  function create(count) {
    if (!Number.isSafeInteger(count) || count < 3 || count > 6) {
      throw new RangeError("Expected three to six teams");
    }
    // Pair equal offsets on an odd ring. Its centre sits out or faces the fixed team.
    const size = count % 2 ? count : count-1;
    const schedule = [];
    for (let r=0; r<size; r++) {
      const bye = size === count ? r : null;
      const add = (a,b) => schedule.push({round:r+1,a,b,bye});
      if (bye === null) {
        if (r%2) add(size,r);
        else add(r,size);
      }
      for (let k=1; k<=Math.floor(size/2); k++) {
        const offset = k%2 ? k : -k;
        add((r+offset+size)%size, (r-offset+size)%size);
      }
    }
    return {count,schedule,results:[]};
  }

  function copyMove({ships,lights,t}) {
    return {ships:ships.slice(), lights:lights.slice(), t};
  }

  function record(league,moves) {
    if (league.results.length >= league.schedule.length) throw new RangeError("League complete");
    if (!Array.isArray(moves) || moves.length !== 5) throw new RangeError("Expected five rounds");
    let state = Tide.initial();
    const orders = [];
    for (const pair of moves) {
      if (!Array.isArray(pair) || pair.length !== 2) throw new TypeError("Invalid round");
      state = Tide.step(state,pair[0],pair[1]).next;
      orders.push(pair.map(copyMove));
    }
    const result = {moves:orders,score:state.score};
    return {...league,results:[...league.results,result]};
  }

  function standings({count,schedule,results}) {
    const rows = Array.from({length:count}, (_,team) => ({
      team, played:0, wins:0, draws:0, losses:0, for:0, against:0
    }));
    function credit(team,own,rival) {
      const row = rows[team];
      row.played++;
      row.for += own;
      row.against += rival;
      if (own > rival) row.wins++;
      else if (own < rival) row.losses++;
      else row.draws++;
    }
    results.forEach(({score:[left,right]},i) => {
      credit(schedule[i].a,left,right);
      credit(schedule[i].b,right,left);
    });
    for (const row of rows) {
      row.points = row.wins*3 + row.draws;
      row.diff = row.for - row.against;
    }
    const compare = (x,y) => y.points-x.points || y.diff-x.diff || y.for-x.for;
    rows.sort(compare);
    rows.forEach((row,i) => {
      row.rank = i && compare(row,rows[i-1]) === 0 ? rows[i-1].rank : i+1;
    });
    return rows;
  }

  function encode({count,results}) {
    const matches = results.map(({moves}) => moves.map(pair => pair.map(copyMove)));
    return {format,count,matches};
  }

  function decode(data) {
    if (data?.format !== format || !Array.isArray(data.matches)) {
      throw new TypeError("Invalid Tide league");
    }
    let league = create(data.count);
    if (data.matches.length > league.schedule.length) throw new RangeError("Too many matches");
    for (const moves of data.matches) league = record(league,moves);
    return league;
  }

  return {create,record,standings,encode,decode};
})();
