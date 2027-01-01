import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const engine = read('maze-engine.js'), scale = read('mission-scale.js'), html = read('mission.html');
const csvCell = runInNewContext(read('records.js') + '\nexperimentLog.csvCell', {
  window:{}, document:{currentScript:{dataset:{}}}
});
const algorithms = ['bfs','dijkstra','astar'];

test('seeded maps preserve coordinates on resize and only add walls at higher density', () => {
  const E = runInNewContext(engine + '\nMaze.Engine');
  const large = E.trialGrid(81,25,42);
  assert.ok(Object.isFrozen(E.trialSizes));
  assert.deepEqual([...E.trialSizes],[9,17,27,45,81]);
  for (const n of E.trialSizes) {
    const grid = E.trialGrid(n,25,42), dense = E.trialGrid(n,60,42);
    assert.deepEqual([grid.size,grid.P,grid.A,grid.B,grid.diag,grid.costs.length],[n,0,0,n*n-1,false,n*n]);
    assert.equal(grid.costs[grid.P],1);
    assert.equal(grid.costs[grid.B],1);
    for (let i=1; i<grid.B; i++) {
      assert.ok(grid.costs[i] === 0 || grid.costs[i] === 1);
      assert.equal(grid.costs[i],large.costs[E.idx(81,i%n,Math.floor(i/n))]);
      if (!grid.costs[i]) assert.equal(dense.costs[i],0);
    }
  }
  assert.equal(large.costs[E.idx(81,8,8)],0);
  const grid = E.trialGrid(9,25,42);
  assert.deepEqual(grid.costs.join('').match(/.{9}/g),[
    '111111110','111111101','111111110','111111101','001101101','011111011','111110111','111111101','111111111'
  ]);
  assert.notDeepEqual(grid.costs,E.trialGrid(9,25,43).costs);
  grid.costs[1] = 0;
  assert.equal(E.trialGrid(9,25,42).costs[1],1);
  assert.ok(E.trialGrid(81,0,999999).costs.every(x => x === 1));
});

test('trial samples match four-neighbour BFS cost and native search counters for every heuristic', () => {
  const E = runInNewContext(engine + '\nMaze.Engine');
  for (const args of [[9,0,1],[17,25,42],[17,25,43],[27,35,999999],[45,20,42],[81,60,2]]) {
    const grid = E.trialGrid(...args), bfs = E.search(grid,{algo:'bfs'});
    for (const h of ['L1','L2','Linf','0']) {
      const row = structuredClone(E.trialSample(...args,h));
      assert.equal(row.reachable,bfs.found);
      assert.equal(row.cost,bfs.found ? bfs.steps : null);
      assert.equal(row.walls,grid.costs.filter(x => x === 0).length);
      for (const algo of ['dijkstra','astar']) {
        const {expanded,stats:{candidateChecks,peakFrontier}} = E.search(grid,{algo,h,w:1,stats:true});
        assert.deepEqual(row[algo],{expanded,candidateChecks,peakFrontier});
      }
      if (h === '0') assert.deepEqual(row.astar,row.dijkstra);
    }
  }
});

test('trials retain blocked starts and a reachable case where fewer expansions cost more candidate checks', () => {
  const E = runInNewContext(engine + '\nMaze.Engine');
  const one = {expanded:1,candidateChecks:1,peakFrontier:1};
  assert.deepEqual(structuredClone(E.trialSample(9,60,2,'L1')),{
    size:9,seed:2,walls:45,reachable:false,cost:null,dijkstra:one,astar:one
  });
  assert.deepEqual(structuredClone(E.trialSample(17,25,11,'L1')),{
    size:17,seed:11,walls:67,reachable:true,cost:32,
    dijkstra:{expanded:222,candidateChecks:2103,peakFrontier:18},
    astar:{expanded:98,candidateChecks:2277,peakFrontier:40}
  });
});

test('trials reject unsupported sizes, probabilities, seeds and heuristic names without coercion', () => {
  const E = runInNewContext(engine + '\nMaze.Engine');
  for (const [slot,values] of [[0,[0,10,17.1,82,'9',[9]]],[1,[-1,61,0.5,Infinity,'25',null]],[2,[0,1000000,1.5,NaN,'42',true]]]) {
    for (const value of [...values,undefined]) {
      const args = [9,25,42];
      args[slot] = value;
      assert.throws(() => E.trialGrid(...args),/Invalid trial/);
      assert.throws(() => E.trialSample(...args,'L1'),/Invalid trial/);
    }
  }
  for (const h of [undefined,null,0,'l1','L∞','toString',['L1']]) {
    assert.throws(() => E.trialSample(9,25,42,h),/Invalid trial heuristic/);
  }
});

