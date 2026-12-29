/*
 * JANGAL multiplayer server
 * Run: node server.js   (default port 8080, override with PORT env)
 * Serves the game at http://localhost:8080 and syncs players, chat,
 * harvested resources and buildings over WebSocket on the same port.
 */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 8080;
const DAY_LEN = 240;
const startTime = Date.now();

const seed = crypto.randomInt(1, 1e9);
const structures = new Map(); // "tx,ty" -> {type, hp, open}
const removed = new Set();    // harvested object keys
const players = new Map();    // id -> {ws, name, x, y, hp, fx, fy}
let nextId = 1;

const BUILD_TYPES = new Set(["wall", "floor", "door", "campfire"]);
const KEY_RE = /^-?\d{1,7},-?\d{1,7}$/;
const BUILD_HP = { wall: 120, door: 80, campfire: 60, floor: 0 };

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
};

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  if (urlPath === "/") urlPath = "/index.html";
  const filePath = path.join(__dirname, path.normalize(urlPath));
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403); res.end("Forbidden"); return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end("Not found"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server });

function send(ws, obj) {
  if (ws.readyState === 1) ws.send(JSON.stringify(obj));
}
function broadcast(obj, exceptId) {
  const data = JSON.stringify(obj);
  for (const [id, p] of players) {
    if (id !== exceptId && p.ws.readyState === 1) p.ws.send(data);
  }
}
function currentTime() {
  return (((Date.now() - startTime) / 1000 / DAY_LEN) + 0.12) % 1;
}

wss.on("connection", (ws) => {
  let myId = null;
  ws.isAlive = true;
  ws.on("pong", () => { ws.isAlive = true; });

  ws.on("message", (raw) => {
    if (raw.length > 2048) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m.t !== "string") return;

    if (m.t === "join") {
      if (myId !== null) return;
      myId = nextId++;
      const name = String(m.name || "Survivor").slice(0, 16).replace(/[\u0000-\u001f]/g, "") || "Survivor";
      players.set(myId, { ws, name, x: 0, y: 0, hp: 100, fx: 1, fy: 0 });
      send(ws, {
        t: "welcome",
        id: myId,
        seed,
        time: currentTime(),
        structures: [...structures.entries()].map(([k, s]) => [k, s.type, s.hp, s.open]),
        removed: [...removed],
        players: [...players.entries()].map(([id, p]) => ({ id, name: p.name, x: p.x, y: p.y, hp: p.hp })),
      });
      broadcast({ t: "peer_join", id: myId, name, x: 0, y: 0 }, myId);
      console.log(`[join] ${name} (#${myId}) - ${players.size} online`);
      return;
    }

    if (myId === null || !players.has(myId)) return;
    const me = players.get(myId);

    if (m.t === "state") {
      if (typeof m.x === "number" && typeof m.y === "number") {
        me.x = m.x; me.y = m.y;
        me.hp = typeof m.hp === "number" ? m.hp : me.hp;
        me.fx = typeof m.fx === "number" ? m.fx : me.fx;
        me.fy = typeof m.fy === "number" ? m.fy : me.fy;
        broadcast({ t: "state", id: myId, x: m.x, y: m.y, hp: me.hp, fx: me.fx, fy: me.fy, sw: !!m.sw }, myId);
      }
    } else if (m.t === "chat") {
      const msg = String(m.msg || "").slice(0, 160).replace(/[\u0000-\u001f]/g, "").trim();
      if (!msg) return;
      broadcast({ t: "chat", id: myId, name: me.name, msg });
      console.log(`[chat] ${me.name}: ${msg}`);
    } else if (m.t === "harvest") {
      if (!KEY_RE.test(m.key || "")) return;
      removed.add(m.key);
      broadcast({ t: "harvest", key: m.key, type: String(m.type || "tree").slice(0, 12) }, myId);
    } else if (m.t === "build") {
      if (!KEY_RE.test(m.key || "") || !BUILD_TYPES.has(m.type)) return;
      if (structures.has(m.key) || removed.size > 100000) return;
      structures.set(m.key, { type: m.type, hp: BUILD_HP[m.type], open: false });
      broadcast({ t: "build", key: m.key, type: m.type }, myId);
    } else if (m.t === "door") {
      const s = structures.get(m.key);
      if (s && s.type === "door") {
        s.open = !!m.open;
        broadcast({ t: "door", key: m.key, open: s.open }, myId);
      }
    } else if (m.t === "break") {
      if (structures.delete(m.key)) broadcast({ t: "break", key: m.key }, myId);
    }
  });

  ws.on("close", () => {
    if (myId !== null && players.has(myId)) {
      const name = players.get(myId).name;
      players.delete(myId);
      broadcast({ t: "peer_leave", id: myId });
      console.log(`[leave] ${name} (#${myId}) - ${players.size} online`);
    }
  });
  ws.on("error", () => {});
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000);

wss.on("close", () => clearInterval(heartbeat));

server.listen(PORT, () => {
  console.log(`JANGAL server chal raha hai:`);
  console.log(`  Game:       http://localhost:${PORT}`);
  console.log(`  WebSocket:  ws://localhost:${PORT}`);
  console.log(`  World seed: ${seed}`);
  console.log(`Dosto ko apna public IP / tunnel URL do, wo MULTIPLAYER JOIN se aa sakte hain.`);
});
