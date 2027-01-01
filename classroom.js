"use strict";

const content = document.querySelector("#content");
const language = document.querySelector("#lang");
const stageToggle = document.querySelector("#stage-toggle");
const themeToggle = document.querySelector("#theme-toggle");
const guide = typeof teacherGuide === "undefined" ? null : teacherGuide;
const readPref = key => { try { return window.localStorage?.getItem(key) ?? null; } catch { return null; } };
const writePref = (key, val) => { try { window.localStorage?.setItem(key, val); } catch {} };
const homeQuery = new URLSearchParams(location.search);
const validTheme = v => v === "auto" || v === "light" || v === "dark";
let themePref = validTheme(homeQuery.get("theme")) ? homeQuery.get("theme") : (validTheme(readPref("occ-theme")) ? readPref("occ-theme") : "auto");
let projectorOn = homeQuery.get("stage") === "large" ? true : homeQuery.get("stage") === "normal" ? false : readPref("occ-projector") === "on";
const colorQuery = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
function applyHomeDisplay() {
  const resolved = themePref === "light" || themePref === "dark" ? themePref : (colorQuery?.matches ? "dark" : "light");
  const root = document.documentElement;
  if (root.dataset) root.dataset.theme = resolved;
  root.setAttribute?.("data-theme", resolved);
  root.classList?.toggle("occ-projector", projectorOn);
}
function syncDisplayButtons() {
  if (stageToggle) {
    stageToggle.textContent = projectorOn ? say("退出大屏","Normal text") : say("大屏字号","Large text");
    stageToggle.setAttribute?.("aria-pressed", String(projectorOn));
  }
  if (themeToggle) {
    themeToggle.textContent = themePref === "light" ? say("亮屏投影","Bright") : themePref === "dark" ? say("暗光机房","Dark") : say("外观:自动","Theme: Auto");
    themeToggle.setAttribute?.("aria-pressed", String(themePref !== "auto"));
  }
}
colorQuery?.addEventListener?.("change", () => { if (themePref === "auto") { applyHomeDisplay(); syncDisplayButtons(); } });
const sections = {
  labs: ["课程","Lessons"], demo:["实验台","Workbench"], teach: [guide ? "打印" : "记录单","Print"], path: ["路线","Paths"],
  zome:["空间搭建","Zome"], notes: ["数学札记","Journal"],
  concepts: ["概念索引","Concepts"], methods:["方法附注","References"], growth:["成长记录","Reflections"]
};
const primaryNav = ["labs", "demo", "teach", "path"];
const toolNav = ["zome", "notes", "concepts", "methods", "growth"];
const curriculumUnits = [
  ["search",    "一 · 距离与搜索", "1 · Distance & search",   ["maze", "ring"]],
  ["proof",     "二 · 猜想与证明", "2 · Conjecture & proof",  ["ant", "sierpinski", "rules", "proof"]],
  ["materials", "三 · 程序世界",   "3 · Procedural worlds",   ["texture", "noise", "timber", "universe"]],
  ["zome",      "四 · 空间几何",   "4 · Spatial geometry",    ["polyhedra", "golden"]]
];
let activeHomeUnit = "search";
const labIds = Object.keys(labs);
const standalone = {life:["生命游戏","Conway’s Life"],world:["世界生成","World growth"]};
const conceptIds = Object.keys(concepts);
let en = new URLSearchParams(location.search).get("lang") === "en";
const t = pair => pair[Number(en)];
const say = (zh,eng) => en ? eng : zh;
const serialNo = n => String(n).padStart(2,"0");
const editLink = (kind, id, label=say("编辑与分享","Edit & share")) =>
  `<a class="edit-link noprint" href="editor.html${en?"?lang=en":""}#${kind}/${id}" target="_blank" rel="noopener">${label} ↗</a>`;
const labUrl = (id, ring = false, demo = false) => {
  if (["universe","expedition","territory","channels","harbor","tidal-duel","shipyard","oracle","cargo"].includes(id)) return id + ".html" + (en ? "?lang=en" : "");
  const query = new URLSearchParams();
  if (ring) query.set("lesson","2");
  if (en) query.set("lang","en");
  if (demo) query.set("mode","demo");
  return (Object.hasOwn(standalone,id)?id+"-lab.html":labs[id].file) + (query.size ? "?" + query : "");
};
const labLink = id => `<a class="primary" href="${labUrl(id)}">${say("进入实验","Open lab")} →</a>`;
const missionUrl = (mouse=false) => `mission.html?mission=${mouse?"mouse":"city"}${en?"&lang=en":""}`;
const missionLink = (mouse=false) => `<a class="textlink" href="${missionUrl(mouse)}" target="_blank" rel="noopener">${mouse?say("现实检验（选做）","Optional reality check"):say("地图任务","Map mission")} ↗</a>`;
const missionSheet = () => `<a class="link" href="#investigation/maze">${say("地图任务单","Mission sheet")} →</a>`;
const tags = ids => `<div class="tags">${ids.map(id =>
  `<a class="tag" href="#concepts/${id}">${t(concepts[id])}</a>`).join("")}</div>`;
const intro = (title, lead) => `<div class="intro"><h1>${title}</h1><p>${lead}</p></div>`;