test('candidate checks and peak frontier match every queue snapshot without changing the original search', () => {
  const E = runInNewContext(engine + '\nMaze.Engine');
  const blocked = E.makeGrid(3,[0,0],[0,1],[2,2],{walls:[[1,0],[1,1],[1,2]]});
  for (const grid of [E.cityRegion(9), blocked, E.makeGrid(1,[0,0],[0,0],[0,0])]) {
    for (const algo of algorithms) {
      const opts = {algo,h:'L1',w:1,record:true};
      const plain = E.search(grid,opts), measured = E.search(grid,{...opts,stats:true});
      const sizes = plain.frames.slice(0,-1).map(frame => frame.open.length);
      const {candidateChecks, peakFrontier, bufferBytes} = measured.stats;
      assert.equal(peakFrontier,Math.max(...sizes));
      assert.equal(candidateChecks,algo === 'bfs' ? sizes.length : sizes.reduce((sum,x) => sum+x,0));
      assert.equal(bufferBytes,algo === 'bfs' ? 0 : 2 * Float64Array.BYTES_PER_ELEMENT * grid.size ** 2);
      assert.equal(measured.g.size,measured.expanded + measured.open.size);
      delete measured.stats;
      assert.deepEqual(measured,plain);
    }
  }
});

function measure(now) {
  const {Engine,measureCity,cityBenchCSV} = runInNewContext(
    engine + '\nconst Engine = Maze.Engine;\n' + scale + '\n({Engine,measureCity,cityBenchCSV})', {
      $: () => ({addEventListener(){}}), window:{addEventListener(){}}, missionKey:'city',
      query:new URLSearchParams(), startMouse:false, experimentLog:{csvCell}
    });
  const search = Engine.search, calls = [];
  Engine.search = (grid,options) => { calls.push(options); return search(grid,options); };
  const grid = Engine.makeGrid(1,[0,0],[0,0],[0,0]);
  const iterator = measureCity([{grid,unit:1}],['bfs'],now);
  let step;
  do { step = iterator.next(); } while (!step.done);
  const report = step.value;
  return {report,calls,csv:cityBenchCSV(report,false,false)};
}

test('timing excludes warmup, calibration and tracing, and uses median per search from five batches', () => {
  const times = [0,0.25,0.5,0.75,1, 2,2.5, 3,4.25, 5,6.5, 7,11, 12,13.25, 14,16, 17,26];
  const {report,calls,csv} = measure(() => times.shift());
  assert.equal(times.length,0);
  assert.equal(report.tick,0.25);
  const [row] = report.rows;
  assert.equal(row.batch,2);
  assert.deepEqual([...row.samples],[1.5,4,1.25,2,9]);
  assert.equal(row.medianMs,1);
  assert.equal(calls.length,1 + 1 + 1 + 2 + 5 * 2);
  assert.equal(calls.filter(o => o.stats).length,1);
  assert.ok(calls.every(o => !o.record));
  assert.match(csv,/,0\.25,2,ok,1,1\.5,4,1\.25,2,9$/);
});

test('a frozen or coarse clock keeps the evidence and never reports a zero time', () => {
  let coarse = 0;
  for (const [now,reason] of [[() => 0,'no_tick'],[() => coarse++,'too_short']]) {
    const {report,csv} = measure(now);
    assert.equal(report.rows[0].medianMs,null);
    assert.equal(report.rows[0].expanded,1);
    const [header,row] = csv.split('\r\n').map(s=>s.split(','));
    assert.equal(header.length,row.length);
    assert.equal(row[header.indexOf('timing_status')],reason);
    assert.equal(row[header.indexOf('median_ms_per_search')],'');
  }
});

function open(search, now) {
  const node = tag => ({
    tag, children:[], style:{}, dataset:{},
    append(...children){ this.children.push(...children); },
    replaceChildren(...children){ this.children = children; },
    addEventListener(k,fn){ this[k] = fn; },
    setAttribute(k,v){ this[k] = String(v); },
    showModal(){ this.open = true; }
  });
  const ids = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id]) => [id,node()]));
  const jobs = new Set();
  const app = {
    document:{...node(),documentElement:{},getElementById:id=>ids[id],querySelectorAll:()=>[],
      createElement:node,createElementNS:node},
    window:{...node(),scrollTo(){}},location:{hash:'',search},URLSearchParams,Blob,performance:{now},
    setTimeout(fn){ jobs.add(fn); return fn; }, clearTimeout(fn){ jobs.delete(fn); }, clearInterval(){},
    experimentLog:{csvCell,download(blob,name){app.file={blob,name};}}
  };
  const source = [...html.matchAll(/<script src="([^"]+)"/g)].map(([,file])=>file)
    .filter(file=>file !== 'records.js').map(read).join('\n');
  runInNewContext(source,app);
  const flush = () => {
    for (const fn of jobs) { jobs.delete(fn); fn(); }
  };
  return {app,ids,jobs,flush};
}

