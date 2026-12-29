"use strict";
const WebSocket = require("ws");
const URL = process.env.TEST_URL || "ws://localhost:8080";

function client(name) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(URL);
    const inbox = [];
    const waiters = [];
    ws.on("message", (raw) => {
      const m = JSON.parse(raw);
      const i = waiters.findIndex((w) => w.pred(m));
      if (i >= 0) { waiters.splice(i, 1)[0].resolve(m); }
      else inbox.push(m);
    });
    ws.on("error", reject);
    ws.on("open", () => ws.send(JSON.stringify({ t: "join", name })));
    function wait(pred, ms = 4000) {
      const hit = inbox.findIndex(pred);
      if (hit >= 0) return Promise.resolve(inbox.splice(hit, 1)[0]);
      return new Promise((res, rej) => {
        const to = setTimeout(() => rej(new Error(name + ": timeout waiting " + pred)), ms);
        waiters.push({ pred, resolve: (m) => { clearTimeout(to); res(m); } });
      });
    }
    const welcomeP = wait((m) => m.t === "welcome");
    welcomeP.then((w) => resolve({ ws, w, wait, send: (o) => ws.send(JSON.stringify(o)) }));
    welcomeP.catch(reject);
  });
}

(async () => {
  const a = await client("Aarav");
  console.log("PASS: Aarav joined, id", a.w.id, "seed", a.w.seed);
  const b = await client("Meera");
  if (b.w.seed !== a.w.seed) throw new Error("seed mismatch");
  console.log("PASS: same world seed for both players");
  const pj = await a.wait((m) => m.t === "peer_join" && m.name === "Meera");
  console.log("PASS: peer_join broadcast, id", pj.id);

  a.send({ t: "chat", msg: "Namaste!" });
  const chat = await b.wait((m) => m.t === "chat");
  if (chat.name !== "Aarav" || chat.msg !== "Namaste!") throw new Error("chat relay wrong");
  console.log("PASS: chat relay");

  a.send({ t: "state", x: 123, y: -45, hp: 90, fx: 1, fy: 0, sw: true });
  const st = await b.wait((m) => m.t === "state" && m.id === a.w.id);
  if (st.x !== 123 || st.y !== -45 || st.hp !== 90) throw new Error("state relay wrong");
  console.log("PASS: position/state relay");

  a.send({ t: "harvest", key: "5,7", type: "tree" });
  await b.wait((m) => m.t === "harvest" && m.key === "5,7");
  console.log("PASS: harvest relay");

  a.send({ t: "build", key: "3,4", type: "wall" });
  await b.wait((m) => m.t === "build" && m.key === "3,4" && m.type === "wall");
  a.send({ t: "build", key: "4,4", type: "door" });
  await b.wait((m) => m.t === "build" && m.type === "door");
  a.send({ t: "door", key: "4,4", open: true });
  const dr = await b.wait((m) => m.t === "door");
  if (!dr.open) throw new Error("door open not relayed");
  console.log("PASS: build + door relay");

  const c = await client("Late");
  const wall = c.w.structures.find((s) => s[0] === "3,4");
  const door = c.w.structures.find((s) => s[0] === "4,4");
  if (!wall || wall[1] !== "wall") throw new Error("late join missing wall");
  if (!door || !door[3]) throw new Error("late join door not open");
  if (!c.w.removed.includes("5,7")) throw new Error("late join missing harvested tree");
  if (c.w.players.length !== 3) throw new Error("late join player list wrong");
  console.log("PASS: late join gets full world snapshot (buildings, door state, harvests, players)");

  a.send({ t: "break", key: "3,4" });
  await b.wait((m) => m.t === "break" && m.key === "3,4");
  console.log("PASS: structure break relay");

  a.send({ t: "build", key: "9,9", type: "hack" });
  a.send({ t: "build", key: "bad key", type: "wall" });
  c.send({ t: "chat", msg: "still here" });
  await b.wait((m) => m.t === "chat" && m.msg === "still here");
  console.log("PASS: invalid build messages ignored, server still healthy");

  c.ws.close();
  await b.wait((m) => m.t === "peer_leave" && m.id === c.w.id);
  console.log("PASS: peer_leave broadcast");

  a.ws.close(); b.ws.close();
  console.log("ALL PROTOCOL TESTS PASSED");
  process.exit(0);
})().catch((e) => { console.error("FAIL:", e.message); process.exit(1); });
