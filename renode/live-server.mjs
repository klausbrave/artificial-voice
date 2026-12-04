// Constrained HTTP bridge to the same local Renode instance as the official UI.
// Browser clients choose prepared phrases and sample counts. Monitor commands
// and filesystem paths are constructed here, never accepted from the browser.
import { readFile, unlink } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const manifest = JSON.parse(
  await readFile(root + "renode/generated/manifest.json", "utf8"),
);
const snapshotPath = root + "renode/generated/live-state.json";
const backend = process.env.RENODE_WS_URL || "ws://127.0.0.1:21234/proxy";
const pending = new Map();
let socket,
  connecting,
  nextId = 1,
  queue = Promise.resolve();
function connect() {
  if (socket?.readyState === WebSocket.OPEN) return Promise.resolve();
  if (connecting) return connecting;
  connecting = new Promise((resolve, reject) => {
    socket = new WebSocket(backend);
    const timeout = setTimeout(() => {
      socket.close();
      reject(Error("Renode connection timed out"));
    }, 5000);
    socket.onopen = () => {
      clearTimeout(timeout);
      resolve();
    };
    socket.onerror = () => {
      clearTimeout(timeout);
      reject(Error("Start the local Renode UI launcher first"));
    };
    socket.onclose = () => {
      for (const p of pending.values()) {
        clearTimeout(p.timer);
        p.reject(Error("Renode disconnected"));
      }
      pending.clear();
      connecting = null;
    };
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      const request = pending.get(message.id);
      if (!request) return;
      clearTimeout(request.timer);
      pending.delete(message.id);
      message.status === "success"
        ? request.resolve(message.data)
        : request.reject(Error(message.error || "Renode command failed"));
    };
  }).finally(() => {
    connecting = null;
  });
  return connecting;
}
async function rpc(action, payload) {
  await connect();
  return new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(Error("Renode response timed out"));
    }, 10000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ version: "1.7.0", id, action, payload }));
  });
}
const execute = (commands) => rpc("exec-monitor", { commands });
function pulse(value) {
  return [`speech WriteCtl ${value}`, "speech SetPdc 1", "speech SetPdc 0"];
}
async function snapshot(first = 0, commands = []) {
  await unlink(snapshotPath).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
  await execute([
    'mach set "TI-LPC-inspection-bench"',
    ...commands,
    `speech ExportSnapshot @${snapshotPath} ${first}`,
  ]);
  return JSON.parse(await readFile(snapshotPath, "utf8"));
}
async function handle(path, body) {
  const machines = await rpc("exec-renode", { command: "machines" });
  if (!machines.includes("TI-LPC-inspection-bench"))
    throw Error("Open the official Renode UI to load the TI workbench");
  if (path === "/connect")
    return {
      phrases: Object.keys(manifest.phrases),
      state: await snapshot(960000),
    };
  if (path === "/load") {
    const phrase = manifest.phrases[body.phrase];
    if (!phrase) throw Error("Unknown prepared phrase");
    const commands = ["speech UseVirtualTime false", ...pulse(0)];
    for (let shift = 0; shift < 16; shift += 4)
      commands.push(...pulse(2), ...pulse((phrase.address >> shift) & 15));
    commands.push(...pulse(10));
    return snapshot(0, commands);
  }
  if (path === "/step") {
    const count = Number(body.count),
      first = Number(body.first);
    if (
      ![25, 200, 800].includes(count) ||
      !Number.isInteger(first) ||
      first < 0 ||
      first > 960000
    )
      throw Error("Invalid sample step");
    return snapshot(first, [`speech ClockSamples ${count}`]);
  }
  if (path === "/state") return snapshot(960000);
  throw Error("Unknown action");
}
const origins = new Set([
  "http://127.0.0.1:5322",
  "http://localhost:5322",
  "http://127.0.0.1:5335",
]);
Bun.serve({
  hostname: "127.0.0.1",
  port: 5335,
  async fetch(request) {
    const origin = request.headers.get("origin");
    const headers = {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    };
    if (origin && !origins.has(origin))
      return new Response("Origin not allowed", { status: 403 });
    if (origin) headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Headers"] = "Content-Type";
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    if (request.method === "OPTIONS") return new Response(null, { headers });
    if (request.method !== "POST")
      return new Response("POST required", { status: 405, headers });
    const path = new URL(request.url).pathname;
    try {
      const body = await request.json();
      const operation = queue.then(() => handle(path, body));
      queue = operation.catch(() => {});
      return Response.json(await operation, { headers });
    } catch (error) {
      return Response.json({ error: error.message }, { status: 503, headers });
    }
  },
});
console.log("Live Renode device bridge at http://127.0.0.1:5335");
