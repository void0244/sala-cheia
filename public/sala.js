import { conectar, CORES } from "./net.js";
import { intro, avatar, esc, ico } from "./jogos/util.js";
const NOME_TEMPO = { 0.5: "Turbo", 0.75: "Rápido", 1: "Normal", 1.5: "Calmo", 2: "Lento" };
import * as som from "./som.js";
import { uuid } from "./uid.js";
import { CATALOGO } from "./jogos/catalogo.js";

const LETRAS = "BCDFGHJKLMNPQRSTVXZ"; // só consoantes: sem palavras acidentais, sem I/O
const novoCodigo = () => Array.from({ length: 4 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join("");

let sess = JSON.parse(sessionStorage.getItem("sc-tela") || "null");
if (!sess) {
  sess = { code: novoCodigo(), hostKey: uuid(), jogo: new URLSearchParams(location.search).get("jogo") };
  sessionStorage.setItem("sc-tela", JSON.stringify(sess));
}

const $ = (id) => document.getElementById(id);
// No computador local, o QR precisa apontar para o endereço da rede (não para "localhost"), senão o celular não acha.
async function origemPublica() {
  if (!["localhost", "127.0.0.1"].includes(location.hostname)) return location.origin;
  try {
    const r = await fetch("/api/rede");
    if (r.ok) { const j = await r.json(); if (j.ips?.length) return `http://${j.ips[0]}:${j.porta}`; }
  } catch {}
  return location.origin;
}
const origem = await origemPublica();
const urlEntrar = `${origem}/j/${sess.code}`;

document.title = `Sala ${sess.code} | Sala Cheia`;
$("chip-sala").textContent = `Sala ${sess.code}`;
$("codigo").innerHTML = [...sess.code].map((l) => `<span class="letra">${l}</span>`).join("");
$("codigo").setAttribute("aria-label", `Código da sala: ${[...sess.code].join(" ")}`);
$("host").textContent = `${new URL(origem).host}/j`;
const qr = qrcode(0, "M");
qr.addData(urlEntrar);
qr.make();
$("qr").innerHTML = qr.createSvgTag({ scalable: true, margin: 0 });

const vistos = new Set();
let net = null, escolhidoAtual = null, ultimoLobby = null;
function aviso(msg) {
  const t = $("toast");
  t.textContent = msg; t.classList.add("on");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), 3500);
}
function desenhar(m) {
  ultimoLobby = m;
  const jogando = m.phase === "jogo";
  $("tela").classList.toggle("em-jogo", jogando);
  $("jogo-root").hidden = !jogando;
  $("ctl-jogo").hidden = !jogando;
  if (!jogando) { $("jogo-root").innerHTML = ""; document.body.classList.remove("noite", "pausado"); $("pausa-overlay").hidden = true; }

  const n = m.players.length;
  $("contagem").textContent = n === 0 ? "Aguardando jogadores" : `${n} de ${m.max} na sala`;
  $("vazio-lista").hidden = n > 0;

  // escolha do jogo pelo anfitrião (antes mesmo de alguém entrar)
  escolhidoAtual = m.escolhido ?? null;
  const jogo = m.jogos.find((j) => j.id === escolhidoAtual);
  const faltam = Math.max(0, (jogo ? Math.max(m.min, jogo.min) : m.min) - n);
  const mais = faltam > 0 ? ` (+${faltam} bot${faltam > 1 ? "s" : ""})` : "";
  $("escolha-lista").innerHTML = m.jogos.map((j) => `<button class="jogo-op" role="radio" aria-checked="${j.id === escolhidoAtual}" data-id="${j.id}"><span class="jogo-icone" style="--c:${CATALOGO[j.id]?.cor ?? "#fff"}">${ico(j.id)}</span><span class="txt"><strong>${esc(j.nome)}</strong><small>${Math.max(m.min, j.min)} ou mais jogadores</small></span></button>`).join("");
  $("escolha-lista").querySelectorAll(".jogo-op").forEach((b) => (b.onclick = () => net?.enviar({ t: "escolher", jogo: b.dataset.id })));
  $("b-comecar").textContent = jogo ? `Começar ${jogo.nome}${mais}` : "Escolha um jogo";
  $("b-comecar").disabled = !jogo;
  $("escolha-dica").textContent = !jogo ? "Toque no jogo que vocês querem jogar. O VIP também pode escolher pelo celular."
    : faltam > 0 ? `Faltam ${faltam} jogador${faltam > 1 ? "es" : ""} para este jogo: os bots completam a sala sozinhos.` : "Tudo pronto. Aperte Começar quando todo mundo tiver entrado.";
  $("seg-tempo").innerHTML = m.tempos.map((t) => `<button type="button" role="radio" aria-checked="${t === m.config.tempo}" data-t="${t}">${NOME_TEMPO[t] ?? t + "x"}</button>`).join("");
  $("seg-tempo").querySelectorAll("button").forEach((b) => (b.onclick = () => net?.enviar({ t: "config", tempo: Number(b.dataset.t) })));
  $("bot-n").textContent = m.players.filter((p) => p.bot).length;
  // opções do jogo escolhido (rodadas, buracos, voltas...)
  const atuais = jogo ? m.ajustes[jogo.id] ?? {} : {};
  $("ajustes-jogo").innerHTML = (jogo?.ajustes ?? []).map((a) => `<div class="opcao"><span>${esc(a.rotulo)}</span><div class="segmentado" role="radiogroup" aria-label="${esc(a.rotulo)}">${a.opcoes.map((o) => `<button type="button" role="radio" aria-checked="${atuais[a.chave] === o}" data-c="${a.chave}" data-v="${o}">${o}</button>`).join("")}</div></div>`).join("");
  $("ajustes-jogo").querySelectorAll("button").forEach((b) => (b.onclick = () => net?.enviar({ t: "config", jogo: jogo.id, chave: b.dataset.c, valor: Number(b.dataset.v) })));
  const dica = $("dica-vip");
  dica.hidden = false;
  dica.textContent = jogo ? (faltam > 0 ? `${jogo.nome}${mais}` : `Pronto para ${jogo.nome}`) : "Escolha um jogo";

  if (m.players.some((p) => !vistos.has(p.id))) som.entrou();
  $("crachas").innerHTML = "";
  $("crachas").classList.toggle("muitos", n > 10); // sala cheia: crachás menores
  for (const p of m.players) {
    const li = document.createElement("li");
    li.className = "cracha" + (p.on ? "" : " off") + (vistos.has(p.id) ? "" : " novo");
    li.innerHTML = `${avatar(p.name, p.color)}<span class="nome">${esc(p.name)}</span>${p.id === m.vip ? '<span class="vip">VIP</span>' : ""}${p.bot ? '<span class="chip">bot</span>' : ""}`;
    if (!jogando) { const x = document.createElement("button"); x.className = "tirar"; x.setAttribute("aria-label", `Remover ${p.name}`); x.textContent = "×"; x.onclick = () => net?.enviar({ t: "kick", id: p.id }); li.append(x); }
    $("crachas").append(li);
    vistos.add(p.id);
  }
}