function triangle(n, dark) {
  const scale = 2 ** n;
  const path = (level, x, y, w) => {
    if (!level) return `M${x} ${y}l1 1h-2z`;
    const half = w / 2;
    return path(level-1,x,y,half) + path(level-1,x-half,y+half,half) + path(level-1,x+half,y+half,half);
  };
  const fill = dark ? "#fbefd1" : "#164951";
  const accent = dark ? "#fa9260" : "#bb4731";
  return `<g transform="translate(120 11) scale(${64/scale} ${111/scale})">
    <path fill="${fill}" d="${path(n,0,0,scale)}"/>
    ${n ? `<path fill="${accent}" d="${path(n-1,scale/2,scale/2,scale/2)}"/>` : ""}
  </g>`;
}
function artwork(id, number) {
  const drawings = {
    world: `<g stroke-linecap="round" stroke-linejoin="round">
      <path fill="#87c6c4" d="M20 80L92 43 164 44 222 73 147 119 84 115Z"/>
      <path stroke="#fff7de" stroke-width="2" fill="none" d="M39 84l19 9m84 16 15-8m30-28 14 6m-99 29 8 4"/>
      <path fill="#29635f" d="M49 65L117 82 188 61V75L146 96 118 94 100 104 49 79Z"/>
      <path fill="#448872" d="M49 65L100 90V104L49 79ZM118 80L146 82V96L118 94Z"/>
      <path fill="#86ac76" d="M49 65L111 34 156 36 188 61 146 82 118 80 100 90Z"/>
      <path fill="#427961" d="M79 54V44L157 42V52L119 71Z"/>
      <path fill="#c3ce86" d="M79 44L116 25 157 42 119 61Z"/>
      <path fill="#f8dfa0" d="M95 83L111 75 130 75 171 54 177 57 133 79 114 79 101 86Z"/>
      ${[[116,46,1],[150,64,.76],[84,68,.67]].map(([x,y,k])=>`<g transform="translate(${x} ${y}) scale(${k})">
        <path fill="#fff4cc" d="M-15-8L-6-18 3-8V9L-15 1Z"/>
        <path fill="#d9bf88" d="M3-8L18-15V2L3 9Z"/>
        <path fill="#ab4026" d="M-19-7L-7-23 9-30 21-15 4-6-7-18-15-5Z"/>
        <path fill="#e8693c" d="M-7-23L9-30 21-15 4-6Z"/>
        <path fill="#214b4d" d="M-10-5l5 2v9l-5-3ZM8-6l5-2v5L8-1Z"/></g>`).join("")}
      <path fill="#1b5952" d="M59 60l7-20 7 20ZM163 44l6-17 6 17ZM173 51l5-14 5 14Z"/>
    </g>`,
    life: `<g transform="translate(68 14)"><path d="${Array.from({length:8},(_,i)=>"M"+i*15+" 0v105 M0 "+i*15+"h105").join(" ")}" stroke="#94b6b6" fill="none"/>
      ${[[2,1],[3,2],[1,3],[2,3],[3,3]].map(([x,y])=>`<rect x="${15*x+1}" y="${15*y+1}" width="13" height="13" rx="2" fill="#155657"/>`).join("")}
      <path d="M63 63L89 89H76M89 89V76" fill="none" stroke="#b34625" stroke-width="3"/></g>`,
    polyhedra: `<g transform="translate(119 68)" stroke-width="1.8" stroke-linejoin="round">
      <path stroke="#39636c" fill="#e3f0e4" d="M-55-33L7-52 55-28V31L-7 51 -55 26Z"/>
      <path fill="none" stroke="#477270" d="M-55-33L-7-8 55-28M-7-8V51M7-52V7L-55 26M7 7L55 31"/>
      <path fill="#efae63" fill-opacity=".56" stroke="#af3e24" d="M0-30L31-9 24 13 0 30 -31 9 -24-13ZM0-30L24 13 -31 9ZM0 30L-24-13 31-9Z"/>
      ${[[0,-30],[31,-9],[24,13],[0,30],[-31,9],[-24,-13]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3" fill="#9e3221"/>`).join("")}</g>`,
    golden: `<g transform="translate(33 26)" stroke-linecap="round">
      <path d="M0 0V80M66 0V80M173 0V80" stroke="#a99379" stroke-dasharray="3 4"/>
      <path d="M0 19H66" stroke="#a84828" stroke-width="8"/><path d="M66 19H173" stroke="#1b695e" stroke-width="8"/>
      <path d="M0 64H173" stroke="#214452" stroke-width="8"/>
      ${[[0,19],[66,19],[173,19],[0,64],[173,64]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="8" fill="#fff8e5" stroke="#214452" stroke-width="2"/>`).join("")}
      <text x="69" y="49" font-family="Georgia" fill="#213f4a" font-size="16">1 + φ</text></g>`,
    texture: `<g fill="none" transform="translate(119 69)"><defs><clipPath id="grain"><rect x="-72" y="-54" width="144" height="106" rx="3"/></clipPath></defs>
      <g clip-path="url(#grain)">${Array.from({length:19},(_,i)=>`<ellipse cx="-38" cy="30" rx="${7*i+2}" ry="${i*5+1}" transform="rotate(-22 -38 30)" stroke="${i%3?"#975730":"#b27836"}" stroke-width="${i%2?1.4:2.5}"/>`).join("")}</g>
      <path d="M41 17l25 26" stroke="#163b46" stroke-width="9" stroke-linecap="round"/>
      <circle cx="19" cy="-7" r="33" stroke="#163b46" stroke-width="5" fill="#f7e8c24f"/></g>`,
    noise: `<g transform="translate(48 13)">${Array.from({length:48},(_,i)=>{
      const x=i%8,y=Math.floor(i/8);
      const back= Math.sin(x*1.2+y*.6)+Math.cos(y*1.64)>0;
      return `<path transform="translate(${x*18} ${y*18})" fill="${(x+y)%3?"#1c5052":"#a44430"}" d="M0 0h18${back?"v18":"l-18 18"}Z"/>`;
    }).join("")}</g>`,
    timber: `<g stroke="#783c22" stroke-linejoin="round" transform="translate(34 10)">
      <path d="M14 37L100 5l58 21-86 35z" fill="#f0bb79"/>
      <path d="M72 61l86-35v48l-86 35z" fill="#cb874d"/>
      <path d="M14 37l58 24v48L14 85z" fill="#f3c588"/>
      <g fill="none" stroke-width="1.7">${[5,10,15,20,24].map((r,i)=>`<ellipse cx="43" cy="73" rx="${r}" ry="${r*.83}" transform="matrix(1 .41 0 1 0 -17.63)"/>
        <path d="M${19+i*10} ${39+i*4}q49 -24 85 -33M72 ${68+i*8}q38 -12 86 -35"/>`).join("")}</g></g>`,
    ring: `<g fill="none" stroke="#28515a" stroke-width="12">
      <path d="M50 68H74V32H167V68H190M74 68V103H167V68"/>
      <path d="M50 68H74V32H167V68H190" stroke="#f0c68c" stroke-width="3" stroke-dasharray="6 4"/>
      <circle cx="50" cy="68" r="9" fill="#f9f4e7" stroke-width="4"/>
      <circle cx="190" cy="68" r="9" fill="#b34426" stroke="#b34426" stroke-width="4"/></g>`,
    maze: `<g stroke="#386063" stroke-width="1" fill="none">
      <path d="M72 19h96M72 43h96M72 67h96M72 91h96M72 115h96M72 19v96M96 19v96M120 19v96M144 19v96M168 19v96" opacity=".45"/>
      <path d="M96 19H72V115M72 67H168" stroke="#ae4229" stroke-width="3"/>
      <path d="M84 43H180" stroke="#183c45" stroke-width="14" stroke-dasharray="19 5"/>
      <circle cx="96" cy="19" r="6" fill="#fff3d1" stroke-width="3"/>
      <circle cx="72" cy="115" r="6" fill="#ae4229" stroke="none"/>
      <circle cx="168" cy="67" r="6" fill="#ae4229" stroke="none"/></g>`,
    ant: `<g fill="#183b45" transform="translate(65 11)">
      <path d="M11 11h33v11H11zM0 22h11v22H0zM33 22h22v11H33zM22 44h22v11H22zM11 55h22v11H11zM44 55h22v11H44zM44 66h11v22H44zM66 77h22v11H66zM55 88h22v11H55zM77 99h11v11H77zM88 88h11v11H88z"/>
      <path d="M50 6v44h60M5 50h44v60" stroke="#183b45" opacity=".25" stroke-dasharray="2 3" fill="none"/>
      <path d="M96 37l-29 13 29 13-6-13z" fill="#b63821"/><circle cx="84" cy="50" r="3" fill="#fff6e2"/></g>`,
    classics: `<g transform="translate(120 66)" stroke-width="8" stroke-dasharray="7 2" fill="none">
      ${[0,90,180,270].map(angle=>`<g transform="rotate(${angle})"><path stroke="#123f4a" d="M14 -54h27M14 -9h27"/><path stroke="#ab4529" d="M54 -41v27M9 -41v27"/></g>`).join("")}</g>`,
    sierpinski: triangle(4,false),
    rules: `<g transform="translate(20 10)"><path fill="#1c5052" d="M0 0h30v30H0zM42 0h30v30H42zM84 0h30v30H84zM42 80h30v30H42z"/>
      <path fill="#a83e21" d="M131 41h26V29l35 26-35 26V69h-26z"/>
      <path fill="none" stroke="#1c5052" stroke-width="3" d="M15 36L57 73V36M57 73l42-37"/></g>`,
    proof: `<g stroke="#183b45" stroke-width="3.5" fill="none" stroke-linejoin="round">
      <path d="M82 50Q119 4 158 50l-15-3m15 3-1-15"/>
      <path d="M158 84Q119 130 82 84l15 3m-15-3 1 15" stroke="#b63821"/>
      <path d="M61 51h31v31H61z" fill="#fffaea"/><path d="M148 51h31v31h-31z" fill="#183b45"/>
      <path d="M111 63h18m-18 8h18"/></g>`,
    universe: `<g transform="translate(120 66)" fill="none">
      <circle r="48" fill="#133443" stroke="#6ef0d2" stroke-width="1.6"/>
      <ellipse rx="46" ry="18" stroke="#6ef0d2" stroke-width="1.3" opacity=".75"/>
      <ellipse rx="46" ry="18" transform="rotate(60)" stroke="#ffd187" stroke-width="1.3" opacity=".75"/>
      <ellipse rx="46" ry="18" transform="rotate(-60)" stroke="#88b8ff" stroke-width="1.3" opacity=".75"/>
      <polygon points="0,-24 21,-12 21,12 0,24 -21,12 -21,-12" fill="#215e6d" stroke="#ffd187" stroke-width="1.8"/>
      <circle r="5" fill="#ffd187"/></g>`
  };
  const materialIndex = paths.materials.steps.indexOf(id);
  const serial = number ?? (materialIndex>=0 ? "M0"+(materialIndex+1) : serialNo(lessonIds.indexOf(id)+1));
  return `<div class="art ${id}"><span class="serial">${serial}</span>
    <svg aria-hidden="true" viewBox="0 0 240 133">${drawings[id]}</svg></div>`;
}
function practiceCard(selectedUnit) {
  const hidden = selectedUnit !== "all" && selectedUnit !== "search";
  const m = labs.maze.mission;
  return `<article class="practice-card" data-unit="search"${hidden?" hidden":""}>
    <a class="lesson-main" href="${missionUrl()}">
      <div class="art maze"><span class="serial">${say("实践课","Practice")}</span>
        <svg aria-hidden="true" viewBox="0 0 240 133">
          <rect x="28" y="18" width="184" height="98" rx="8" fill="#efe9d8" stroke="#c3c8be"/>
          <rect x="92" y="42" width="56" height="46" rx="5" fill="#e68b72"/>
          <rect x="74" y="54" width="18" height="22" rx="3" fill="#f3c65e"/>
          <rect x="148" y="54" width="18" height="22" rx="3" fill="#f3c65e"/>
          <polyline points="52,65 52,29 188,29 188,65" fill="none" stroke="#0c6260" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
          <line x1="52" y1="65" x2="188" y2="65" stroke="#b23b24" stroke-width="3" stroke-dasharray="5 5"/>
          <circle cx="52" cy="65" r="10" fill="#152c37"/><circle cx="188" cy="65" r="10" fill="#b23b24"/>
        </svg></div>
      <div class="lesson-meta"><span>${say("单元一 · 独立实践课","Unit 1 · Practice")}</span><span>40${say(" 分钟"," min")}</span></div>
      <h3>${t(m.title)}</h3>
      <p class="lesson-lead">${say("加权路况、搜索过程可视化、尺度对照与电子鼠检验。","Weighted traffic, visible search expansion, scale control & robot check.")}</p>
    </a>
    <div class="lesson-actions mission-actions">
      <a class="lesson-go" href="${missionUrl()}">${say("进入实践课","Open practice")} →</a>
      <a class="lesson-sheet" href="${missionUrl()}&trials=1">${say("地图实验","Map trials")}</a>
      <a class="lesson-sheet" href="#investigation/maze">${say("任务单","Sheet")}</a>
    </div>
  </article>`;
}
function lessonCards(selectedUnit) {
  const ordered = curriculumUnits.flatMap(([unit, , , ids]) =>
    ids.map(id => ({ id, unit }))
  );
  const cards = ordered.map(({ id, unit }) => {
    const item = lesson(id);
    const lead = item.lead ? t(item.lead) : say("有环图上的广搜队列与深搜栈对比。","Compare BFS queue and DFS stack on a ring.");
    const hidden = selectedUnit !== "all" && unit !== selectedUnit;
    return `<article class="lesson-card" data-unit="${unit}"${hidden?" hidden":""}>
      <a class="lesson-main" href="${lessonUrl(id)}">
        ${artwork(id, serialNo(lessonIds.indexOf(id) + 1))}
        <div class="lesson-meta"><span>${t(item.field)}</span><span>${item.time}${say(" 分钟"," min")}</span></div>
        <h3>${t(item.title)}</h3>
        <p class="lesson-lead">${lead}</p>
      </a>
      <div class="lesson-actions">
        <a class="lesson-go" href="${lessonUrl(id)}">${say("进入实验","Open lab")} →</a>
        <a class="lesson-sheet" href="#teach/${id}">${say("记录单","Sheet")}</a>
      </div>
    </article>`;
  });
  cards.splice(2, 0, practiceCard(selectedUnit));
  return cards.join("");
}
function unitHeaderContent(unitKey) {
  if (unitKey === "all") {
    return {
      title: say("全部 12 课","All 12 lessons"),
      aim: say("按距离与搜索、猜想与证明、程序世界、空间几何四个单元编排。","Four units: Distance & search, Conjecture & proof, Procedural worlds, Spatial geometry."),
      pathHref: "#path/search", sheetHref: "#teach/" + lessonIds[0]
    };
  }
  const p = paths[unitKey];
  return { title: t(p.title), aim: t(p.aim), pathHref: "#path/" + unitKey, sheetHref: "#teach/" + p.steps[0] };
}
function gameLinks(){
  return `<a class="textlink" href="${labUrl("harbor")}">${say("双港塔防 · 六波攻守","Twin Harbors · Six waves")}</a>
    <a class="textlink" href="${labUrl("territory")}">${say("算法占岛 · 用搜索占地盘","Island Race · Claim territory")}</a>
    <a class="textlink" href="${labUrl("channels")}">${say("航道争夺战","Channel Race")}</a>
    <a class="textlink" href="${labUrl("shipyard")}">${say("算法工坊","Fleet Workshop")}</a>
    <a class="textlink" href="${labUrl("oracle")}">${say("黑箱研究所","Black Box Lab")}</a>
    <a class="textlink" href="${labUrl("cargo")}">${say("货运排序赛","Cargo Sort")}</a>
    <a class="textlink" href="${labUrl("tidal-duel")}">${say("潮汐对决","Tidal Duel")}</a>
    <a class="textlink" href="${labUrl("tidal-duel")}#league">${say("小组循环赛","Team round robin")}</a>
    <a class="textlink" href="${labUrl("tidal-duel")}#strategy">${say("对照两种策略","Compare two strategies")}</a>`;
}
function home(){
  const headInfo = unitHeaderContent(activeHomeUnit);
  const cols = activeHomeUnit === "search" ? "3" : activeHomeUnit === "zome" ? "2" : "4";
  content.innerHTML=`<div class="unit-bar">
      <div class="unit-tabs" role="tablist" aria-label="${say("课程单元","Course units")}">
        ${curriculumUnits.map(([unit, zh, eng, ids]) =>
          `<button type="button" class="unit-pill" data-unit="${unit}" aria-pressed="${unit===activeHomeUnit}">${say(zh, eng)} (${unit==="search"?"2+1":ids.length})</button>`
        ).join("")}
        <button type="button" class="unit-pill" data-unit="all" aria-pressed="${activeHomeUnit==="all"}">${say("全部","All")} (12)</button>
      </div>
    </div>
    <div class="unit-head">
      <div>
        <h1 id="unit-title">${headInfo.title}</h1>
        <p id="unit-aim">${headInfo.aim}</p>
      </div>
      <div class="unit-links">
        <span id="unit-mission"${["search","all"].includes(activeHomeUnit)?"":" hidden"}>${missionLink()}</span>
        <a id="unit-path-link" href="${headInfo.pathHref}">${say("本单元路线","Unit path")} ↗</a>
        <a id="unit-sheet-link" href="${headInfo.sheetHref}">${say("打印记录单","Worksheets")} ↗</a>
      </div>
    </div>
    <div class="cards core-lessons" id="lesson-grid" data-cols="${cols}">${lessonCards(activeHomeUnit)}</div>
    <section class="activity-bar">
      <div class="head"><h2>${say("随堂活动","Classroom activities")}</h2>
        <a class="textlink" href="#concepts">${say("按 56 个概念练习","56 concepts")} ↗</a></div>
      <div class="activity-pills">
        <a class="act-chip" href="${labUrl("expedition")}"><strong>${say("知识闯关","Challenges")} ↗</strong><span>${say("56 题抽测","56 puzzles")}</span></a>
        <a class="act-chip" href="${labUrl("territory")}"><strong>${say("算法占岛","Island Race")} ↗</strong><span>${say("BFS / DFS / 贪心","Search race")}</span></a>
        <a class="act-chip" href="${labUrl("cargo")}"><strong>${say("货运排序赛","Cargo Sort")} ↗</strong><span>${say("冒泡与插入","Sorting")}</span></a>
        <a class="act-chip" href="${labUrl("oracle")}"><strong>${say("黑箱研究所","Black Box")} ↗</strong><span>${say("反例排除","Counterexamples")}</span></a>
        <a class="act-chip" href="#convention"><strong>${say("指路约定","Convention")}</strong><span>${say("符号演化","Symbol code")}</span></a>
        <a class="act-chip" href="#evidence"><strong>${say("旗与灯","Flag & lamp")}</strong><span>${say("相关与因果","Causation")}</span></a>
      </div>
    </section>
    <details class="more-entries">
      <summary>${say("更多实验台、策略游戏与世界预设","More workbenches, games & world presets")}</summary>
      <a class="z-launch" href="#zome">
        <span><b>Zome Geometry</b> ${say("空间搭建与几何","Geometry workshop")}</span>
        <span>${say("25 个单元　·　63 项图解活动　·　170 个拓展","25 units　·　63 illustrated tasks　·　170 extensions")}&#x3000;→</span></a>
      <div class="transfer-launch"><b>${say("全部策略游戏","All strategy games")}</b>${gameLinks()}</div>
      <div class="transfer-launch"><b>${say("换个条件，再试一次","Try a new condition")}</b>
        ${transferKeys.map(key=>`<a class="textlink" href="#transfer/${key}">${t(lesson(transfers[key].lesson).title)} →</a>`).join("")}</div>
      <div class="transfer-launch"><b>${say("从图案反推规则","Inferring a rule from its pattern")}</b>
        <a class="textlink" href="${labUrl("rules")}#identify">${say("设计一次补充实验","Design a second trial")} →</a>
        <a class="textlink" href="#investigation/rules">${say("纸笔探究单","Investigation sheet")}</a></div>
      <div class="transfer-launch"><b><a class="textlink" href="universe.html${en?"?lang=en":""}">${say("多维场与着色器演化","Universe & shaders")} →</a></b>
        <a class="textlink" href="universe.html?model=custom&panel=info${en?"&lang=en":""}">${say("传一幅图","Send a picture")}</a>
        <a class="textlink" href="universe.html?model=custom&panel=code&practice=population${en?"&lang=en":""}">${say("演化一条规则","Evolve a rule")}</a>
        ${[["coral","反应扩散 · 珊瑚斑纹","Reaction-diffusion"],["planet","均匀球面 · 行星气候","Geodesic planet"],
          ["gravity","双星引力 · 轨道星尘","Galactic gravity"],["swarm","生命集群 · 信息素脉络","Emergent swarm"],
          ["atmosphere","二维风场与浮标","Vector winds & agents"],["nebula","有符号波动干涉","Signed wave interference"],
          ["custom","自由双后端公式","Custom dual-compiled"]].map(([key,zh,eng])=>
          `<a class="textlink" href="universe.html?model=${key}${en?"&lang=en":""}">${say(zh,eng)}</a>`).join("")}</div>
      <div class="transfer-launch"><b><a class="textlink" href="biosphere.html${en?"?lang=en":""}">${say("生态演化工作台","Living worlds")} →</a></b>
        ${[["rain","雨季河谷","Rain valley"],["spill","风与河湾","Crosswinds"],["predator","草地与狼","Grassland"],
          ["planet","共生星球","Symbiosis"],["caves","地下水层","Aquifer"]].map(([key,zh,eng])=>
          `<a class="textlink" href="biosphere.html?case=${key}${en?"&lang=en":""}">${say(zh,eng)}</a>`).join("")}
        <a class="textlink" href="biosphere.html?panel=watch${en?"&lang=en":""}">${say("研究台 · 自动观测","Investigate · Observe")}</a></div>
      <div class="transfer-launch"><b><a class="textlink" href="${labUrl("life",false,true)}">${t(standalone.life)} →</a></b>
        <a class="textlink" href="${labUrl("life",false,true)}&preset=blinker&graph=life">${say("规则图 · 闪烁器","Rule graph · Blinker")}</a>
        <a class="textlink" href="${labUrl("life",false,true)}&preset=barrier">${say("滑翔机与阈值","Glider threshold")}</a>
        <a class="textlink" href="${labUrl("life",false,true)}&preset=travel">${say("跨越边界的滑翔机","Glider across tiles")}</a>
        <a class="textlink" href="${labUrl("life",false,true)}&preset=lattice">${say("星河花窗","Star lattice")}</a></div>
      <div class="transfer-launch"><b><a class="textlink" href="${labUrl("world",false,true)}">${t(standalone.world)} →</a></b>
        ${worldPatterns.map(([key,zh,eng])=>`<a class="textlink" href="${labUrl("world",false,true)}&preset=${key}">${say(zh,eng)}</a>`).join("")}</div>
      <div class="transfer-launch"><b><a class="textlink" href="#notes">${t(sections.notes)} →</a></b>
        ${Object.entries(notes).map(([id,note])=>`<a class="textlink" href="#note/${id}">${t(note.title)}</a>`).join("")}</div>
    </details>`;
  const filterBtns = content.querySelectorAll?.(".unit-pill") ?? [];
  const cardsList = content.querySelectorAll?.(".lesson-card, .practice-card") ?? [];
  const gridEl = document.getElementById?.("lesson-grid");
  const titleEl = document.getElementById?.("unit-title");
  const aimEl = document.getElementById?.("unit-aim");
  const pathLinkEl = document.getElementById?.("unit-path-link");
  const sheetLinkEl = document.getElementById?.("unit-sheet-link");
  const missionEl = document.getElementById?.("unit-mission");
  for (const btn of filterBtns) {
    btn.onclick = () => {
      const unit = btn.dataset?.unit ?? btn.getAttribute?.("data-unit") ?? "search";
      activeHomeUnit = unit;
      for (const b of filterBtns) b.setAttribute?.("aria-pressed", String(b === btn));
      for (const card of cardsList) {
        const cardUnit = card.dataset?.unit ?? card.getAttribute?.("data-unit");
        card.hidden = unit !== "all" && cardUnit !== unit;
      }
      if (gridEl?.dataset) gridEl.dataset.cols = unit === "search" ? "3" : unit === "zome" ? "2" : "4";
      const info = unitHeaderContent(unit);
      if (titleEl) titleEl.textContent = info.title;
      if (aimEl) aimEl.textContent = info.aim;
      if (pathLinkEl) pathLinkEl.href = info.pathHref;
      if (sheetLinkEl) sheetLinkEl.href = info.sheetHref;
      if (missionEl) missionEl.hidden = unit !== "search" && unit !== "all";
    };
  }
}
function journal(id) {
  if (!Object.hasOwn(notes,id)) {
    content.innerHTML = intro(t(sections.notes),say("读一个问题，动手找证据，再翻看解释。","Start with a question. Gather evidence before revealing the explanation.")) +
      Object.entries(notes).map(([key,note])=>`<a class="entry" href="#note/${key}">${artwork(key)}
        <div><div class="eyebrow">${t(lesson(key).field)}</div><h2>${t(note.title)} →</h2>
        <p>${t(note.opening)}</p></div></a>`).join("");
    return;
  }
  const note = notes[id];
  content.innerHTML = `<article>
    <p class="noprint"><a href="#notes">← ${t(sections.notes)}</a>&#x3000;/&#x3000;${t(lesson(id).field)}</p>
    <h1>${t(note.title)}</h1><p><b>${t(note.opening)}</b></p>
    <p>${t(note.investigate)}${methodNote(subjectNote(id))}</p>
    <div class="buttons">${labLink(id)}
      <a class="link" href="#teach/${id}">${say("配套记录单","Worksheet")}</a>${editLink("note",id)}</div>
    <details class="question"><summary>${say("做完预测，再看解释","Reveal after making a prediction")}</summary><p>${t(note.reveal)}</p></details>
    <h2>${say("再追问一步","Go further")}</h2><p>${t(note.challenge)}${methodNote("socrates")}</p>
    ${note.practice?`<h2>${t(note.practice.title)}</h2>
      <p><code>${note.practice.formula}</code></p>
      <ol>${note.practice.steps.map(step=>`<li>${t(step)}</li>`).join("")}</ol>
      <div class="buttons"><a class="primary" href="universe.html?model=custom${en?"&lang=en":""}" target="_blank" rel="noopener">${say("打开自由公式","Open Custom formula")} ↗</a>
        ${editLink("note",id,say("记录预测与复验","Record predictions and checks"))}</div>`:""}
    ${id === "ant" ? `<a class="textlink" href="${labUrl("proof")}">${t(labs.proof.field)} →</a>` : ""}
    ${id === "maze" ? `<a class="textlink" href="${labUrl("maze",true)}">${say("第二课 · 走通就是最短吗？","Lesson 2 · Is the first path shortest?")} →</a>` : ""}
    <h2>${t(sections.concepts)}</h2>${tags(lesson(id).concepts)}
    <h2>${say("延伸阅读","Further reading")}</h2>
    <p class="muted">${say("以下原文需联网打开。","The original sources require a connection.")}</p>
    ${note.links.map(link=>`<a class="choice" href="${link[2]}" target="_blank" rel="noreferrer">${t(link)}<span>↗</span></a>`).join("")}
    </article>`;
}
const lessonIds = Object.keys(lessonBook);
const lesson = id => lessonBook[id];
const lessonUrl = id => id === "ring" ? labUrl("maze",true) : labUrl(id);
const worldPatterns=[
  ["primer","方格推演","First grid","从候选到聚落 · 5 号格选定树林后，12 号格还可以建几层？","From choices to a village · How tall can a house on plot 12 be when plot 5 is a grove?"],
  ["river","山巅一滴雨","Rain on the ridge","方格分流 · 24 号格收到的水会沿哪几条边流走？","Square grid · Which edges carry water out of cell 24?"],
  ["basin","雨过梯田","After the rain","六边形 · 雨停之后，还有多少水留在梯田？","Hexagons · How much water stays after the rain stops?"],
  ["estuary","河湾暮色","River at dusk","多边形 · 对照冲淤和画作，哪些河道仍有水流？","Polygons · Which channels still carry water at dusk?"],
  ["seedling","种子的旅程","One seed","方格传播 · 哪块地最先出现幼苗？","Square grid · Where will the first seedling appear?"],
  ["meadow","山地草甸","Upland meadow","六边形 · 停雨以后，哪一片草甸最先退化？","Hexagons · Which meadow recedes first after rain stops?"],
  ["woodland","林间四季","Woodland seasons","多边形 · 改变树冠的颜色会影响演替吗？","Polygons · Does changing the canopy color affect succession?"],
  ["hops","翻山还是绕行","Over or around?","方格 · 步数最少的路线，代价也最低吗？","Squares · Does the fewest steps mean the lowest cost?"],
  ["ford","雨后择路","After the rain","六角格 · 积水会让你改道吗？","Hexagons · Can pooled water change the best route?"],
  ["trail","山海行旅","Island passage","多边形 · 道路能连通两地吗？","Polygons · Can the roads connect two sites?"],
  ["knots","五站一网","Five stations","方格 · 哪条边会形成环？","Squares · Which link would make a cycle?"],
  ["strait","海峡两岸","Across the strait","六角格 · 架桥能连接几座岛？","Hexagons · How many islands can bridges connect?"],
  ["beacons","灯塔群岛","Beacon islands","多边形 · 共用一段路能节省多少？","Polygons · How much can shared roads save?"],
  ["slate","我的图纸","My blueprint","创作 · 用坐标、画笔和代价设计路网。","Create · Draw a network with coordinates, brushes and costs."],
  ["courtyard","巷口人家","A lane to every door","方格 · 给每座住宅留一条通往主路的巷子。","Squares · Give every house a path to a road."],
  ["hilltown","山坡上的街巷","Hillside streets","六角格 · 山坡上的两座房子为何高低不同？","Hexagons · Why do houses differ in height?"],
  ["tideway","潮湾新镇","Tidal town","多边形 · 水位改变，哪些地块还能建房？","Polygons · Which homes can still be built after rain?"],
  ["doorstep","巷口的容量","A busy crossroads","方格 · 为什么建材有余，仍有住户在等候？","Squares · Why are households waiting when materials remain?"],
  ["switchback","山城加层","Building uphill","六角格 · 同样的建材，先加层还是先建新房？","Hexagons · Add floors or start new houses?"],
  ["inlet","潮湾迁居","The changing bay","多边形 · 为潮湾写一条安置规则，与原方案对照。","Polygons · Write a priority rule and compare the results."],
  ["artery","巷道延伸","A new exit","方格 · 四条巷道中，哪一条会先成为出口？","Squares · Which of four lanes will become an exit first?"],
  ["recede","雨后回迁","After the rain","方格 · 出口的水深从 7 降至 5，住户能否回家？","Squares · Can people return when the exit depth falls from 7 to 5?"],
  ["cascade","山城雨季","Rain on the hillside","六边形 · 看雨水如何改变回家的路，查找撤离原因。","Hexagons · Trace a relocation to a flooded route."],
  ["causeway","潮湾选路","Routes by the bay","多边形 · 比较通行量与水深，拓路越多越好吗？","Polygons · Will more exits always house more people?"],
  ["levee","抬高出口","Raise the exit","方格 · 把出口垫高 6，水会流到哪里？","Squares · Where does water go if the exit is raised by six?"],
  ["ditch","开挖支渠","Dig a channel","方格 · 出口的水变浅了，支巷还能通行吗？","Squares · The exit dries out. Can people still pass through the lane?"],
  ["embank","路基与水流","Roads and runoff","方格 · 住户促成新路，新路怎样改变下一轮水流？","Squares · See a new exit change the next flow and later demand for roads."],
  ["ridge","山道分水","Hillside drainage","六边形 · 沿着 54 号新出口查找积水转移。","Hexagons · Where does runoff from exit 54 go?"],
  ["refuge","潮湾绕行","A way around","多边形 · 从未超限的出口反向搜索，寻找替代通道。","Polygons · Search back from open exits to trace an alternative route."],
  ["crossing","雨后巷口","After the rain","方格 · 排除积水和满载的巷道，逐格寻找出口。","Squares · Trace a route around flooded and full lanes."],
  ["junction","三户同行","Three together","方格 · 三户共用一条通道，哪条巷道还有余量？","Squares · Find a path with room for all three households."],
  ["terrace","山城分流","Hillside exits","六边形 · 道路不变，改换出口能多安置多少户？","Hexagons · Count the extra households served without new roads."],
  ["lagoon","海湾远路","The longer way","多边形 · 比较两步与三步的路线，核对每格余量。","Polygons · Check the capacity along a shorter and a longer route."],
  ["queue","先后之别","Who goes first?","方格 · 为一处住宅找到通道，全镇入住数一定增加吗？","Squares · Can a successful diversion leave fewer households housed?"],
  ["portfolio","山城调度","Hillside dispatch","六边形 · 拖动巷道节点，比较最短路和最低代价。","Hexagons · Drag a lane node. Compare fewest steps and lowest cost."],
  ["lights","海湾灯影","Bay lights","多边形 · 让通行量决定光带，比较三百轮的等候总量。","Polygons · Map traffic to light and compare waiting over 300 rounds."],
  ["drift","庭院迁居","Courtyard moves","方格 · 修改入住顺序，用两种颜色区分迁入和迁出。","Squares · Edit the priority and distinguish arrivals from departures."],
  ["harbor","潮湾聚落","Tidal village","多边形地貌 · 哪些地块与海岸相接？","Polygonal terrain · Which plots meet the sea?"],
  ["terraces","六角梯田","Hex terraces","高度 · 相邻梯田的高差有多大？","Height · How much do neighboring terraces differ in elevation?"],
  ["crossroads","方格街区","Square district","邻接 · 哪些地块可以相邻？","Adjacency · Which tiles can touch?"],
  ["triangle","奇环挑战","Odd cycle","图着色 · 三块地两两相邻，两种颜色够用吗？","Graph coloring · Can two colors cover three pairwise neighbors?"]
];
const patterns=[
  ["ant","兰顿蚂蚁","Langton’s ant",[
    ["deletions","九种单格删除","Nine single deletions","预测、复算并回放首次分岔","Predict and replay the first split"],
    ["pair","9 格与 8 格","9 vs 8 cells","只去掉 (3, 14) · Naskręcki","Remove (3, 14) · Naskręcki"],
    ["start18","18 格与全白","18 cells vs all white","比较双圈用时 · Naskręcki","Compare two-lap intervals · Naskręcki"],
    ["start741","741 格螺旋","741-cell spiral","测量每圈的增长 · Gundersen","Measure lap growth · Gundersen"],
    ["four","四步反例","Four-step counterexample","位置和朝向能决定下一步吗？","Do position and heading suffice?"],
    ["blank","全白棋盘","All-white boards","寻找 104 步高速公路","Look for the 104-step highway"]
  ]],
  ["life","生命游戏","Conway’s Life",[
    ["glider","滑翔机","Glider","平移周期 · 对照每四代的位移","Translation period · Compare every four generations"],
    ["travel","跨越边界的滑翔机","Glider across tiles","滑翔机何时首次进入指定区域？","When does the glider first reach the marked square?"],
    ["barrier","滑翔机与阈值","Glider threshold","同一起点，两条规则最先在哪一格产生分歧？","Same start, two rules. Which cell differs first?"],
    ["blinker","闪烁器","Blinker","数量不变，方向交替","An oscillator with a fixed population"],
    ["block","方块","Block","四个活格构成的静物","Four cells form a still life"],
    ["beacon","信标","Beacon","振荡周期与活格数","Oscillation period and population"],
    ["r","R 五连格","R-pentomino","从五个活格开始观察增长","Track growth from five live cells"],
    ["r-minus","R 五连格 · 减一格","R-pentomino · Remove one","删去 (0, 1) · 数量相等，位置也相同吗？","Remove (0, 1) · Equal counts, same cells?"],
    ["r-plus","R 五连格 · 加一格","R-pentomino · Add one","增添 (1, −1) · 比较两图的增长","Add (1, −1) · Compare population growth"],
    ["acorn","橡果","Acorn","七个活格的长程演化","Long-term evolution of seven cells"],
    ["empty","空白画布","Empty canvas","逐格搭建自己的图案","Build a pattern cell by cell"]
  ]],
  ["classics","经典与创作","Patterns & art",[
    ["lattice","星河花窗","Star lattice","活格数复原时，纹样也复原了吗？","Same count, same motif?"],
    ["ripples","双源波纹","Twin ripples","两列波相遇时，哪些位置先越过阈值？","Where do the overlapping waves first exceed the threshold?"],
    ["lwss","轻型飞船","Lightweight spaceship","四代后，飞船移动几格？","How far does it travel in four generations?"],
    ["collision","双滑翔机碰撞","Glider collision","对照第 14、15、24 代","Compare generations 14, 15 and 24"],
    ["pulsar","脉冲星","Pulsar","找出整个图案的最短周期","Find the shortest full period"],
    ["pentadecathlon","十五项全能","Pentadecathlon","第 3 代和第 15 代有何不同？","Compare generations 3 and 15"],
    ["diehard","顽强者","Diehard","第 129 代之后还剩几格？","What survives generation 129?"],
    ["ten-cell","十格增长","Ten-cell growth","每隔 288 代测量 · Callahan","Count every 288 generations · Callahan"],
    ["gosper","高斯帕滑翔机枪","Gosper glider gun","发射器复原时，全场也复原吗？","Does the whole grid repeat with the gun?"]
  ]],
  ["sierpinski","分形变化","Fractals",[
    ["pascal","杨辉三角","Pascal’s triangle","第 7 行 · 观察奇偶分布","Row 7 · Compare odd and even entries"],
    ["rule","规则 90","Rule 90","第 7 代 · 左右邻格异或","Generation 7 · Left XOR right"],
    ["chaos","混沌游戏 · 35%","Chaos game · 35%","种子 31415 · 初始 256 点","Seed 31415 · 256 initial points"],
    ["midpoint","中点法 · 50%","Midpoint · 50%","保持种子和点数，改变比例","Same seed and count, different ratio"]
  ]],
  ["world",...standalone.world,worldPatterns]
];
const patternTotal=patterns.reduce((sum,p)=>sum+p[3].length,0);
function patternLibrary(){
  const heading=say("构型库","Pattern library");
  document.title="OCC · "+heading;
  const filter=say("搜索名称、作者或研究问题","Search names, authors or questions");
  content.innerHTML=`<div class="head pattern-head">
    <a href="#demo">← ${t(sections.demo)}</a><h1>${heading}</h1>
    <input type="search" id="pattern-find" aria-label="${filter}" placeholder="${filter}">
    <output id="pattern-count" aria-live="polite">${patternTotal+say(" 项"," patterns")}</output></div>
    <div class="demos pattern-shelves">${patterns.map(([lab,zh,en,rows])=>`
      <section data-shelf="${lab}"><div class="pattern-head">${artwork(lab)}<h2>${say(zh,en)}</h2></div>
        ${rows.map(([key,a,b,c,d])=>`<a class="pattern-entry" href="${labUrl(lab==="classics"?"life":lab,false,true)}&preset=${key}">
          <strong>${say(a,b)}</strong><small>${say(c,d)}</small></a>`).join("")}
      </section>`).join("")}</div>
    <p id="pattern-empty" hidden>${say("没有匹配的构型。可试试“螺旋”或“周期”。","No matching patterns. Try “spiral” or “glider”.")}</p>
    <div class="pattern-meta"><a href="THIRD-PARTY-LIFE.txt" target="_blank" rel="noopener">${say("生命游戏构型与资料","Life patterns and references")} ↗</a>　<a href="THIRD-PARTY-ANT.txt" target="_blank" rel="noopener">${say("蚂蚁构型来源与许可","Ant data and licenses")} ↗</a></div>`;
  const find=document.getElementById("pattern-find");
  function update(){
    const normalize=s=>s.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    const tokens=normalize(find.value).trim().split(/\s+/);
    let count=0;
    for(const [lab,zh,en,rows] of patterns){
      const section=content.querySelector('[data-shelf="'+lab+'"]');
      const links=section.querySelectorAll(".pattern-entry");
      let matches=0;
      rows.forEach((row,i)=>{
        const text=normalize([zh,en,...row,lab==="classics"?"生命游戏 conway":"",lab==="life"?"life":""].join(" "));
        const show=tokens.every(token=>text.includes(token));
        links[i].hidden=!show;
        if(show)matches++;
      });
      section.hidden=!matches;
      count+=matches;
    }
    document.getElementById("pattern-count").textContent=count+say(" 项",count===1?" pattern":" patterns");
    document.getElementById("pattern-empty").hidden=count>0;
  }
  find.oninput=update;
}
function demonstrations(){
  const challenges=[
    ["ant","highway","为何没有形成高速公路？","Why no highway?"],
    ["life","glider","四代后，滑翔机在哪里？","Where is the glider after four generations?"],
    ["sierpinski","center","改变比例，中心还空吗？","Will the center stay empty?"]
  ];
  content.innerHTML=`<div class="head demo-head">
    <h1>${t(sections.demo)}</h1>
    <a class="pattern-open" href="#demo/patterns">${say("构型库","Pattern library")} <span>${patternTotal}</span> →</a>
  </div>
  <div class="cards demos">${[...lessonIds,...Object.keys(standalone)].map((id,index)=>`<a class="cover" href="${labUrl(id==="ring"?"maze":id,id==="ring",true)}${id==="rules"?"#live":""}">
    ${artwork(id,serialNo(index+1))}<div class="demo-card-foot"><h3>${t(standalone[id]??lesson(id).field)}</h3><span class="demo-cue">${say("演示","Demo")} →</span></div></a>`).join("")}</div>
  <details class="demo-extra">
    <summary>${say("展开高阶实验台、策略游戏与实验挑战","Advanced workbenches, strategy games & lab puzzles")}</summary>
    <div class="demo-extra-links">
      <a class="link" href="${labUrl("expedition")}">${say("知识闯关","Challenges")} ↗</a>
      <a class="link" href="universe.html${en?"?lang=en":""}">${say("多维场与着色器","Universe & shaders")} ↗</a>
      <a class="link" href="biosphere.html${en?"?lang=en":""}">${say("生态演化工作台","Living worlds")} ↗</a>
      <a class="link" href="biosphere.html?panel=watch${en?"&lang=en":""}">${say("研究台 · 找到反转","Investigate · Find a reversal")} ↗</a>
    </div>
    <div class="bench-tasks"><b>${say("策略游戏","Strategy games")}</b>${gameLinks()}</div>
    <div class="bench-tasks"><b>${say("实验挑战","Lab puzzles")}</b>
      ${challenges.map(([id,name,zh,eng])=>
      `<a href="${labUrl(id,false,true)}&challenge=${name}">${say(zh,eng)}</a>`).join("")}</div>
  </details>`;
}
const search = {text:"", filter:""};

function studyOrder(target) {
  const seen = new Set();
  function visit(key) {
    if(seen.has(key))return;
    for(const prerequisite of concepts[key][3])visit(prerequisite);
    seen.add(key);
  }
  visit(target);
  return [...seen];
}

const islandQuestions={
  grid:["greedy","按横竖距离最近的灯塔，会被礁石挡住吗？","Can a reef block the beacon with the shortest grid distance?"],
  graph:["bfs","哪些岛相邻？先画出起点能走的边。","Which islands are neighbours? Draw the edges from your starting point."],
  frontier:["bfs","占下一座岛，哪些岛刚刚进入搜索边界？","Which islands join the frontier when you claim one more island?"],
  bfs:["bfs","离起点两步的岛，最早什么时候可选？","When can you first claim an island two steps from home?"],
  dfs:["dfs","走到死路，下一步从哪个岔口继续？","At a dead end, which fork do you return to next?"]
};
const channelQuestions={
  grid:["从 A4 到 F4，横竖距离给出的步数够用吗？","From A4 to F4, can you get there in exactly the Manhattan distance?"],
  frontier:["目标相同，Dijkstra 和 A* 各展开多少格？","How many cells do Dijkstra and A* expand for the same destination?"],
  bfs:["BFS 找到的最少步路线也最省能量吗？","Does the fewest-step route found by BFS use the least energy?"]
};
const harborQuestions={
  local:["选一座炮塔，圈出它能打到的格子。哪些船会从它身边溜走？","Mark the cells one tower can reach. Which ships could slip past?"],
  change:["这一波派船、建塔后，下一波能用多少能量？","After you send ships and build a tower, how much energy will you have next wave?"],
  experiment:["敌船和炮塔都不变，只换瞄准顺序，还会漏掉同一艘船吗？","Keep the ships and towers. Change only target priority. Does the same ship get through?"],
  symmetry:["把两边的船队和炮塔左右对调，受损的一方也会交换吗？","Mirror the fleets and towers. Does the damage switch sides too?"]
};
const duelQuestions={
  state:["puzzle","只知道比分，能判断下一轮可以用哪些战术吗？","Can the score alone tell you which tactics are available next round?"],
  change:["puzzle","第四轮花掉三点电，末轮还能增援吗？","If you spend three energy in round four, can you still rush in the final round?"],
  example:["puzzle","找一局，眼前多赢一分，最后却少赢几分。","Can gaining a point now cost you more points later?"],
  seed:["strategy","保持策略和种子不变，再跑一遍，结果一样吗？","Run the same strategies with the same seed. Do the results match?"],
  sample:["strategy","只看第一场和看完整组比赛，结论一样吗？","Does the first match tell the same story as the full series?"],
  experiment:["strategy","只改分兵方式，比较两组比赛的结果。","Change only how you split your fleet. Compare the two series."],
  expectation:["strategy","平均净胜分较高的策略，每场都赢吗？","Does the strategy with the higher average margin win every match?"]
};
function conceptDrill(id){
  const {lab,steps}=conceptDrills[id];
  const island=islandQuestions[id];
  const channel=channelQuestions[id];
  const harbor=harborQuestions[id];
  const duel=duelQuestions[id];
  const topic=({point:"range",metric:"range",truthTable:"signal",xor:"signal",local:"life",neighborhood:"life",inverse:"signal",model:"life"})[id];
  const nextLab=topic?["oracle",(en?"&amp;":"?")+"lab="+topic,"黑箱研究所","Black Box Lab"]:
    ["lower","parity","induction","recursion","change"].includes(id)?["cargo","","货运排序赛","Cargo Sort"]:
    ["example","all","cases","proof"].includes(id)?["shipyard","#test","找一个反例","Find a counterexample"]:
    ["experiment","expectation","seed","sample","state","frontier","symmetry"].includes(id)?["shipyard","","算法工坊","Fleet Workshop"]:null;
  return `<section class="concept-drill" aria-labelledby="drill-title">
    <div class="drill-guide">
      <h2 id="drill-title">${say("五步演练","Five-step practice")}</h2>
      <p>${say("先写下预测，再另开实验对照。用纸笔补画实验中没有的情况。","Predict before opening the lab. Sketch extra cases on paper.")}</p>
      <a class="primary" href="${lessonUrl(lab)}" target="_blank" rel="noopener">${t(lesson(lab).field)} ↗</a>
      <p><a class="textlink" href="${labUrl("expedition")}#${id}" target="_blank" rel="noopener">${say("知识闯关 · ","Challenges · ")}${t(concepts[id])} ↗</a></p>
      ${nextLab?`<p><a class="textlink" href="${labUrl(nextLab[0])}${nextLab[1]}" target="_blank" rel="noopener">${say(nextLab[2],nextLab[3])} ↗</a></p>`:""}
      ${island?`<p><a class="textlink" href="${labUrl("territory")}${en?"&amp;":"?"}strategy=${island[0]}" target="_blank" rel="noopener">${say("算法占岛","Island Race")} ↗</a><br>${say(island[1],island[2])}</p>`:""}
      ${channel?`<p><a class="textlink" href="${labUrl("channels")}" target="_blank" rel="noopener">${say("航道争夺战","Channel Race")} ↗</a><br>${t(channel)}</p>`:""}
      ${harbor?`<p><a class="textlink" href="${labUrl("harbor")}" target="_blank" rel="noopener">${say("双港塔防","Twin Harbors")} ↗</a><br>${t(harbor)}</p>`:""}
      ${duel?`<p><a class="textlink" href="${labUrl("tidal-duel")}#${duel[0]}" target="_blank" rel="noopener">${say("潮汐对决","Tidal Duel")} ↗</a><br>${say(duel[1],duel[2])}</p>`:""}
      <p>${editLink("concept",id,say("编辑空白演练稿","Edit a blank copy"))}</p>
    </div>
    <div class="inquiry" data-inquiry="concept-${id}" data-concept-practice="${id}">
      ${steps.map((question,i)=>`<details class="phase"${i===0?" open":""}>
        <summary><b>${serialNo(i+1)}</b>${t(conceptPhases[i].title)}</summary>
        <p>${t(question)}</p>
        <label>${t(conceptPhases[i].cue)}<textarea rows="2" maxlength="600" data-response="${i}"></textarea></label>
      </details>`).join("")}
      <div class="buttons"><button data-save-draft>${say("下载演练记录 MD","Save practice as MD")}</button>
        <small>${say("刷新前请下载，勿填个人信息。","Download before refreshing. Omit personal details.")}</small></div>
    </div></section>`;
}

function study(target) {
  const order = studyOrder(target);
  const tasks = lessonIds.filter(key=>lesson(key).concepts.includes(target));
  content.innerHTML = `<div class="intro"><a class="textlink" href="#concepts/${target}">← ${t(sections.concepts)}</a>
    <h1>${say("学懂","Learn ")}${t(concepts[target])}</h1></div>
    ${conceptDrill(target)}
    <div class="intro"><h2>${say("先修路线","Prerequisite sequence")}</h2>
    <p>${say("从上往下读。每个概念只出现一次，箭头标出它直接用到的知识。","Read from the top. Each concept appears once. Arrows mark its direct prerequisites.")}</p></div>
    <ol class="ladder">${order.map((key,i)=>{
      const c=concepts[key];
      return `<li data-concept="${key}">
        <span class="step-number">${i+1}</span>
        <div><h2><a href="#concepts/${key}">${t(c)}</a></h2>
          <span class="formula">${c[2]}</span> ${editLink("concept",key)}
          ${c[3].length?`<small>← ${c[3].map(dep=>t(concepts[dep])).join(" · ")}</small>`:""}
        </div>
        <div><p>${c[en?5:4]}</p><small>${t(conceptExamples[key])}</small></div></li>`;
    }).join("")}</ol>
    <div class="head"><h2>${say("动手验证","Try it in a lab")}</h2></div>
    ${tasks.map(key=>`<section class="study-task"><div><h3>${t(lesson(key).title)}</h3>
       <p>${t(checkpoints[key].evidence)}</p></div>
       <a class="primary" href="${lessonUrl(key)}" target="_blank" rel="noopener">${say("进入实验","Open lab")} ↗</a></section>`).join("")}`;
  wireInquiries();
}

function knowledge(id) {
  const area = document.querySelector(".mapping");
  if (!area) {
    content.innerHTML = intro(t(sections.concepts), say("用中文、英文或符号查概念，再沿先修关系找到合适的实验。","Search by name or symbol. Follow prerequisites and find a lesson.")) +
      `<div class="mapping"><div>
        <div class="filters">
          <input id="query" type="search" placeholder="${say("反例、BFS、∀…","Parity, DFS, ∀…")}" aria-label="${say("搜索概念","Search concepts")}">
          <select id="filter" aria-label="${say("筛选实验","Choose a lab")}">
            <option value="">${say("全部实验","All labs")}</option>
            ${lessonIds.map(key=>`<option value="${key}">${t(lesson(key).field)}</option>`).join("")}
          </select>
        </div>
        <div class="pool"></div>
      </div><section class="panel" aria-live="polite"></section></div>`;
  }
  const query = document.querySelector("#query");
  const filter = document.querySelector("#filter");
  const pool = document.querySelector(".pool");
  const panel = document.querySelector(".panel");
  query.value = search.text;
  filter.value = search.filter;
  function results() {
    const term = search.text.trim().toLowerCase();
    return conceptIds.filter(key => (!search.filter || lesson(search.filter).concepts.includes(key)) &&
      concepts[key].slice(0,3).join(" ").toLowerCase().includes(term));
  }
  function update(selected) {
    const found = results();
    const current = found.includes(selected) ? selected : found[0];
    id = current || "";
    pool.innerHTML = found.map(key=>`<a href="#concepts/${key}" class="choice" aria-current="${key === current}">
      <span>${t(concepts[key])}<small>${concepts[key][Number(!en)]}</small></span>
      <span class="formula">${concepts[key][2]}</span></a>`).join("");
    if (!current) {
      panel.innerHTML = `<p>${say("没有匹配的概念，换一个词或取消筛选。","No results. Try a different term or clear the filters.")}</p>
        <button id="reset">${say("清除筛选","Clear filters")}</button>`;
      document.querySelector("#reset").onclick = () => { query.value = ""; filter.value = ""; changed(); query.focus(); };
      return;
    }
    const c = concepts[current];
    const next = conceptIds.filter(key=>concepts[key][3].includes(current));
    const relevant = lessonIds.filter(key=>lesson(key).concepts.includes(current));
    panel.innerHTML = `<div class="eyebrow">${c[Number(!en)]}</div>
      <h2>${t(c)}</h2><div class="formula">${c[2]}</div><p>${c[en?5:4]}</p>
      <p><b>${say("试一试","Try it")}&#x3000;</b>${t(conceptExamples[current])}</p>
      <a class="primary study-link" href="#study/${current}">${say("五步演练与先修路线","Five-step practice and prerequisites")} →</a>
      <div>${editLink("concept",current)}</div><h3>${say("先理解","Prerequisites")}</h3>
      ${c[3].length ? tags(c[3]) : say("可从这里开始。","Start here.")}
      ${next.length ? `<h3>${say("接着学","Next concepts")}</h3>${tags(next)}` : ""}
      <h3>${t(sections.methods)}</h3>${methodTags(methodsFor(current))}
      <h3>${say("在哪一课用","In the classroom")}</h3>
      ${relevant.map(key=>`<a class="row" href="${lessonUrl(key)}">${t(lesson(key).title)} <span>↗</span></a>`).join("")}
      <div class="buttons">${relevant.filter(key=>Object.hasOwn(notes,key)).map(key=>
        `<a class="textlink" href="#note/${key}">${t(lesson(key).field)} · ${t(sections.notes)}</a>`).join("")}</div>`;
  }
  function changed() {
    search.text = query.value;
    search.filter = filter.value;
    update(id);
    history.replaceState(null,"",id ? "#concepts/" + id : "#concepts");
    pool.scrollTop = 0;
  }
  query.oninput = changed;
  filter.onchange = changed;
  if (id && !results().includes(id)) {
    query.value = search.text = "";
    filter.value = search.filter = "";
  }
  update(id);
  const active = pool.querySelector('[aria-current="true"]');
  if (active && pool.scrollHeight > pool.clientHeight) pool.scrollTop = active.offsetTop - pool.offsetTop;
}
const noteFor = id => id === "ring" ? "maze" : id === "proof" ? "ant" : id;
const answers = new Map();
const drafts = new Map();
function inquiryPanel(id,previous){
  const page=occMaterial.inquiry(id,en);
  return `<div class="inquiry noprint" data-inquiry="${id}">
    ${page.steps.map((step,i)=>`<details class="phase"${i===0?" open":""}>
      <summary><b>${serialNo(i+1)}</b>${step.name}</summary>
      ${!i&&previous?`<aside class="recall" data-recall="${previous}" hidden>
        <strong>${page.unit?say("上一单元的笔记","Your previous unit notes"):say("上一课的修订","Your earlier revision")}</strong>
        <p></p>${say("换到这道题，哪条前提仍然成立？","Which assumption still holds here?")}
      </aside>`:""}
      <p>${step.question}${i===0?methodNote("polya"):i===2?methodNote("socrates"):""}</p>
      ${i===1&&page.hint?`<details><summary>${say("从一个简单的例子入手","Start with a simple example")}</summary><p>${page.hint}</p></details>`:""}
      ${page.unit?"":`<label>${step.cue}<textarea rows="2" maxlength="600" data-response="${i}"></textarea></label>`}
      ${!page.unit&&i===3?growthButton(id):""}
    </details>`).join("")}
    <div class="buttons">
      ${page.unit?"":`<button data-save-draft>${say("下载探究记录 MD","Save my work as MD")}</button>`}
      <button data-print-inquiry>${say("打印空白探究单","Print blank inquiry")}</button>
      ${editLink("inquiry",id,say("编辑空白稿","Edit blank copy"))}
      ${page.unit?"":`<small>${say("刷新前请下载，勿填个人信息。","Download before refreshing. Omit personal details.")}</small>`}
    </div></div>`;
}
function wireInquiries(){
  const recalls=new Map();
  function recall(id,value){
    const box=recalls.get(id);
    if(!box)return;
    const index=Object.hasOwn(zomeInquiry,id)?0:3;
    const saved=value?.trim()?null:recentReflection(id,index);
    box.hidden=!value?.trim()&&!saved;
    box.querySelector("p").textContent=saved?saved.lines[index]:value??"";
    const stamp=box.querySelector("small")??box.appendChild(document.createElement("small"));
    stamp.textContent=saved?say("　成长记录 · ","　Reflection · ")+new Date(saved.date).toLocaleString(en?"en":"zh-CN"):"";
  }
  for(const box of content.querySelectorAll("[data-recall]")){
    const id=box.dataset.recall;
    recalls.set(id,box);
    recall(id,Object.hasOwn(zomeInquiry,id)?zgNotes[Number(id)-1]:drafts.get(id)?.[3]);
  }
  for(const panel of content.querySelectorAll("[data-inquiry]")){
    const id=panel.dataset.inquiry;
    const concept=panel.dataset.conceptPractice;
    if(!concept)panel.querySelector("[data-print-inquiry]").onclick=()=>printInquiry(id);
    const save=panel.querySelector("[data-save-draft]");
    if(!save)continue;
    const entries=drafts.get(id)??[];
    for(const input of panel.querySelectorAll("[data-response]")){
      const i=Number(input.dataset.response);
      input.value=entries[i]??"";
      if(input.value)input.closest("details").open=true;
      input.oninput=()=>{
        entries[i]=input.value;
        drafts.set(id,entries);
        if(!concept&&i===3)recall(id,input.value);
      };
    }
    save.onclick=()=>zgDownload("OCC-"+id+"-"+(en?"en":"zh")+".md","text/markdown;charset=utf-8",
      occMaterial.make(concept?"concept":"inquiry",concept??id,en,false,entries));
  }
}
function learningPath(key){
  const active = Object.hasOwn(paths,key) ? key : "materials";
  const path = paths[active];
  content.innerHTML = intro(t(sections.path),t(path.aim)) +
    `<div class="tabs">${Object.entries(paths).map(([id,p])=>
      `<a href="#path/${id}" ${active===id?'aria-current="page"':""}>${t(p.title)}</a>`).join("")}</div>
     ${active==="zome"?`<a class="textlink" href="#zome">${say("打开全部 25 单元搭建手册","Browse all 25 units")} →</a>`:""}
     <div class="transfer-launch"><b>${say("迁移挑战","Transfer challenge")}</b>
       <a class="textlink" href="#transfer/${active}">${t(transfers[active].title)} →</a></div>
     <p class="path-progress" id="progress" aria-live="polite"></p>`+
    path.steps.map((id,i)=>{
      const sheet=lesson(id), quiz=checkpoints[id];
      return `<section class="trail" id="trail-${id}">
        <div><div class="eyebrow">0${i+1} / ${t(sheet.field)} · ${sheet.time}${say(" 分钟"," min")}</div>
        ${artwork(noteFor(id))}
        <h3>${say("先修概念","Concepts to review")}</h3>${tags(quiz.before)}</div>
        <div><h2>${t(sheet.title)}</h2><p>${occMaterial.inquiry(id,en).problem}${methodNote(subjectNote(id))}</p>
        ${inquiryPanel(id,path.steps[i-1])}
        <div class="buttons"><a class="primary" href="${lessonUrl(id)}" target="_blank" rel="noopener">${say("打开实验","Open lab")} ↗</a>
        ${id==="maze"?missionLink()+missionSheet():""}
        ${id==="rules"?`<a class="link" href="#investigation/rules">${say("从图案反推规则","Inferring a rule from its pattern")} →</a>`:""}
        <a class="link" href="#note/${noteFor(id)}">${t(sections.notes)}</a>
        <a class="link" href="#teach/${id}">${say("记录单","Worksheet")}</a></div>
        <h3>${say("交给同伴的证据","Evidence for a partner")}</h3><p>${t(quiz.evidence)}</p>
        <fieldset><legend>${say("换一题自查","Check your understanding")}</legend>
        <p>${t(quiz.question)}</p>${editLink("checkpoint",id)}
        <div class="buttons">${quiz.options.map((pair,j)=>`<button type="button" data-lesson="${id}" data-answer="${j}">${t(pair)}</button>`).join("")}</div>
        <p role="status" class="feedback" id="feedback-${id}"></p>
        <details class="reason" id="reason-${id}" hidden>
          <summary>${say("核对推理","Check the reasoning")}</summary>
          <p>${t(quiz.why)}</p>
          ${id==="maze"?`<p>${say("换到规则 90，单个黑格从原点出发。第 n 行能有黑格落在与 n 奇偶性不同的位置吗？","In Rule 90 start with one black cell at zero. Could a black cell in row n have a position of opposite parity to n?")}</p>
            <a class="textlink" href="#path/proof/rules">${t(labs.rules.title)} →</a>`:""}
        </details></fieldset></div>
        </section>`;
    }).join("");
  function refresh(){
    const score=path.steps.filter(id=>answers.get(id)===checkpoints[id].correct).length;
    document.getElementById("progress").textContent=say(
      `本页自查通过 ${score} / ${path.steps.length} 题 · 进度保留到刷新前。实验会在新标签页打开。`,
      `${score} / ${path.steps.length} checks correct until refresh. Labs open in a new tab.`);
    for(const btn of content.querySelectorAll("button[data-answer]")){
      btn.setAttribute("aria-pressed",String(answers.get(btn.dataset.lesson)===Number(btn.dataset.answer)));
    }
    for(const id of path.steps){
      if(!answers.has(id))continue;
      const quiz=checkpoints[id], ok=answers.get(id)===quiz.correct;
      document.getElementById("feedback-"+id).textContent=(ok?say("选对了。再想一步，","Correct. Go further. "):say("再试试。","Try again. "))+t(quiz.ask[answers.get(id)]);
      document.getElementById("reason-"+id).hidden=false;
    }
  }
  for(const btn of content.querySelectorAll("button[data-answer]")){
    btn.onclick=()=>{
      document.getElementById("reason-"+btn.dataset.lesson).open=false;
      answers.set(btn.dataset.lesson,Number(btn.dataset.answer));
      refresh();
    };
  }
  wireInquiries();
  wireGrowth();
  refresh();
}
const printEdition="0.30.0";
function printHeader(role,subject,meta){
  return `<div class="paper-head printOnly">
    <b><svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#155b59" d="M0 0h15v15H0zM17 17h15v15H17z"/><path fill="#a23924" d="M17 0h15L17 15zM0 17h15L0 32z"/></svg>OCC</b>
    <strong>${role}</strong><span>${subject}</span><span>${meta}</span>
  </div>`;
}
function printFooter(number,source=""){
  return `<div class="folio printOnly"><span>OCC contributors · CC BY 4.0</span>
    <span>${source}</span><span>v${printEdition} · ${en?"EN":"ZH"}</span><b>${number}</b></div>`;
}
function printLines(count){
  return `<div class="ruling printOnly" aria-hidden="true">${"<i></i>".repeat(count)}</div>`;
}
function printInquiry(id){
  const page=occMaterial.inquiry(id,en);
  const n=page.unit?lessonIds.length+Number(id):lessonIds.indexOf(id)+1;
  const code=page.unit?"ZG-"+serialNo(Number(id)):say("第 "+n+" 课","Lesson "+n);
  const paper=document.createElement("section");
  paper.className="worksheet inquiry-print";
  paper.innerHTML=printHeader(say("探究单","Inquiry"),page.unit?t(zomeTopics[Number(id)-1]):t(lesson(id).field),code)+
    `<div class="sheet-title"><h2>${page.title}</h2><span>${say("组别","Group")}</span></div>
    <p class="problem">${page.problem}</p>`+
    page.steps.map((step,i)=>`<div class="step"><h3><b>${serialNo(i+1)}</b>${step.name}&#x3000;<small>${step.cue}</small></h3>
      <p>${step.question}</p><div class="space${i>1?" check":""}">${printLines(i>1?3:2)}</div></div>`).join("")+
    printFooter(serialNo(n)+" / "+(lessonIds.length+zomeUnits.length));
  document.body.append(paper);
  window.addEventListener("afterprint",()=>paper.remove(),{once:true});
  window.print();
}
function ruleInvestigation(){
  const cells=bits=>`<span class="five-cells">${Array.from(bits,v=>`<i>${v}</i>`).join("")}</span>`;
  const line=(n,bits)=>`<div>n = ${n} ${cells(bits)}</div>`;
  const stage=(n,name,prompt,work)=>`<div class="step"><h3><b>${serialNo(n)}</b>${name}</h3><p>${prompt}</p>${work}</div>`;
  const ruled=n=>`<div class="space">${printLines(n)}</div>`;
  content.innerHTML=`<section class="worksheet transfer-paper infer-paper">
    <div class="buttons noprint"><a href="#teach/rules">← ${t(labs.rules.field)}</a>
      <a class="primary" href="${labUrl("rules")}#identify" target="_blank" rel="noopener">${say("设计补充实验","Design a second trial")} ↗</a>
      <button id="print-rule">${say("打印探究单","Print worksheet")}</button>
      ${editLink("investigation","rules",say("编辑并运行代码","Edit and run the code"))}</div>
    ${printHeader(say("拓展探究","Investigation"),t(labs.rules.field),"R09")}
    <div class="sheet-title"><h2>${say("从图案反推规则","Inferring a rule from its pattern")}</h2><span>${say("组别","Group")}</span></div>
    <p class="problem">${say("每一格由上一行的左、中、右三格决定。黑格记为 1，白格记为 0，所有格同时更新。假如不知道规则编号，怎样根据图案还原这张表？",
      "Each cell depends on the three cells above it, left to right. All cells update together. Black is 1 and white is 0. Can you recover the rule table from the pattern?")}${methodNote("cases")}</p>
    ${stage(1,say("读出三格输入","Read the triples"),say(
      "每行显示 x＝−2 至 2，图外均为白格。先看第 0 行到第 1 行，再看第 1 行到第 2 行。把已知输出填入右表，未知项留空。",
      "Rows show x = −2 through 2. Outside cells are white. Read row 0 to row 1, then row 1 to row 2. Fill in known outputs. Leave unknowns blank."),
      `<div class="infer-pair"><div>${line(0,"00100")}${line(1,"01010")}${line(2,"10001")}</div>
        <div class="rule-blanks">${Array.from({length:8},(_,i)=>`<div>${transferBits("proof",7-i)} → <i></i></div>`).join("")}</div></div>`)}
    ${stage(2,say("计算候选数","Count possible rules"),say(
      "从 256 条规则开始。观察一次更新后还剩多少条？再观察一次呢？每个未知输出都能独立取 0 或 1。",
      "Start with 256 rules. How many remain after one update? After two? Each unknown output can be either 0 or 1."),
      `<table><thead><tr><th>${say("更新次数","Updates")}</th><th>${say("已知项数","Known")}</th><th>${say("未知项数","Unknown")}</th><th>${say("候选规则数","Rules left")}</th></tr></thead>
      <tbody>${[1,2].map(n=>`<tr><th>${n}</th><td></td><td></td><td></td></tr>`).join("")}</tbody></table>`)}
    ${stage(3,say("设计补充实验","Design a second trial"),say(
      "只改变初始行的中间三格。请同伴用原规则给出下一行，或在实验页查看。哪种排列能一次补齐未知项？",
      "Change only the middle three starting cells. Ask a partner for the next row under the same rule or use the lab. Which start settles all unknowns in one update?"),
      `<div class="infer-pair">${line(0,"0   0")}${line(1,"     ")}</div>${ruled(1)}`)}
    ${stage(4,say("为什么需要改变初态？","Why change the start?"),say(
      "回到单点初态。已知输入中，哪些会产生黑格？比较黑格横坐标与行号的奇偶性，说明哪些输入以后也不会出现。",
      "Return to the single black cell. Which known inputs produce black? Compare the parities of x and the row number. Which inputs can never occur? Explain.")+methodNote("induction"),ruled(3))}
    ${printFooter("01 / 01")}</section>`;
  document.getElementById("print-rule").onclick=()=>window.print();
}
function missionSteps() {
  const headings = [
    say("边长","Grid"),say("算法","Algorithm"),say("步数","Steps"),say("代价","Cost"),
    say("展开格","Expanded"),say("代价 ÷ 倍数","Cost ÷ scale")
  ];
  const rows = [["9×9","BFS"],["9×9","DFS"],["9×9","Dijkstra"],["9×9","A*"],["27×27",""],["45×45",""]];
  const table = `<table class="studentOnly"><thead><tr>${headings.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(([label,choice])=>`<tr><th scope="row">${label}</th><td>${choice}</td><td></td><td></td><td></td><td></td></tr>`).join("")}</tbody></table>`;
  return labs.maze.mission.steps.map(([heading,prompt],i)=>
    `<div class="step"><h3><b>${serialNo(i+1)}</b> ${t(heading)}</h3><p>${t(prompt)}</p>
      ${i===3?table:`<div class="space">${printLines(i===4?2:1)}</div>`}</div>`).join("");
}
function sheets(key,mission=false) {
  const id = lessonIds.includes(key) ? key : "maze";
  const item = lesson(id);
  const note = noteFor(id);
  const reference = mission ? guide?.maze.mission : guide?.[id];
  content.innerHTML = intro(t(sections.teach),reference ? say(
    "选一课，先发学生记录单。打印教师版时会加上参考答案和讨论要点。","Choose a lesson. Hand out the student sheet first. The teacher copy adds answers and discussion prompts.") :
    say("先写下预测，再进入实验。用测量结果说明你的想法有没有改变。","Write your prediction before opening the lab. Use your measurements to explain whether you changed your mind.")) +
    `<div class="tabs">${lessonIds.map(k=>`<a href="#teach/${k}" ${k===id?'aria-current="page"':""}>${t(lesson(k).field)}</a>`).join("")}</div>
    <section class="worksheet${mission?" transfer-paper infer-paper":""}" data-lesson-id="${id}">
      <div class="buttons noprint">
        <button class="primary" id="student">${say("打印学生记录单","Print student sheet")}</button>
        ${mission?missionLink()+`<a class="link" href="#teach/maze">${say("返回基础记录单","Basic worksheet")}</a>`:
          editLink("lesson",id)+editLink("inquiry",id,say("四步探究单","Inquiry sheet"))}
        ${id==="maze"&&!mission?missionSheet():""}
        ${reference ? `<a class="link" href="#pilot">${say("试教记录","Pilot log")}</a><button id="teacher">${say("打印教师版","Print teacher copy")}</button>` : ""}
        ${mission?"":`<a class="textlink" href="${lessonUrl(id)}">${say("进入实验","Open lab")} ↗</a>`}
        <a class="textlink" href="#note/${note}">${t(sections.notes)}</a>
        ${id==="proof" ? '<a class="textlink" href="Ant.lean">Ant.lean</a>' : ""}
        ${id==="rules"?`<a class="textlink" href="#investigation/rules">${say("拓展探究单","Investigation")} →</a>`:""}
      </div>
      <div class="sheethead row noprint"><span>OCC&#x3000;/&#x3000;${serialNo(lessonIds.indexOf(id)+1)}&#x3000;${t(item.field)}&#x3000;·&#x3000;${item.time}${say(" 分钟"," min")}</span>
        <span class="studentOnly">${say("学生记录单","Student worksheet")}</span><span class="teacherOnly">${say("教师参考","Teacher copy")}</span></div>
      ${printHeader(`<span class="studentOnly">${say("学生记录单","Student worksheet")}</span><span class="teacherOnly">${say("教师参考","Teacher copy")}</span>`,t(item.field),item.time+say(" 分钟"," min"))}
      <div class="sheet-title"><h2>${t(mission?item.mission.title:item.title)}</h2><span class="printOnly studentOnly">${say("组别","Group")}</span></div>
      ${mission?missionSteps():[["task","预测","Predict"],["paper","纸笔推演","On paper"],
      ["check","解释","Explain"],["transfer","换个条件","Vary a condition"]].map(
        ([name,zh,eng],i)=>`<div class="step stage-${name}"><h3><b>${serialNo(i+1)}</b> ${say(zh,eng)}</h3><p>${t(item[name])}${name==="paper"?methodNote("polya"):name==="check"?methodNote("socrates"):""}</p>
          <div class="space ${name}">${name==="paper"?paperSpace(id,en):printLines(name==="check"?3:2)}</div></div>`).join("")}
      ${reference ? `<details><summary>${say("参考答案与讨论要点","Answers and discussion points")}</summary>
        <p>${t(reference.answer)}</p><h3>${say("迁移与追问","Extension and follow-up")}</h3>
        <p>${t(reference.debrief)}</p><h3>${say("观察记录","Observations")}</h3>
        <p class="noprint">${say("记下需要额外提示的步骤和一条匿名解释。换条件后，学生能举出支持理由或反例吗？","Note one step that needed prompting and one anonymous explanation. Can students justify their answer or find a counterexample when the conditions change?")}</p>
        ${printLines(5)}
        ${tags(item.concepts)}</details>` : ""}
      ${mission?`<div class="buttons noprint">${missionLink(true)}</div>`:""}
      ${printFooter(serialNo(lessonIds.indexOf(id)+1)+" / "+serialNo(lessonIds.length))}
    </section>`;
  const student = document.getElementById("student");
  if (!reference) {
    student.onclick = () => window.print();
    return;
  }
  const details = content.querySelector(".worksheet details");
  function printSheet(teacher) {
    const wasOpen = details.open;
    details.open = teacher;
    document.body.classList.toggle("teacher",teacher);
    window.addEventListener("afterprint",()=>{
      document.body.classList.remove("teacher");
      details.open = wasOpen;
    },{once:true});
    window.print();
  }
  student.onclick = () => printSheet(false);
  document.getElementById("teacher").onclick = () => printSheet(true);
}

function render() {
  const [route,key,focus] = location.hash.slice(1).split("/");
  const investigation=route==="investigation"&&(key==="rules"||key==="maze");
  const section = (investigation || route==="pilot" && guide) ? "teach" : route === "transfer" ? "path" : route === "note" ? "notes" : route === "study" ? "concepts" : Object.hasOwn(sections,route) ? route : "labs";
  const sameIndex = section === "concepts" && content.querySelector(".mapping");
  document.documentElement.lang = en ? "en" : "zh-CN";
  document.title = "OCC · " + t(sections[section]);
  document.querySelector("#brand").textContent = say("开放计算思维课堂","Open Computational Classroom");
  document.querySelector("#status").textContent = say("离线可用　·　无需账号","Works offline　·　No account needed");
  language.textContent = say("English","简体中文");
  applyHomeDisplay();
  syncDisplayButtons();
  const navEl = document.querySelector("nav");
  navEl.innerHTML = primaryNav.map(k=>
    `<a href="#${k}" ${k===section?'aria-current="page"':""}>${t(sections[k])}</a>`).join("") +
    `<span class="nav-more" data-active="${toolNav.includes(section)||route==="pilot"}"><button type="button" id="nav-tools-btn" class="nav-more-btn" aria-expanded="false">${say("工具箱","Tools")} ▾</button><div id="nav-tools-drop" class="nav-drop" hidden>${
      toolNav.map(k=>`<a href="#${k}" ${k===section?'aria-current="page"':""}>${t(sections[k])}</a>`).join("") +
      (guide ? `<a href="#pilot" ${route==="pilot"?'aria-current="page"':""}>${say("试教说明","Pilot guide")}</a>` : "") +
      editLink("demo","geometry",say("编辑器","Editor"))
    }</div></span>`;
  const toolsBtn = document.getElementById?.("nav-tools-btn");
  const toolsDrop = document.getElementById?.("nav-tools-drop");
  if (toolsBtn && toolsDrop) {
    toolsBtn.onclick = e => {
      e?.stopPropagation?.();
      const open = Boolean(toolsDrop.hidden);
      toolsDrop.hidden = !open;
      toolsBtn.setAttribute?.("aria-expanded", String(open));
    };
  }
  if (route === "convention") conventionLab.show();
  else if (route === "evidence") evidenceLab.show();
  else if (route === "pilot" && guide) pilotLog.show();
  else if (route === "study" && Object.hasOwn(concepts,key)) study(key);
  else if (section === "concepts") knowledge(Object.hasOwn(concepts,key) ? key : "");
  else if (route === "transfer") transferView(key);
  else if (section === "path") learningPath(key);
  else if (section === "methods") reference(key);
  else if (section === "growth") growthPage();
  else if (section === "zome") zomeReader(key);
  else if (section === "notes") journal(route === "note" ? key : "");
  else if (section === "demo" && key === "patterns") patternLibrary();
  else if (section === "demo") demonstrations();
  else if (investigation && key==="rules") ruleInvestigation();
  else if (section === "teach") sheets(key,investigation);
  else home();
  if(route==="path" && paths[key]?.steps?.includes(focus)){
    document.getElementById("trail-"+focus).scrollIntoView();
  }else if (!sameIndex || route === "study") window.scrollTo(0,0);
}
if (stageToggle) {
  stageToggle.onclick = () => {
    projectorOn = !projectorOn;
    writePref("occ-projector", projectorOn ? "on" : "off");
    applyHomeDisplay();
    syncDisplayButtons();
  };
}
if (themeToggle) {
  themeToggle.onclick = () => {
    themePref = themePref === "auto" ? "light" : themePref === "light" ? "dark" : "auto";
    writePref("occ-theme", themePref);
    applyHomeDisplay();
    syncDisplayButtons();
  };
}
language.onclick = () => {
  en = !en;
  const url = new URL(location.href);
  if (en) url.searchParams.set("lang","en");
  else url.searchParams.delete("lang");
  try { history.replaceState(null,"",url); }
  catch { /* Local file origins can restrict changes to the query string. */ }
  if (content.querySelector(".mapping")) content.replaceChildren();
  render();
};
document.addEventListener?.("click", e => {
  const drop = document.getElementById?.("nav-tools-drop");
  const btn = document.getElementById?.("nav-tools-btn");
  if (drop && !drop.hidden && !drop.contains?.(e.target) && !btn?.contains?.(e.target)) {
    drop.hidden = true;
    btn?.setAttribute?.("aria-expanded", "false");
  }
});
window.addEventListener("hashchange",render);
render();
