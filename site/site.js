"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const en = new URLSearchParams(location.search).get("lang") === "en";
  if (en) {
    document.documentElement.lang = "en";
    document.title = "OCC · Open Computational Classroom";
    document.querySelectorAll("[data-en]").forEach(node => { node.textContent = node.dataset.en; });
    $("language").textContent = "中文";
    $("language").lang = "zh-CN";
    for (const a of document.links) {
      if (a.getAttribute("href").startsWith("classroom/")) {
        const url = new URL(a.href);
        url.searchParams.set("lang","en");
        a.href = url.href;
      } else if (/\/(PILOT|STORY)\.md$/.test(a.pathname)) {
        a.hash = "english";
      }
    }
  }
  $("language").onclick = () => {
    const url = new URL(location.href);
    if (en) url.searchParams.delete("lang");
    else url.searchParams.set("lang","en");
    location.assign(url.href);
  };

  const symbols = ["●","▲","■","✦"];
  const names = en ? ["North","East","South","West"] : ["北","东","南","西"];
  const seeds = Array.from(document.querySelectorAll("[data-seed]"));
  const trials = new Map(seeds.map(button => {
    const seed = Number(button.dataset.seed);
    return [seed, occConvention.compare({...occConvention.initial(),seed})];
  }));
  let seed = 0, target = 0, swapped = false;
  const directions = names.map((name, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = en ? name[0] : name;
    button.setAttribute("aria-label",name);
    button.onclick = () => { target = i; render(); };
    $("directions").append(button);
    return button;
  });
  function render() {
    const trial = trials.get(seed);
    const sender = trial.history[trial.options.generations];
    const reader = swapped ? trial.other : sender;
    const message = sender.send[target];
    const guess = reader.read[message];
    $("hits").textContent = String(4 * (swapped ? trial.swap : sender.pair));
    $("glyph").textContent = symbols[message];
    $("from").style.setProperty("--angle", target * 90 + "deg");
    $("to").style.setProperty("--angle", guess * 90 + "deg");
    $("meaning").textContent = en
      ? names[target] + " sent as " + symbols[message] + " · read as " + names[guess]
      : "想说「" + names[target] + "」，发出 " + symbols[message] + "，听成「" + names[guess] + "」";
    $("swap").textContent = swapped ? (en ? "Original pair" : "换回原搭档") : (en ? "Swap listener" : "换个收信人");
    seeds.forEach(b => b.setAttribute("aria-pressed",String(Number(b.dataset.seed) === seed)));
    directions.forEach((b,i) => b.setAttribute("aria-pressed",String(i === target)));
  }
  for (const button of seeds) button.onclick = () => { seed = Number(button.dataset.seed); render(); };
  $("swap").onclick = () => { swapped = !swapped; render(); };
  render();
})();
