"use strict";

const ScoutBook = (() => {
  const version = "occ-scout-1", maxActions = 1800;
  const allowed = ["N","E","S","W","return","sprint"];
  // 冻结的现场可作回看起点，只在内存中保留，每次至多补算 31 步。
  const checkpoints = new WeakMap(), stride = 32;

  function create(id) {
    const book = {state:Scout.create(id), actions:[], note:""};
    checkpoints.set(book,[book.state]);
    return book;
  }

  function play(book,action) {
    if (action === "auto") action = Scout.view(book.state).hint;
    if (!allowed.includes(action) || book.actions.length >= maxActions) throw Error("Invalid scout action");
    const next = Scout.step(book.state,action);
    book.actions.push(action);
    book.state = next;
    if (book.actions.length % stride === 0) checkpoints.get(book).push(next);
    return next;
  }

  function at(book,k) {
    if (!Number.isInteger(k) || k < 0 || k > book.actions.length) throw RangeError("Invalid scout frame");
    if (k === book.actions.length) return book.state;
    const index = Math.floor(k/stride);
    let state = checkpoints.get(book)[index];
    for (let i=index*stride; i<k; i++) state = Scout.step(state,book.actions[i]);
    return state;
  }

  function check(id,actions,note) {
    if (!MouseContests.ids.includes(id) || typeof note !== "string" || note.length > 480 ||
        !Array.isArray(actions) || actions.length > maxActions) throw Error("Invalid scout record");
    for (const action of actions) if (!allowed.includes(action)) throw Error("Invalid scout action");
  }

  function save({state,actions,note}) {
    check(state.id,actions,note);
    return {version,id:state.id,actions:actions.slice(),note};
  }

  function open(data) {
    if (data?.version !== version) throw Error("Invalid scout record");
    const {id,actions,note} = data;
    check(id,actions,note);
    const book = create(id);
    for (const action of actions) play(book,action);
    book.note = note;
    return book;
  }

  return {create,play,at,save,open};
})();
