"use strict";

const ScoutMap = (() => {
  const boards = new WeakMap();
  let sequence = 0;

  function center(size, id) {
    return [25 + 50 * (id % size), 25 + 50 * Math.floor(id / size)];
  }

  function create(svg, size) {
    const side = size * 50, field = side + 24;
    const add = (parent, tag, attrs, text) => {
      const node = svgNode(tag, attrs, text);
      parent.append(node);
      return node;
    };
    svg.replaceChildren();
    svg.setAttribute("role", "img");
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    const defs = add(svg, "defs", {});
    const id = "scout-fog-" + ++sequence;
    const fog = add(defs, "pattern", { id, width: 50, height: 50, patternUnits: "userSpaceOnUse" });
    add(fog, "path", { d: "M0 0H50V50H0Z", stroke: "#244554", "stroke-width": 1, fill: "none" });
    add(fog, "circle", { cx: 25, cy: 25, r: 2.7, fill: "#577989" });
    add(fog, "path", { d: "M12 12h1m24 0h1M12 38h1m24 0h1", stroke: "#3c5c6d", "stroke-width": 2, "stroke-linecap": "round" });
    add(svg, "rect", { x: -12, y: -12, width: field, height: field, fill: "#153343" });
    add(svg, "rect", { width: side, height: side, fill: `url(#${id})`, "data-scout": "fog" });
    const visited = add(svg, "path", { "data-scout": "visited", fill: "#91c4cd" });
    const goals = add(svg, "path", { "data-scout": "goals", fill: "#f5cf7d" });
    const targets = add(svg, "path", { fill: "none", stroke: "#805520", "stroke-width": 2.4 });
    const posts = [];
    for (let x = 0; x <= side; x += 50) {
      for (let y = 0; y <= side; y += 50) posts.push(`M${x - 2} ${y}h4`);
    }
    add(svg, "path", { d: posts.join(""), stroke: "#47707f", "stroke-width": 4 });
    const marks = add(svg, "g", { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" });

    function route(name, color, width, dash) {
      const attrs = { "stroke-dasharray": dash };
      const edge = add(marks, "path", { ...attrs, stroke: "#103643", "stroke-width": width + 5 });
      const line = add(marks, "path", { ...attrs, "data-scout": name, stroke: color, "stroke-width": width });
      const arrows = add(marks, "path", { fill: color, stroke: "#103643", "stroke-width": 2.5 });
      return ids => {
        const points = [], tips = [];
        for (let i = 0; i < ids.length; i++) {
          const [x, y] = center(size, ids[i]);
          points.push((i ? "L" : "M") + x + " " + y);
          if (!i || (i % 4 !== 1 && i !== ids.length - 1)) continue;
          const [u, v] = center(size, ids[i - 1]), dx = (x - u) / 50, dy = (y - v) / 50;
          const ax = x - 25 * dx, ay = y - 25 * dy;
          tips.push(`M${ax + 10 * dx} ${ay + 10 * dy}l${-17 * dx + 9 * dy} ${-17 * dy - 9 * dx}l${-18 * dy} ${18 * dx}Z`);
        }
        const d = points.join("");
        edge.setAttribute("d", d);
        line.setAttribute("d", d);
        arrows.setAttribute("d", tips.join(""));
      };
    }
    const path = route("path", "#56e6d4", 10, "none");
    const guide = route("guide", "#ffa56c", 6, "13 15");
    const shadow = add(marks, "path", { stroke: "#173644", "stroke-width": 10 });
    const walls = add(marks, "path", { "data-scout": "walls", stroke: "#fffdf0", "stroke-width": 5.5 });
    const start = add(svg, "g", { "data-scout": "start" });
    add(start, "circle", { r: 16, fill: "#123948", stroke: "#e9fcff", "stroke-width": 2.4 });
    add(start, "text", { x: 0, y: 7, "font-size": 20, "font-weight": 750, fill: "#fff", "text-anchor": "middle" }, "P");
    const sensor = add(svg, "g", { "data-scout": "sensor", fill: "none", "stroke-linecap": "round" });
    const rays = add(sensor, "path", { fill: "#56e6d4", "fill-opacity": .38, stroke: "#0c6260", "stroke-width": 2.5 });
    const car = add(svg, "g", { "data-scout": "car" });
    add(car, "circle", { r: 21, fill: "#0f3242", stroke: "#ffdb7a", "stroke-width": 3 });
    car.append(mouseBody("#eb653b"));
    add(car, "path", { d: "M17 -6L24 0L17 6Z", fill: "#ffdf79", stroke: "#0f3242", "stroke-width": 1.4 });
    const state = { visited, goals, targets, path, guide, shadow, walls, start, sensor, rays, car, field, size };
    boards.set(svg, state);
    return state;
  }

  function locate(svg, state, { x, y, angle }) {
    state.car.setAttribute("transform", `translate(${x} ${y}) rotate(${angle})`);
    if (!state.focus) return;
    const extent = Math.min(state.field, 8 * 50 + 24);
    const origin = value => Math.max(-12, Math.min(value - extent / 2, state.field - extent - 12));
    svg.setAttribute("viewBox", `${origin(x)} ${origin(y)} ${extent} ${extent}`);
  }

  function move(svg, pose) {
    const state = boards.get(svg);
    if (!state) return;
    if (!state.sprinting) {
      state.sensor.setAttribute("display", "none");
      svg.setAttribute("aria-label", state.description);
      state.sprinting = true;
    }
    locate(svg, state, pose);
  }

  function draw(svg, view) {
    const { size, start, goals, known, walls, visited, position, heading, path, guide, focus, en, pose } = view;
    const prior = boards.get(svg);
    const board = prior?.size === size && svg.children?.length !== 0 ? prior : create(svg, size);
    board.focus = Boolean(focus);
    board.sprinting = Boolean(pose);
    svg.setAttribute("data-focus", String(board.focus));
    if (!board.focus) svg.setAttribute("viewBox", `-12 -12 ${board.field} ${board.field}`);

    const floor = [], gold = [], targets = [], edges = new Set();
    const tile = (x, y) => `M${x} ${y}h50v50h-50Z`;
    for (let i = 0; i < size * size; i++) {
      const x = i % size * 50, y = Math.floor(i / size) * 50;
      if (visited[i]) floor.push(tile(x, y));
      if (!known[i]) continue;
      // 相邻两格共用一条边，只绘制已观测到的墙。
      const mask = known[i] & walls[i];
      if (mask & 1) edges.add(`M${x} ${y}h50`);
      if (mask & 2) edges.add(`M${x + 50} ${y}v50`);
      if (mask & 4) edges.add(`M${x} ${y + 50}h50`);
      if (mask & 8) edges.add(`M${x} ${y}v50`);
    }
    for (const id of goals) {
      const [x, y] = center(size, id);
      gold.push(tile(x - 25, y - 25));
      targets.push(`M${x} ${y - 12}l12 12-12 12-12-12Z`);
    }
    const d = [...edges].join("");
    board.visited.setAttribute("d", floor.join(""));
    board.goals.setAttribute("d", gold.join(""));
    board.targets.setAttribute("d", targets.join(""));
    board.shadow.setAttribute("d", d);
    board.walls.setAttribute("d", d);
    board.path(path);
    board.guide(guide);
    board.start.setAttribute("transform", `translate(${center(size, start).join(" ")})`);
    const [x, y] = center(size, position);
    board.sensor.setAttribute("transform", `translate(${x} ${y})`);
    board.sensor.setAttribute("display", pose ? "none" : "inline");
    const open = known[position] ? known[position] & ~walls[position] : 0;
    const rays = ["M-10 -20L-16 -32H16L10 -20Z", "M20 -10L32 -16V16L20 10Z",
      "M-10 20L-16 32H16L10 20Z", "M-20 -10L-32 -16V16L-20 10Z"];
    board.rays.setAttribute("d", rays.filter((_, i) => open & (1 << i)).join(""));
    const angle = { N: -90, E: 0, S: 90, W: 180 }[heading] ?? -90;
    locate(svg, board, pose ?? { x, y, angle });
    board.description = en
      ? `Exploration maze, ${size} by ${size}. ${floor.length} cells visited. Solid cyan shows the trail. Gold cells are goals.`
      : `探路迷宫，${size}×${size}，已探 ${floor.length} 格。青实线是走过的路，金色格是目标。`;
    if (guide.length>1) board.description += en ? " Dashed orange shows the guide." : "橙虚线是建议路线。";
    const row = Math.floor(position / size) + 1, col = position % size + 1;
    const facing = { N: "北", E: "东", S: "南", W: "西" }[heading];
    const here = en ? ` Robot in row ${row}, column ${col}${heading ? ", facing " + heading : ""}.`
      : `电子鼠在第 ${row} 行第 ${col} 列${facing ? "，朝" + facing : ""}。`;
    svg.setAttribute("aria-label", board.description + (pose ? "" : here));
  }

  return { center, draw, move };
})();
