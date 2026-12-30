"use strict";

const transfers={
  search:{
    lesson:"ring", method:"algorithm", returnTo:"maze",
    title:["最短的路，费用一定最低吗？","Does the shortest route always cost the least?"],
    problem:["从 P(1,4) 到 B(4,2)，只能沿 5×5 格点图的外圈行走。先找到的路一定最短吗？如果每段路的收费不同，你会怎样选择？",
      "Travel from P(1,4) to B(4,2) along the rim of a 5 × 5 grid. Must the first route found take fewer steps? Must fewer steps cost less?"],
    instruction:["两次实验只改变搜索方向的优先次序。分别点击“走到底”，记录广搜和深搜所选路线的步数，以及各自首次到站时的拍数。",
      "Change only the neighbor order. Select Finish in each trial. For BFS and DFS, record the route length in steps and the tick when the search first reaches B."],
    trials:[["left","向左优先","Left first"],["right","向右优先","Right first"]],
    columns:[["广搜步数","BFS steps"],["广搜拍数","BFS ticks"],["深搜步数","DFS steps"],["深搜拍数","DFS ticks"]],
    readings:[[5,11,11,12],[5,10,5,6]],
    hint:["每走过一条边算一步。拍数记录搜索过程，两种算法可能在不同的时刻到站。","Count edges along the path. Check the first arrival for each search, not the last tick of the whole race."],
    change:["短路线有 5 条边，长路线有 11 条边。原来每条边收费 1 元，现在只把短路线上的一条边改为收费 p 元。按整元计，p 至少是多少，长路线的总费用才更低？",
      "Two routes have 5 and 11 edges. Every edge costs 1 coin except one edge of the short route, priced at a whole number p. Find the smallest p making the long route strictly cheaper."],
    control:["特殊边收费 p（元）","Toll p (coins)"], initial:1,max:12,
    ask:["用你选的价格和比它少 1 元的价格分别验算。若程序只按步数分层，还能保证费用最低吗？",
      "Check your price and one coin less. Can a search organized only by number of edges guarantee minimum cost?"],
    further:["若长路也经过这条收费边，一样的涨价会改变谁更便宜吗？画出共享一段的两条路。","If both routes used the toll edge, could this increase reverse their costs? Draw two routes that share an edge."]
  },
  proof:{
    lesson:"rules", method:"invariant", returnTo:"sierpinski",
    title:["元胞自动机：首行差异与初始条件","Cellular automata: Initial conditions and the first update"],
    problem:["第 0 行是初始状态，第 1 行是第一次更新的结果。从一个黑格出发，两种规则生成的图案重合。怎样改变初始排列，才能让第 1 行出现差异？",
      "Row 0 is the starting pattern. Row 1 shows the first update. Starting from a single black cell, two rules produce identical patterns. Which change to row 0 makes them differ in row 1?"],
    instruction:["A 采用规则 90，B 采用规则 218。两者仅在输入为 111 时输出不同。黑格记为 1，白格记为 0。先读第 1 行的中心值，再统计第 0 至 31 行、横坐标 −32 至 32 范围内的差异格总数。",
      "A uses Rule 90 and B uses Rule 218. Their outputs differ only for 111. Black is 1, white is 0. Read the center of row 1, then count differences over rows 0–31 and positions −32 to 32."],
    trials:[["single","单点 010","Single 010"],["triple","三连 111","Triple 111"]],
    columns:[["A 中心","Center A"],["B 中心","Center B"],["窗口差异格","Different cells"]],
    readings:[[0,0,0],[0,1,601]],
    hint:["按从左到右的顺序读出初始的三个格子。差异格总数要统计整个观察窗口。","Read left, center and right in row zero. Use the total over the whole window, not only the selected row."],
    change:["改用规则 90 和 94。把规则号写成八位二进制数，各位从左到右依次表示输入 111 至 000 时的输出。第 0 行中间三格怎样排列，能使第 1 行的中心值不同？其余格均为白色。",
      "Use Rules 90 and 94. Write each rule number in eight binary digits. From left to right they give outputs for 111 through 000. Which starting triple makes the center of row 1 differ? All other cells are white."],
    control:["初始三格（左、中、右）","Starting triple (left, center, right)"],initial:7,max:7,
    ask:["写出这组三位输入和两条规则各自的输出。逐一比较八种输入，怎样说明只有这一组符合条件？",
      "Give the triple and both outputs. Compare all eight table entries. What evidence establishes uniqueness?"],
    further:["把试验窗口缩到只剩中心一格、两行。哪些结论仍有证据？哪些需要补一条归纳论证？",
      "Keep only the central cell in the first two rows. Which claims still have evidence? Which need an inductive argument?"]
  },
  materials:{
    lesson:"noise",method:"sampling",returnTo:"texture",
    title:["总数相同，纹理的方向也相同吗？","Same total, same pattern of variation?"],
    problem:["相邻两块砖的纹路方向不同，就记为一对异向邻居。只知道这样的邻居有多少对，能判断纹理沿哪个方向变化更频繁吗？",
      "A partner gives only the total number of unlike neighbor pairs in two tilings. Does it tell you in which direction the texture changes more often?"],
    instruction:["每盘 12 列、10 行，两类砖各 60 块。固定尺度为 1，只改变随机种子。先预测，再核对。分别记录 A、B 两盘中左右和上下相邻的异向对数，不跨边界计数。",
      "Use 12 columns and 10 rows with 60 tiles of each kind at scale 1. Count unlike pairs across and down for A and B without wrapping. Change only the seed."],
    trials:[["6","种子 6","Seed 6"],["2","种子 2","Seed 2"]],
    columns:[["A 左右","A across"],["A 上下","A down"],["B 左右","B across"],["B 上下","B down"]],
    readings:[[61,50,60,51],[63,55,48,44]],
    hint:["先核实尺度为 1，再查看分方向的计数。左右一共 110 对，上下一共 108 对。这里只填方向不同的邻居数。",
      "Check scale 1. There are 110 pairs across and 108 down. Enter only the unlike pairs in each direction."],
    change:["用深浅两色表示两种方向。把六块砖排成两行三列，上排全浅，下排全深。只统计共边的砖。怎样互换位置，使异色对仍有 3 对，其中至少一对左右相邻？",
      "Use two rows of three, light above dark. Count edge neighbors only. Swap tiles. Keep three of each color and three unlike pairs, including at least one unlike pair across."],
    control:["六格布局（逐行读，浅 0 深 1）","Six tiles (row order, light 0, dark 1)"],initial:7,max:63,
    ask:["列出交换前后的左右、上下两项。只留一个总数会丢掉什么信息？一组反例能否说明哪种铺法通常更好？",
      "Give both directional counts before and after the swaps. What does the total lose? Can one counterexample settle which method is usually better?"],
    further:["把六格板转 90° 再数一次。哪些数保持，哪些数交换？","Turn the board by 90° and recount. Which numbers stay fixed and which swap?"]
  },
  zome:{
    lesson:"golden",method:"error",returnTo:"polyhedra",
    title:["杆件接长后，长度差怎样变化？","How does the gap change as the rods are joined?"],
    problem:["本次练习中，短、中、长三种杆件两端的球心距分别为 100、161.8、262 mm。A 每组用一根短杆和一根中杆，B 每组用一根长杆。单组长度差符合要求，多组沿同一直线拼接后还符合要求吗？",
      "Practice center distances are 100, 161.8 and 262 mm. Each unit uses a short plus a medium for A and a long for B, all collinear. Will a passing unit always pass when repeated?"],
    instruction:["两次实验都要求两串杆件的总长之差不超过 0.2 mm。先预测哪一串更长，再记录两串的总长和差的绝对值，单位均为 mm。",
      "Keep the allowance on the whole build at 0.2 mm. Predict, then check. Record the two totals and the absolute gap in mm."],
    trials:[["once","各一组","One unit"],["twice","各两组","Two units"]],
    columns:[["A 总长","A length"],["B 总长","B length"],["总差","Gap"]],
    readings:[[261.8,262,0.2],[523.6,524,0.4]],
    hint:["在练习读数模式比较球心距。总差取两边总长的差的绝对值。第二次两边的杆数都要翻倍。",
      "Compare center distances in measured mode. Use the absolute difference of the totals. Double the counts on both sides in trial two."],
    change:["把允许总差改为 0.6 mm，等于上限仍通过。每组读数不变，整个构件第一次超差在第几组？",
      "Raise the total allowance to 0.6 mm. Equality still passes. With unchanged readings per unit, at which unit does the whole build first fail?"],
    control:["同向拼接组数","Units in series"],initial:1,max:6,
    ask:["比较刚好合格与首次超差时的组数和总差。若每增加一组就增加一份允许值，检验标准发生了什么变化？",
      "Use two consecutive unit counts to locate the threshold. Would adding an allowance for each unit test the same specification?"],
    further:["若相邻两组偏差的方向相反，绝对差还会按同样的速度增加吗？给出一组具体读数。",
      "If neighboring errors have opposite signs, will the absolute gap grow at the same rate? Give a numerical example."]
  }
};
const transferKeys=Object.keys(transfers);
/** @param {unknown} id */
function transferKey(id){
  const key=typeof id==="string"&&id.startsWith("T-")?id.slice(2):"";
  return Object.hasOwn(transfers,key)?key:"";
}
/** @param {keyof typeof transfers} key @param {number} n */
function transferBits(key,n){
  return n.toString(2).padStart(key==="proof"?3:6,"0");
}
/** @param {keyof typeof transfers} key @param {boolean} en */
function transferLabels(key,en){
  const page=transfers[key];
  /** @param {string[]} pair */
  const pick=pair=>pair[Number(en)];
  return [pick(["原来的判断","First claim"]),
    ...page.trials.flatMap(row=>page.columns.map(col=>row[1+Number(en)]+" · "+pick(col))),
    pick(page.control),pick(["证据与修订","Evidence and revision"])];
}
/** @param {unknown} raw */
function transferNumber(raw){
  if(typeof raw!=="string")return null;
  const text=raw.normalize("NFKC").trim().replace(",",".");
  if(!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text))return null;
  const value=Number(text);
  return Number.isFinite(value)&&value<=10000?value:null;
}
/** @param {keyof typeof transfers} key @param {unknown} value */
function trialSetting(key,value){
  const page=transfers[key],bits=key==="proof"||key==="materials";
  if(typeof value!=="string")return null;
  if(value==="")return page.initial;
  if(bits&&!(key==="proof"?/^[01]{3}$/:/^[01]{6}$/).test(value))return null;
  if(!bits&&!/^[1-9]\d?$/.test(value))return null;
  const n=parseInt(value,bits?2:10);
  if(key==="materials"&&value.split("1").length!==4)return null;
  return n<=page.max?n:null;
}
/** @param {keyof typeof transfers} key @param {number} n */
function trialResult(key,n){
  switch(key){
    case "search":return {a:4+n,b:11,hit:4+n>11&&4+n-1<=11};
    case "proof":{
      const a=(90>>n)&1,b=(94>>n)&1;
      return {a,b,hit:a!==b};
    }
    case "materials":{
      const s=transferBits(key,n);
      const a=[0,1,3,4].filter(i=>s[i]!==s[i+1]).length;
      const b=[0,1,2].filter(i=>s[i]!==s[i+3]).length;
      return {a,b,hit:a+b===3&&a>0&&s.split("1").length===4};
    }
    case "zome":return {a:n*2/10,b:0.6,hit:n*2>6&&(n-1)*2<=6};
    default:throw new Error("Unknown transfer");
  }
}