let ultimo = 0, faseAntes = "", pausadoAtual = false;
async function mostrarJogo(m) {
  const n = ++ultimo; // descarta respostas atrasadas se chegarem mensagens em sequência
  if (!/^[a-z0-9]+$/.test(m.id)) return;
  const root = $("jogo-root");
  $("tela").classList.add("em-jogo");
  root.hidden = false;
  document.body.classList.toggle("acao", ["golfe", "futebol", "kart", "arena"].includes(m.id));
  pausadoAtual = !!m.v.pausado;
  $("pausa-overlay").hidden = !pausadoAtual;
  document.body.classList.toggle("pausado", pausadoAtual);
  $("ctl-pausa").textContent = pausadoAtual ? "Continuar" : "Pausar";
  const fimJogo = m.v.fase === "fim";
  $("ctl-pausa").hidden = $("ctl-pular").hidden = $("ctl-mais").hidden = fimJogo;
  $("ctl-voltar").textContent = fimJogo ? "Voltar ao lobby" : "Encerrar";
  if (m.v.fase !== faseAntes) { faseAntes = m.v.fase; if (m.v.fase === "resultado") som.resultado(); if (m.v.fase === "fim") som.fim(); }
  if (m.v.fase === "intro") { root.innerHTML = intro(m.v, true); return; }
  const mod = await import(`/jogos/${m.id}.js`);
  if (n !== ultimo) return;
  mod.tela(root, m.v);
}
async function efeito(m) { // mensagens "fx": traços do desenho etc., direto para o módulo do jogo
  if (!/^[a-z0-9]+$/.test(m.id)) return;
  (await import(`/jogos/${m.id}.js`)).fx?.($("jogo-root"), m.p);
}