test('benchmark runs on demand, shares map selection, exports nine rows and cancels obsolete work', async () => {
  const {app,ids,jobs,flush} = open('?region=2',() => performance.now());
  const before = JSON.stringify(app.mazeRecord(true));
  assert.equal(jobs.size,0);
  assert.equal(ids.regionBench.hidden,true);
  ids.regionControls.children[3].onclick();
  assert.equal(ids.regionControls.children[3]['aria-expanded'],'true');
  const [tools,chart,status] = ids.regionBench.children, [metric,rerun,save] = tools.children;
  assert.equal(save.disabled,true);
  flush();
  assert.equal(chart.children.length,9);
  assert.equal(chart.children[4]['aria-pressed'],'true');
  metric.value = 'expanded';
  metric.onchange();
  assert.equal(chart.children[7].children[3].textContent,'5186');
  assert.equal(chart.children[8].children[3].textContent,'2043');
  assert.match(chart.children[8]['aria-label'],/A\*.*展开格数 2043/);
  chart.children[8].onclick();
  assert.equal(jobs.size,0);
  assert.equal(chart.children[8]['aria-pressed'],'true');
  assert.equal(ids.regionLevels.children[2]['aria-pressed'],'true');
  assert.match(status.textContent,/A\*.*81×81.*128 分钟.*2043 格.*104976 B/);
  assert.ok(ids.regionMap.children.some(el => el.children.some(c => c.points)));
  save.onclick();
  assert.equal(app.file.name,'occ-city-search.csv');
  const [header,...rows] = (await app.file.blob.text()).split('\r\n').map(row=>row.split(','));
  assert.equal(rows.length,9);
  assert.ok(rows.every(row => row.length === header.length));
  for (const row of rows) {
    const get = k => row[header.indexOf(k)];
    assert.equal(get('axis'),'area');
    if (get('timing_status') === 'ok') {
      const times = [1,2,3,4,5].map(i => Number(get('batch_'+i+'_ms'))).sort((a,b)=>a-b);
      assert.equal(Number(get('median_ms_per_search')),times[2]/Number(get('searches_per_batch')));
    }
  }
  rerun.onclick();
  assert.equal(save.disabled,true);
  ids.regionAxis.children[1].onclick();
  assert.equal(jobs.size,1);
  flush();
  assert.match(status.textContent,/45×45.*9\.2 分钟/);
  ids.regionAlley.onclick();
  flush();
  assert.match(status.textContent,/7\.2 分钟/);
  chart.children[0].onclick();
  chart.children[7].onclick();
  assert.equal(jobs.size,0);
  assert.match(status.textContent,/7\.2 分钟/);
  save.onclick();
  assert.equal((await app.file.blob.text()).split('\r\n').filter(row=>row.startsWith('detail,1,45,20,')).length,3);
  rerun.onclick();
  ids.regionControls.children[2].onclick();
  assert.equal(jobs.size,0);
  assert.equal(ids.regionBench.hidden,true);
  assert.equal(ids.regionControls.children[3]['aria-expanded'],'false');
  assert.equal(ids.regionCompare.children[3].children[2].textContent,'7.2');
  ids.regionControls.children[3].onclick();
  ids.regionLab.close();
  assert.equal(jobs.size,0);
  assert.equal(JSON.stringify(app.mazeRecord(true)),before);
});

test('the English benchmark deep link still shows search counts without clock resolution', () => {
  const {ids,flush} = open('?region=1&bench=1&lang=en',()=>0);
  flush();
  assert.equal(ids.regionLab.open,true);
  const [tools,chart,status,notes] = ids.regionBench.children;
  assert.equal(chart.children.length,9);
  assert.match(status.textContent,/Dijkstra.*search N\/A.*expanded 65/);
  assert.match(notes.children[1].textContent,/No clock tick/);
  const metric = tools.children[0];
  assert.equal(metric.value,'expanded');
  metric.value = 'bufferBytes';
  metric.onchange();
  assert.equal(chart.children[0].children[3].textContent,'0');
  assert.equal(chart.children[7].children[2].style.width,'100%');
  assert.match(notes.children.at(-1).textContent,/additional memory/);
});
