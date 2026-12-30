"use strict";

const occRunner = (() => {
  const active = new WeakMap();
  const limit = 32768;
  const policy = "default-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; ";
  const page = csp => '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' +
    policy + csp + '"><meta name="referrer" content="no-referrer">';

  // This function is serialized as the complete trusted entry script of a new worker.
  function workerEntry() {
    "use strict";
    self.onmessage = ({data}) => {
      self.onmessage = null;
      const send = self.postMessage.bind(self);
      const execute = self.importScripts.bind(self);
      const release = URL.revokeObjectURL.bind(URL);
      const script = URL.createObjectURL(new Blob([data], {type: "text/javascript"}));
      const slice = Function.call.bind(String.prototype.slice);
      const stringify = String;
      let lines = 0, output = "", truncated = false;
      function format(value, depth = 0) {
        if (value === null || typeof value !== "object") return slice(stringify(value), 0, 513);
        if (depth >= 2) return "…";
        if (value instanceof Error) return slice(stringify(value), 0, 513);
        const array = Array.isArray(value);
        let text = array ? "[" : "{", fields = 0;
        for (const key in value) {
          if (!Object.hasOwn(value, key)) continue;
          if (fields++ >= 12 || text.length >= 512) { text += "…"; break; }
          if (fields > 1) text += ", ";
          if (!array) text += slice(key, 0, 80) + ": ";
          text += format(value[key], depth + 1);
        }
        return text + (array ? "]" : "}");
      }
      function log(...args) {
        if (++lines > 80 || output.length >= 16384) { truncated = true; return; }
        let line = "";
        for (let i = 0; i < args.length && line.length <= 512; i++) {
          line += (i ? " " : "") + format(args[i]);
        }
        if (line.length > 512) truncated = true;
        output += slice(line, 0, 512) + "\n";
      }
      // The opaque sandbox and inherited CSP are the boundary. Also remove worker
      // capabilities before loading the separate, untrusted classic script.
      try {
        const blocked = [
          "postMessage", "importScripts", "Worker", "SharedWorker", "BroadcastChannel",
          "fetch", "XMLHttpRequest", "WebSocket", "EventSource", "WebTransport",
          "navigator", "indexedDB", "caches", "WebAssembly", "close"
        ];
        for (let target = self; target; target = Object.getPrototypeOf(target)) {
          for (const key of blocked) {
            if (Object.hasOwn(target, key)) Object.defineProperty(target, key, {value: undefined, configurable: false, writable: false});
          }
        }
        Object.defineProperty(self, "console", {value: Object.freeze({log, info: log, warn: log, error: log, debug: log})});
        let payload;
        const encode=JSON.stringify;
        Object.defineProperty(self,"publishCells",{value:cells=>{
          const value=encode(cells);
          if(typeof value!=="string"||value.length>1048576)throw new RangeError("Invalid or oversized coordinates");
          payload=value;
        }});
        execute(script);
        send({status: "done", payload, output: slice(output, 0, 16384), truncated: truncated || output.length > 16384});
      } catch (error) {
        send({status: "error", output: slice(output, 0, 16384), error: slice(stringify(error), 0, 512), truncated});
      } finally {
        release(script);
      }
    };
  }

  // No lesson source is interpolated into srcdoc. Only this frame owns the worker.
  function frameEntry(bootstrap) {
    "use strict";
    window.onmessage = event => {
      if (event.source !== parent || !event.ports[0] || typeof event.data !== "string") return;
      window.onmessage = null;
      const port = event.ports[0];
      let worker, url, timer, finished = false;
      function finish(value) {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        worker?.terminate();
        if (url) URL.revokeObjectURL(url);
        port.postMessage(value);
        port.close();
      }
      window.onpagehide = () => finish({status: "stopped"});
      port.onmessage = () => finish({status: "stopped"});
      try {
        url = URL.createObjectURL(new Blob([bootstrap], {type: "text/javascript"}));
        worker = new Worker(url);
        worker.onmessage = ({data}) => finish(data);
        worker.onerror = e => { e.preventDefault(); finish({status: "blocked"}); };
        timer = setTimeout(() => finish({status: "timeout"}), 1500);
        worker.postMessage(event.data);
      } catch {
        finish({status: "blocked"});
      }
    };
  }

  function isolate(root, code, complete) {
    const frame = document.createElement("iframe");
    const channel = new MessageChannel();
    const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, "0")).join("");
    const worker = "(" + workerEntry.toString() + ")()";
    frame.hidden = true;
    frame.setAttribute("sandbox", "allow-scripts");
    frame.referrerPolicy = "no-referrer";
    frame.srcdoc = page("script-src 'nonce-" + nonce + "' blob:; worker-src blob:") +
      '<script nonce="' + nonce + '">(' + frameEntry.toString() + ')(' + JSON.stringify(worker) + ')</' + 'script>';
    let finished = false;
    const deadline = setTimeout(() => finish({status: "blocked"}), 4500);
    function stop() {
      if (finished) return;
      finished = true;
      clearTimeout(deadline);
      frame.onload = null;
      channel.port1.postMessage("stop");
      channel.port1.close();
      channel.port2.close();
      frame.remove();
    }
    function finish(data) {
      if (finished) return;
      stop();
      complete(data);
    }
    channel.port1.onmessage = event => finish(event.data);
    frame.onload = () => {
      frame.onload = null;
      try { frame.contentWindow.postMessage(code, "*", [channel.port2]); }
      catch { finish({status: "blocked"}); }
    };
    root.append(frame);
    return stop;
  }

  function javascript(root, status, code, t) {
    const result = document.createElement("pre");
    status.textContent = t("正在运行 JavaScript…", "Running JavaScript…");
    root.append(result);
    return isolate(root,code,data=>{
      const done = data?.status === "done", error = data?.status === "error";
      if (!done && !error) {
        status.textContent = data?.status === "timeout" ?
          t("已停止，运行超过 1.5 秒。", "Stopped after 1.5 seconds.") :
          t("无法启动隔离环境，未继续运行。", "Isolated execution unavailable. Run cancelled.");
        return;
      }
      const text = typeof data.output === "string" ? data.output.slice(0, 16384) : "";
      result.textContent = text + (error && typeof data.error === "string" ? data.error.slice(0, 512) : "");
      status.textContent = (error ? t("运行出错", "Execution error") :
        text ? t("运行完成", "Completed") : t("没有输出。试试 console.log()。", "No output. Try console.log().")) +
        (data.truncated ? t(" · 输出已截断", " · Output truncated") : "");
    });
  }

  const tags = new Set(("article aside blockquote br caption code dd div dl dt em figcaption figure footer " +
    "h1 h2 h3 h4 h5 h6 header hr i b li main mark nav ol p pre section small span strong sub sup " +
    "table tbody td tfoot th thead tr u ul").split(" "));
  const properties = new Set(("color background background-color font-size font-family font-weight font-style " +
    "text-align text-decoration line-height letter-spacing border border-width border-color border-style " +
    "border-radius border-collapse margin margin-top margin-right margin-bottom margin-left padding " +
    "padding-top padding-right padding-bottom padding-left width max-width height display gap " +
    "flex-direction flex-wrap align-items justify-content list-style-type").split(" "));
  function declarations(input) {
    const clean = [];
    for (const raw of input.split(";").slice(0, 24)) {
      const [name, value, extra] = raw.split(":").map(s => s.trim());
      if (!properties.has(name) || !value || extra !== undefined || value.length > 80) continue;
      if (!/^(?:[a-z\d#.,% -]+|(?:rgb|hsl)a?\([\d.,% /]+\))$/i.test(value)) continue;
      if (/\d{5}|\de[+-]?\d/i.test(value.replace(/#[a-f\d]{3,8}\b/ig, ""))) continue;
      clean.push(name + ":" + value);
    }
    return clean.join(";");
  }
  function markup(code) {
    // A template keeps the input inert, including resource-loading elements.
    // Rebuild only the small HTML subset below in a second disconnected tree.
    const source = document.createElement("template"), copy = document.createElement("template");
    if (code.split("<").length > 801) throw new RangeError();
    source.innerHTML = code;
    let remaining = 600, rules = 0;
    function walk(input, container, depth, inTable) {
      for (const node of input.childNodes) {
        if (--remaining < 0 || depth > 16) throw new RangeError();
        if (node.nodeType === 3) { container.append(node.data); continue; }
        if (node.namespaceURI !== "http://www.w3.org/1999/xhtml") continue;
        const tag = node.localName;
        if (tag === "style") {
          const style = document.createElement("style");
          for (const block of node.textContent.split("}")) {
            const [selector, body, extra] = block.split("{");
            if (!body || extra !== undefined || selector.length > 80) continue;
            if (!selector.split(",").every(s => /^[.#]?[a-z][\w-]*$/i.test(s.trim()))) continue;
            const safe = declarations(body);
            if (safe && ++rules <= 40) style.append(selector.trim() + "{" + safe + "}");
          }
          container.append(style);
          continue;
        }
        if (!tags.has(tag) || (tag === "table" && inTable)) continue;
        const child = document.createElement(tag);
        for (const key of ["id","class"]) {
          const value = node.getAttribute(key);
          if (value && /^[a-z][\w -]{0,79}$/i.test(value)) child.setAttribute(key, value);
        }
        const style = declarations(node.getAttribute("style") || "");
        if (style) child.setAttribute("style", style);
        walk(node, child, depth + 1, inTable || tag === "table");
        container.append(child);
      }
    }
    walk(source.content, copy.content, 0, false);
    return copy.innerHTML;
  }
  function html(root, status, code, t) {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "");
    frame.referrerPolicy = "no-referrer";
    frame.title = t("HTML 静态预览", "Static HTML preview");
    frame.style.cssText = "display:block;width:100%;height:250px;border:1px solid #bcc4bf;box-sizing:border-box;background:white";
    frame.srcdoc = page("style-src 'unsafe-inline'") +
      "<style>body{font:16px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}pre{white-space:pre-wrap}</style>" + markup(code);
    status.textContent = t("HTML 静态预览，脚本请在 JS 代码块执行。仅支持常用标签和基础样式。",
      "Static HTML preview. Run scripts in a JS block. Common tags and basic styles only.");
    root.append(frame);
  }
  function run(host, lang, code, en) {
    active.get(host)?.();
    const t = (zh, english) => en ? english : zh;
    const root = document.createElement("div"), status = document.createElement("p");
    root.className = "occ-runner";
    status.setAttribute("role", "status");
    root.append(status);
    host.replaceChildren(root);
    let stop;
    function close() {
      if (active.get(host) !== close) return;
      active.delete(host);
      stop?.();
      root.remove();
    }
    active.set(host, close);
    try {
      if (typeof code !== "string" || code.length > limit) {
        status.textContent = t("每段最多 32,768 个字符。", "Maximum length is 32,768 characters.");
      } else if (lang === "js") stop = javascript(root, status, code, t);
      else if (lang === "html") html(root, status, code, t);
      else status.textContent = t("仅支持 JS 和 HTML。", "Only JS and HTML are supported.");
    } catch {
      status.textContent = lang === "html" ?
        t("请减少标签数量或嵌套层数。", "Reduce the number or nesting depth of tags.") :
        t("无法启动隔离环境。", "Isolated execution unavailable.");
    }
    return close;
  }
  return {run,isolate};
})();
