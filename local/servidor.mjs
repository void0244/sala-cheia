// Servidor local do Sala Cheia: roda no seu computador só com Node.js (sem Cloudflare, sem conta).
// Uso: node local/servidor.mjs [--abrir]      (variáveis: PORT, RAPIDO=1 para tempos 10x menores)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { WebSocketServer } from "ws";
import * as esbuild from "esbuild";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLICO = path.join(RAIZ, "public");
const PORTA = Number(process.env.PORT) || 8787;
globalThis.crypto ??= (await import("node:crypto")).webcrypto;
globalThis.WebSocketRequestResponsePair = class { constructor(request, response) { this.request = request; this.response = response; } };

// O mesmo código do servidor de salas que roda na Cloudflare, empacotado para o Node.
await esbuild.build({
  entryPoints: [path.join(RAIZ, "src/index.ts")], bundle: true, format: "esm", platform: "node", target: "node20",
  outfile: path.join(RAIZ, "local/.build/worker.mjs"), logLevel: "silent",
  plugins: [{ name: "cf", setup(b) { b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: path.join(RAIZ, "local/shim-cloudflare.mjs") })); } }],
});
const { Room } = await import(pathToFileURL(path.join(RAIZ, "local/.build/worker.mjs")).href);

// ---------- salas (uma instância de Room por código) ----------
const salas = new Map();
function criarSala() {
  const store = new Map(), sockets = new Set();
  let alarme = null, auto = null, pronto = Promise.resolve();
  const sala = { room: null, sockets, vazia: false, get auto() { return auto; }, fila: null };
  const enfileirar = (fn) => (sala.fila = sala.fila.then(fn).catch((e) => console.error("erro na sala:", e)));
  sala.enfileirar = enfileirar;
  const ctx = {
    storage: {
      async get(k) { return store.has(k) ? structuredClone(store.get(k)) : undefined; },
      async put(k, v) { store.set(k, structuredClone(v)); },
      async deleteAll() { store.clear(); clearTimeout(alarme); sala.vazia = true; },
      async setAlarm(ms) { clearTimeout(alarme); alarme = setTimeout(() => enfileirar(() => sala.room.alarm()), Math.max(0, ms - Date.now())); },
    },
    acceptWebSocket(ws) { sockets.add(ws); },
    getWebSockets() { return [...sockets].filter((s) => s.readyState === 1); },
    setWebSocketAutoResponse(p) { auto = p; },
    blockConcurrencyWhile(fn) { pronto = fn(); },
  };
  sala.room = new Room(ctx, { RAPIDO: process.env.RAPIDO });
  sala.fila = Promise.resolve(pronto);
  return sala;
}
setInterval(() => { for (const [c, s] of salas) if (s.vazia && s.sockets.size === 0) salas.delete(c); }, 600000).unref();

const wss = new WebSocketServer({ noServer: true, maxPayload: 8192 });
function conectar(ws, code) {
  if (!salas.has(code)) salas.set(code, criarSala());
  const sala = salas.get(code);
  sala.vazia = false;
  const enviar = ws.send.bind(ws);
  ws.send = (d) => { try { enviar(d); } catch {} };
  ws._att = null;
  ws.serializeAttachment = (v) => { ws._att = structuredClone(v); };
  ws.deserializeAttachment = () => ws._att ?? null;
  sala.room.ctx.acceptWebSocket(ws);
  ws.on("message", (data, binario) => {
    if (binario) return;
    const txt = data.toString();
    if (sala.auto && txt === sala.auto.request) return ws.send(sala.auto.response);
    sala.enfileirar(() => sala.room.webSocketMessage(ws, txt));
  });
  ws.on("close", (codigo, motivo) => { sala.sockets.delete(ws); sala.enfileirar(() => sala.room.webSocketClose(ws, codigo, motivo?.toString())); });
  ws.on("error", () => {});
}