$("ctl-pausa").onclick = () => net?.enviar({ t: "ctl", a: pausadoAtual ? "retomar" : "pausar" });
$("ctl-continuar").onclick = () => net?.enviar({ t: "ctl", a: "retomar" });
$("ctl-pular").onclick = () => net?.enviar({ t: "ctl", a: "pular" });
$("ctl-mais").onclick = () => net?.enviar({ t: "ctl", a: "mais" });
$("ctl-voltar").onclick = () => { if (faseAntes === "fim" || confirm("Encerrar o jogo e voltar ao lobby?")) net?.enviar({ t: "voltar" }); };
$("bot-mais").onclick = () => net?.enviar({ t: "bot", d: 1 });
$("bot-menos").onclick = () => net?.enviar({ t: "bot", d: -1 });
$("b-comecar").onclick = () => escolhidoAtual && net?.enviar({ t: "iniciar", jogo: escolhidoAtual });
$("b-som").onclick = () => {
  const on = som.alternar();
  $("b-som").innerHTML = ico(on ? "som-on" : "som-off");
  $("b-som").setAttribute("aria-label", on ? "Desligar som" : "Ligar som");
};
$("b-tela").onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
// Cria uma sala com outro código, mantendo o jogo, o tempo, as rodadas e os bots escolhidos.
$("b-novo-codigo").onclick = () => {
  const humanos = ultimoLobby?.players.filter((p) => !p.bot).length ?? 0;
  if (humanos && !confirm("Gerar outro código? Quem está na sala precisa escanear o novo QR code.")) return;
  const cfg = ultimoLobby && { tempo: ultimoLobby.config.tempo, ajustes: ultimoLobby.ajustes, bots: ultimoLobby.players.filter((p) => p.bot).length };
  net?.enviar({ t: "encerrar-sala" });
  let code = novoCodigo();
  while (code === sess.code) code = novoCodigo();
  sessionStorage.setItem("sc-tela", JSON.stringify({ code, hostKey: uuid(), jogo: escolhidoAtual, cfg }));
  setTimeout(() => location.replace("/sala"), 250);
};

net = conectar(`/ws/${sess.code}`, {
  onAbrir: (enviar) => enviar({ t: "tela", hostKey: sess.hostKey, jogo: sess.jogo ?? undefined, cfg: sess.cfg ?? undefined }),
  onMsg(m) {
    if (m.t === "lobby") desenhar(m);
    if (m.t === "jogo") mostrarJogo(m);
    if (m.t === "fx") efeito(m);
    if (m.t === "err" && m.code === "poucos") aviso(m.msg);
    if (m.t === "err" && m.code === "sala-ocupada") { // colisão de código: sorteia outro
      sessionStorage.removeItem("sc-tela");
      location.reload();
    }
  },
  onStatus: (s) => ($("aviso").hidden = s !== "off"),
});
