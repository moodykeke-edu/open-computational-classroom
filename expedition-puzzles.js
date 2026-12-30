"use strict";

const Expedition = (() => {
  const tracks = {
    maze:["方格寻路","Grid walks"],ring:["搜索与路径","Search"],ant:["状态与规则","State"],
    rules:["逻辑电路","Logic"],proof:["论证与反例","Reasoning"],sierpinski:["自相似与抽样","Patterns"],
    universe:["模型","Models"],texture:["材质与取样","Textures"],noise:["随机与规律","Randomness"],
    timber:["空间切片","Slices"],polyhedra:["形与体","Solids"],golden:["比例与误差","Ratios"]
  };
  function question(id,index){
    if(!Number.isSafeInteger(index)||index<0)throw new RangeError("Invalid variant");
    // Pair these offsets so sums, products and signed differences all vary across the eight cards.
    const k=index%8, a=2+k, b=[3,9,7,2,4,6,8,5][k], c=a+b, m=3+k;
    const triple=[(k>>2)&1,(k>>1)&1,k&1];
    const bits=triple.join("");
    function q(zh,en,value,work,trap){
      return {text:[zh,en],value,work,trap};
    }
    switch(id){
      case "point":return q(`从 (${a},1) 向东走 ${b} 格，再北走 2 格。终点的 x 是多少？`,`From (${a},1) walk ${b} east and 2 north. What is the final x?`,c,`x = ${a} + ${b}`,c+2);
      case "metric":return q(`海峡两岸相差东西 ${3*a} 米、南北 ${4*a} 米。直线几米？`,`The piers differ by ${3*a} m east and ${4*a} m north. Straight distance in metres?`,5*a,`√(${3*a}² + ${4*a}²)`,7*a);
      case "grid":return q(`从 (0,0) 到 (${a},−${b})，只走上下左右，无墙。最少走几步？`,`Walk from (0,0) to (${a},−${b}) on an open four-way grid. Minimum steps?`,c,`|${a}| + |−${b}|`,Math.abs(a-b));
      case "lower":return q(`东西相差 ${a} 格，南北相差 ${b} 格。只走四邻格，已知有路但墙的位置未知。“至少走 □ 步”中最多能填几？`,`A four-way route exists but wall positions are unknown. Offsets are ${a} and ${b}. What is the tightest universal lower bound on steps?`,c,`|Δx| + |Δy| = ${a} + ${b}`,Math.max(a,b));
      case "graph":return q(`${m} 个岛首尾连成环，另有一个中心岛直连所有外岛。无向航线共几条？`,`${m} islands form a ring. A hub connects to each. How many undirected edges?`,2*m,`${m} + ${m}`,m);
      case "frontier":return q(`队列有 ${c} 个点。取出队首，发现 ${a} 个未见新点，全部入队。现在有几个？`,`A queue holds ${c} nodes. Pop one and add ${a} unseen neighbours. How many remain?`,c-1+a,`${c} − 1 + ${a}`,c+a);
      case "dfs":case "bfs":{
        const neighbours=[..."ABCDEFGH".slice(0,k+1),"T"];
        const branch=Array.from({length:b},(_,i)=>"X"+(i+1));
        const depth=["S","A",...branch,...neighbours.slice(1)],breadth=["S",...neighbours,...branch];
        const [walk,other]=id==="dfs"?[depth,breadth]:[breadth,depth];
        const order=neighbours.join(", "),chain=["A",...branch].join(" → "),method=id.toUpperCase();
        return q(`S 的邻点依次是 ${order}。另有一条支路 ${chain}，无其他边。按此顺序用 ${method} 搜索，S 第一个展开，T 第几个展开？`,`S has neighbours ${order}, in that order. The only extra path is ${chain}. In ${method}, S is expanded first. What is T’s expansion number?`,walk.indexOf("T")+1,walk.join(" → "),other.indexOf("T")+1);
      }
      case "state":return q(`机器人可在 ${m} 个格子之一，朝向有 4 种，灯有亮灭两态。三项可自由组合，共有几种状态？`,`A bot has ${m} positions, four headings and a light on or off. How many distinct combinations?`,m*8,`${m} × 4 × 2`,m*4);
      case "change":return q(`电池上限 ${a+3} 点，现有 ${a+1} 点。先耗 2，再补 ${b}，多余的电不保留。最后有几点？`,`Capacity is ${a+3}. Start with ${a+1}, spend 2 and recharge ${b}. Excess is lost. Final energy?`,Math.min(a+3,a-1+b),`min(${a+3}, ${a+1} − 2 + ${b})`,a-1);
      case "local":return q(`环上第 1 至 ${m} 格分别放 1 至 ${m} 号牌。同步抄左邻，1 的左邻是 ${m}。更新两次后第 1 格几号？`,`On a ring labelled 1 to ${m}, copy the left neighbour simultaneously. The left of 1 is ${m}. Value at 1 after two ticks?`,m-1,`1 ← ${m} ← ${m-1}`,m);
      case "period":return q(`从第 2 拍起进入长度 ${m} 的循环。再过整整 3 个周期是第几拍？`,`Starting at tick 2, a cycle lasts ${m} ticks. What tick is three full cycles later?`,2+3*m,`2 + 3 × ${m}`,3*m);
      case "example":return q(`有人说“${a} 的正整数倍都小于 ${a*b-1}”。最小反例是多少？`,`Someone says every positive multiple of ${a} is below ${a*b-1}. What is the smallest counterexample?`,a*b,`${a} × ${b-1} = ${a*(b-1)}　·　${a} × ${b}`,a*(b-1));
      case "neighborhood":return q(`左中右为 ${bits}，用 4×左 + 2×中 + 右 编号。编号是多少？`,`Left, centre and right are ${bits}. Index them by 4L + 2C + R. Which index?`,k,`4 × ${triple[0]} + 2 × ${triple[1]} + ${triple[2]}`,k+1);
      case "truthTable":return q(`${a} 个独立开关各有 0、1 两态。真值表需要多少输入行？`,`Each of ${a} independent switches can be 0 or 1. How many input rows?`,2**a,`2^${a}`,2**a-1);
      case "xor":return q(`三盏灯为 ${bits}，从左到右依次异或。输出 0 还是 1？`,`The lights show ${bits}. XOR all three. Is the result 0 or 1?`,triple.reduce((s,v)=>s^v),triple.join(" ⊕ "),1-triple.reduce((s,v)=>s^v));
      case "inverse":return q(`一个数先加 ${b} 再翻倍，得到 ${c*2}。原数是几？`,`Add ${b} then double to get ${2*c}. What was the original number?`,a,`${2*c} ÷ 2 − ${b}`,c);
      case "all":return q(`要逐个检查 1 到 ${c+3} 是否都通过。已查前 ${a} 个，尚未发现反例。还需检查几个？`,`Verify every entry from 1 to ${c+3}. The first ${a} pass. How many are unchecked?`,b+3,`${c+3} − ${a}`,0);
      case "cases":return q(`把非负整数按除以 ${m} 的余数分类，最少列全几种余数？`,`Classify nonnegative integers by remainder modulo ${m}. How many distinct remainders?`,m,`{0, …, ${m-1}}　·　${m-1} − 0 + 1`,m-1);
      case "proof":return q(`已知 P(0)，唯一规则是由 P(n) 推出 P(n+1)。至少用几次规则能证明 P(${m})？`,`Given P(0) and only the rule P(n) ⇒ P(n+1), what is the fewest applications needed for P(${m})?`,m,`P(0) → P(1) → … → P(${m})`,m+1);
      case "recursion":return q(`第 0 层一个三角形，每次把每个分成三个小三角。第 ${a} 层有多少个？`,`At depth zero there is one triangle. Each becomes three. Count the triangles at depth ${a}.`,3**a,`3^${a}`,3*a);
      case "induction":return q(`归纳假设前 ${m} 个正奇数之和是 ${m}²。下一步要加上哪个奇数？`,`Assume the first ${m} positive odd numbers sum to ${m}². Which odd number comes next?`,2*m+1,`2 × (${m} + 1) − 1`,2*m-1);
      case "parity":return q(`棋盘黑格记 0，白格记 1。从黑格开始，每次横或竖走一格。走 ${m} 步后是几？`,`Black is 0, white is 1. Start on black and take ${m} orthogonal steps. Which colour code?`,m%2,`${m} mod 2`,1-m%2);
      case "seed":return q(`种子 x = ${a}。每次取 3x + 1 的个位作为新种子。两步后 x 是几？`,`Start at x = ${a}. Keep the last digit of 3x + 1 each step. Value after two steps?`,(9*a+4)%10,`${a} → ${(3*a+1)%10} → (3 × ${(3*a+1)%10} + 1) mod 10`,(3*a+1)%10);
      case "sample":return q(`20 次抽样出现红球 ${m} 次。观测频率为百分之几？只写数字。`,`Red appears ${m} times in 20 draws. Observed percentage as a number?`,5*m,`${m} ÷ 20 × 100`,m);
      case "model":return q(`模型预测 ${c} 个点亮，实际 ${a} 个。只比较总数，绝对偏差是多少？`,`A model predicts ${c} lit cells. You observe ${a}. Absolute error in the count?`,b,`|${c} − ${a}|`,a+c);
      case "uv":return q(`图宽 ${a*4}，像素列从 0 编号。u=0.75，按 ⌊u×宽⌋ 取哪列？`,`Width ${a*4}, columns start at 0. For u=0.75 which column is floor(u × width)?`,a*3,`⌊0.75 × ${a*4}⌋`,3*a-1);
      case "texel":return q(`宽 ${m}、高 ${b} 的单层纹理共有多少纹素？`,`How many texels in a single ${m} by ${b} texture?`,m*b,`${m} × ${b}`,m+b);
      case "bilinear":return q(`小方格四角亮度为 0、${2*a}、${2*b}、${2*c}。双线性插值的中心亮度？`,`Corner intensities are 0, ${2*a}, ${2*b} and ${2*c}. Bilinear value at the centre?`,c,`(0 + ${2*a} + ${2*b} + ${2*c}) ÷ 4`,2*c);
      case "sampling":return q(`沿数轴从 0 到 ${a*b}，取样步长为 ${a}，含两端。共几个样本？`,`Sample every ${a} from 0 to ${a*b} inclusive. How many samples?`,b+1,`${a*b} ÷ ${a} + 1`,b);
      case "channel":return q(`每个纹素分开存 3 个颜色值、1 个粗糙度和 1 个高度。${m} 个纹素共存几个数？`,`Store three colour values, one roughness and one height per texel. How many numbers for ${m} texels?`,5*m,`(3 + 1 + 1) × ${m}`,3*m);
      case "normal":return q(`坡面切向量 (1, ${a})。法线向量 (x,1) 与它垂直。x 是多少？`,`A slope has tangent (1, ${a}). Its normal (x,1) is perpendicular. Find x.`, -a,`x + ${a} × 1 = 0　⇒　x = 0 − ${a}`,a);
      case "rough":return q(`打磨样片，粗糙度从 ${10*m}% 降至 10%。减少多少个百分点？`,`Polishing reduces roughness from ${10*m}% to 10%. Drop in percentage points?`,10*(m-1),`${10*m} − 10`,10*m);
      case "mae":return q(`三次测量的带符号误差为 −${a}、0、${2*a}。平均绝对误差？`,`Signed errors are −${a}, 0 and ${2*a}. Mean absolute error?`,a,`(${a} + 0 + ${2*a}) ÷ 3`,3*a);
      case "experiment":return q(`要单独比较采样步长。另有 ${m} 个可调参数，应保持其中几个不变？`,`Isolate the effect of sampling stride. How many of the ${m} other parameters should stay fixed?`,m,`${m+1} − 1`,m-1);
      case "tiling":return q(`${2*a} × ${3*b} 的矩形用 2 × 3 小砖正好铺满，共几块？`,`Tile a ${2*a} × ${3*b} rectangle exactly with 2 × 3 tiles. How many?`,a*b,`${2*a} × ${3*b} ÷ 6`,6*a*b);
      case "noise":return q(`值噪声相邻格点取值 ${a} 和 ${a+2*b}，做线性插值。正中间的值？`,`Adjacent value-noise samples are ${a} and ${a+2*b}. Linear value halfway?`,c,`(${a} + ${a+2*b}) ÷ 2`,2*c);
      case "correlation":return q(`直线上的格值为 0、0、${a}、${a}、0。所有相邻两格的绝对差之和？`,`A row reads 0, 0, ${a}, ${a}, 0. Sum the absolute differences across adjacent pairs.`,2*a,`0 + ${a} + 0 + ${a}`,a);
      case "expectation":return q(`公平硬币，正面得 ${a} 分，反面得 ${a+2*b} 分。单次期望得分？`,`A fair coin pays ${a} on heads and ${a+2*b} on tails. Expected score per toss?`,c,`0.5 × ${a} + 0.5 × ${a+2*b}`,2*c);
      case "space":return q(`从 (1,2,${m}) 移动 (2,−1,−${b})，新坐标的 z 值？`,`Move from (1,2,${m}) by (2,−1,−${b}). New z coordinate?`,m-b,`${m} − ${b}`,m+b);
      case "field3d":return q(`温度场 f=x+2y+3z。在 (${a},${b},1) 的读数？`,`Temperature field f=x+2y+3z. Reading at (${a},${b},1)?`,a+2*b+3,`${a} + 2 × ${b} + 3`,c+1);
      case "section3d":return q(`${a} × ${b} × ${m} 的长方体按 x、y、z 排列。沿 z 的中点平行于 xy 面切开，截面积？`,`A box has x,y,z lengths ${a},${b},${m}. Area of its central slice parallel to xy?`,a*b,`${a} × ${b}`,a*b*m);
      case "projection":return q(`线段长 ${2*m}，与投影轴夹角 60°。cos 60° = 0.5。投影长度？`,`Length ${2*m} at 60° to an axis. Given cos 60° = 0.5, find the projected length.`,m,`${2*m} × 0.5`,2*m);
      case "band":return q(`年轮每带宽 ${a}，中心为第 1 带，正好落在边界归外带。半径 ${a*b} 是第几带？`,`Bands have width ${a}. Start at 1 and put a boundary in the outer band. Band at radius ${a*b}?`,b+1,`⌊${a*b} ÷ ${a}⌋ + 1`,b);
      case "polygon":return q(`从凸 ${m} 边形一个顶点出发能引几条对角线？`,`How many diagonals start at one vertex of a convex ${m}-gon?`,m-3,`${m} − 1 − 2`,m-1);
      case "polyhedron":return q(`底面是 ${m} 边形的棱柱，算上两个底面共几个面？`,`A prism has ${m}-sided bases. Total faces including both bases?`,m+2,`${m} + 2`,m);
      case "incidence":return q(`封闭的 ${m} 棱柱，两底面各 ${m} 条边，侧面都是四边形。共有几条不同的棱？`,`Closed prism with two ${m}-gons and ${m} quadrilaterals. How many distinct edges?`,3*m,`(2 × ${m} + 4 × ${m}) ÷ 2`,6*m);
      case "symmetry":return q(`正 ${m} 边形绕中心旋转，在 [0°,360°) 内有几个重合角度？`,`Rotate a regular ${m}-gon about its centre. How many angles in [0°,360°) give a match?`,m,`360 ÷ (360 / ${m})`,m-1);
      case "euler":return q(`一个凸多面体有 ${m*2} 个顶点、${3*m} 条棱。面数？`,`A convex polyhedron has ${m*2} vertices and ${3*m} edges. How many faces?`,2+m,`2 − ${2*m} + ${3*m}`,m);
      case "dual":return q(`${m} 棱柱有 ${2*m} 个顶点。其对偶多面体有多少个面？`,`A ${m}-gonal prism has ${2*m} vertices. How many faces in its dual?`,2*m,`F′ = V = 2 × ${m}`,3*m);
      case "deficit":return q(`同一顶点处三个面角分别为 90°、90°、${10*m}°。角亏几度？`,`Three face angles at a vertex are 90°, 90° and ${10*m}°. Angular defect in degrees?`,180-10*m,`360 − 90 − 90 − ${10*m}`,180+10*m);
      case "goldenRatio":return q(`用 1.62 近似黄金比。短边为 ${50*a} 毫米，长边取短边的 1.62 倍。长边几毫米？`,`Approximate the golden ratio by 1.62. A short side is ${50*a} mm. Longer side in mm?`,81*a,`1.62 × ${50*a}`,50*a);
      case "scaling":return q(`每条边都放大到 ${a} 倍，正方体表面积是原来的多少倍？`,`Every edge of a cube grows by a factor of ${a}. Surface area multiplier?`,a*a,`${a}²`,a*a*a);
      case "tolerance":return q(`每处同向偏差 ${a} 毫米，${b} 处相加。允许总差至少要几毫米？`,`Each of ${b} joints adds ${a} mm in the same direction. Minimum total tolerance in mm?`,a*b,`${b} × ${a}`,a);
      case "dihedral":return q(`垂直公共棱切出内角 ${25+5*m}°。固定一面，把另一面展开到 180° 还要转几度？`,`A slice normal to the shared edge shows ${25+5*m}° inside. Holding one face fixed, how far must the other rotate to open to 180°?`,155-5*m,`180 − ${25+5*m}`,25+5*m);
      case "volume":return q(`长方体边长为 ${a}、${b}、${m}。体积？`,`Box lengths are ${a}, ${b}, ${m}. Volume?`,a*b*m,`${a} × ${b} × ${m}`,a+b+m);
      default:throw new RangeError("Unknown concept");
    }
  }
  const modes=["solo","coop","duel","cpu"];
  function turn(id,mode,seed,round){
    if(!modes.includes(mode)||!Number.isSafeInteger(seed)||seed<0||seed>99999||!Number.isInteger(round)||round<0||round>2)throw new RangeError("Bad round");
    // Deal three pairs without replacement. A correction never changes a partner's question.
    let ticket=seed;
    for(const ch of id)ticket=Math.imul(ticket^ch.charCodeAt(0),16777619)>>>0;
    ticket=(ticket^(ticket>>>16))>>>0;
    const reports=1+(ticket>>>16)%6;
    const pool=[0,1,2,3,4,5,6,7];
    function draw(){
      const pick=ticket%pool.length;
      ticket=Math.floor(ticket/pool.length);
      return pool.splice(pick,1)[0];
    }
    for(let i=0;i<2*round;i++)draw();
    const task=question(id,draw()),next=question(id,draw());
    const rival=(reports&(1<<round))?task.value:task.trap;
    return {task,next,rival};
  }
  function judge(id,mode,seed,round,answers){
    const {task,next}=turn(id,mode,seed,round);
    const pair=mode==="duel"||mode==="coop";
    if(!Array.isArray(answers)||answers.length!==(pair?2:1)||!Array.from(answers).every(n=>Number.isSafeInteger(n)&&Math.abs(n)<=999999))throw new TypeError("Bad response");
    const first=answers[0]===task.value;
    const second=pair&&answers[1]===(mode==="coop"?next.value:task.value);
    if(mode==="duel")return [+first,+second];
    if(mode==="coop")return [Number(first&&second),0];
    return [+first,Number(mode==="cpu"&&!first)];
  }
  return {tracks,modes,question,turn,judge};
})();