// ---------- endereços da rede (para o QR code apontar para o computador, não para "localhost") ----------
function enderecos() {
  const lista = [];
  for (const [nome, itens] of Object.entries(os.networkInterfaces())) for (const i of itens ?? []) if (i.family === "IPv4" && !i.internal) lista.push({ nome, ip: i.address });
  const pref = (x) => (/^192\.168\./.test(x.ip) ? 0 : /^10\./.test(x.ip) ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(x.ip) ? 2 : 3);
  const virtual = /vethernet|wsl|docker|virtual|vmware|vbox|hyper-v|loopback|tailscale|zerotier|bluetooth/i;
  return lista.sort((a, b) => virtual.test(a.nome) - virtual.test(b.nome) || pref(a) - pref(b)).map((x) => x.ip);
}

// ---------- arquivos estáticos ----------
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8" };
function servir(res, arquivo, status = 200) {
  fs.readFile(arquivo, (erro, dados) => {
    if (erro) return erro404(res);
    res.writeHead(status, { "Content-Type": TIPOS[path.extname(arquivo)] ?? "application/octet-stream", "Cache-Control": "no-store" });
    res.end(dados);
  });
}
function erro404(res) { fs.readFile(path.join(PUBLICO, "404.html"), (e, d) => { res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" }); res.end(e ? "Não encontrado" : d); }); }

const servidor = http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  const p = decodeURIComponent(url.pathname);
  if (p === "/api/rede") {
    res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" });
    return res.end(JSON.stringify({ ips: enderecos(), porta: PORTA }));
  }
  if (/^\/j(\/[A-Za-z]{0,4})?\/?$/.test(p)) return servir(res, path.join(PUBLICO, "controle.html"));
  const nome = p === "/" ? "/index.html" : /\.[a-z0-9]+$/i.test(p) ? p : p.replace(/\/$/, "") + ".html";
  const arquivo = path.normalize(path.join(PUBLICO, nome));
  if (!arquivo.startsWith(PUBLICO + path.sep)) return erro404(res);
  servir(res, arquivo);
});
servidor.on("upgrade", (req, socket, head) => {
  const m = new URL(req.url, "http://x").pathname.match(/^\/ws\/([A-Za-z]{4})$/);
  if (!m) return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => conectar(ws, m[1].toUpperCase()));
});
servidor.on("error", (e) => {
  if (e.code === "EADDRINUSE") console.log(`\nA porta ${PORTA} já está em uso. Provavelmente o Sala Cheia já está aberto em outra janela. Feche-a, ou rode com outra porta (PORT=8788).`);
  else console.log("\nNão foi possível iniciar o servidor:", e.message);
  process.exit(1);
});

servidor.listen(PORTA, "0.0.0.0", () => {
  const ips = enderecos();
  const principal = `http://${ips[0] ?? "localhost"}:${PORTA}`;
  console.log("\n========================================");
  console.log("  Sala Cheia está rodando!");
  console.log("========================================\n");
  console.log("  Abra ESTE endereço no computador ou na TV:");
  console.log(`     ${principal}/sala\n`);
  console.log("  Os celulares precisam estar no mesmo Wi-Fi e escanear o QR code que aparece na tela.");
  if (ips.length > 1) console.log(`  (Outros endereços do computador: ${ips.slice(1).map((i) => `http://${i}:${PORTA}`).join(", ")})`);
  if (!ips.length) console.log("  Não encontrei rede Wi-Fi/cabo: só dá para jogar neste computador por enquanto.");
  console.log("\n  Para encerrar, feche esta janela (ou aperte Ctrl+C).\n");
  if (process.argv.includes("--abrir")) {
    const alvo = `${principal}/sala`;
    const [cmd, args] = process.platform === "win32" ? ["cmd", ["/c", "start", "", alvo]] : process.platform === "darwin" ? ["open", [alvo]] : ["xdg-open", [alvo]];
    try { spawn(cmd, args, { stdio: "ignore", detached: true }).on("error", () => {}).unref(); } catch {}
  }
});
