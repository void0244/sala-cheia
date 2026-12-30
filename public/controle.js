import { conectar } from "./net.js";
import { intro, avatar, esc, ico, NOMES_AVATAR } from "./jogos/util.js";
import { CATALOGO } from "./jogos/catalogo.js";
import { uuid } from "./uid.js";

const $ = (id) => document.getElementById(id);
const NOME_TEMPO = { 0.5: "Turbo", 0.75: "Rápido", 1: "Normal", 1.5: "Calmo", 2: "Lento" };
let code = (location.pathname.match(/^\/j\/([A-Za-z]{4})/) || [])[1]?.toUpperCase() ?? "";
let net = null, olhar = null, meuId = null, entrou = false, vipId = null, jogoAtual = null, emJogo = false, nRender = 0, pausado = false;
let meuAvatar = Number(localStorage.getItem("sc-avatar")), ocupados = new Set();
if (!Number.isInteger(meuAvatar) || meuAvatar < 0 || meuAvatar > 19) meuAvatar = Math.floor(Math.random() * 20);

const tokenKey = () => `sc-token-${code}`;
const getToken = () => localStorage.getItem(tokenKey()) || (localStorage.setItem(tokenKey(), uuid()), localStorage.getItem(tokenKey()));

function aviso(msg) {
  const t = $("toast");
  t.textContent = msg; t.classList.add("on");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), 3500);
}
function erro(msg) { $("erro").textContent = msg; $("erro").hidden = !msg; }
function telaEntrar(msg = "") {
  $("entrar").hidden = false; $("sala").hidden = true; $("ok").disabled = false; erro(msg);
  olharSala();
}

// ---------- escolha do boneco ----------
function desenharGrade() {
  $("grade-avatares").innerHTML = Array.from({ length: 20 }, (_, i) =>
    `<button type="button" class="av-op" role="radio" aria-checked="${i === meuAvatar}" aria-label="${NOMES_AVATAR[i]}${ocupados.has(i) ? " (já escolhido)" : ""}" data-i="${i}" ${ocupados.has(i) ? "disabled" : ""}>${avatar("", i)}</button>`).join("");
  $("grade-avatares").querySelectorAll(".av-op").forEach((b) => (b.onclick = () => { meuAvatar = Number(b.dataset.i); desenharGrade(); }));
}
function sortearAvatar() {
  const livres = Array.from({ length: 20 }, (_, i) => i).filter((i) => !ocupados.has(i));
  meuAvatar = livres.length ? livres[Math.floor(Math.random() * livres.length)] : meuAvatar;
  desenharGrade();
}
$("sortear").onclick = sortearAvatar;
// Enquanto digita o apelido, a página "olha" a sala só para saber quais bonecos já foram escolhidos.
function olharSala(c = code) {
  if (olhar || entrou || !/^[A-Z]{4}$/.test(c)) return;
  olhar = conectar(`/ws/${c}`, {
    onAbrir: (enviar) => enviar({ t: "olhar" }),
    onMsg(m) {
      if (m.t === "ocupados") { ocupados = new Set(m.avatares); if (ocupados.has(meuAvatar)) sortearAvatar(); else desenharGrade(); }
      else if (m.t === "err") { pararOlhar(); erro(m.msg); }
    },
  });
}
function pararOlhar() { olhar?.parar(); olhar = null; }

$("campo-codigo").hidden = !!code;
if (code) {
  $("codigo-vis").innerHTML = [...code].map((l) => `<span class="letra">${l}</span>`).join("");
  $("codigo-vis").hidden = false;
  $("chip-sala").textContent = `Sala ${code}`; $("chip-sala").hidden = false;
  document.title = `Sala ${code} | Sala Cheia`;
}
$("nome").value = localStorage.getItem("sc-nome") || "";
$("codigo").addEventListener("input", (e) => {
  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, "");
  if (!code) { pararOlhar(); ocupados = new Set(); desenharGrade(); olharSala(e.target.value); }
});
desenharGrade();
olharSala();

function conectarSala(nome) {
  net?.parar();
  entrou = false;
  net = conectar(`/ws/${code}`, {
    onAbrir: (enviar) => enviar({ t: "join", token: getToken(), name: nome, avatar: meuAvatar }),
    onMsg: tratar,
    onStatus: (s) => { $("banner").hidden = s !== "off"; },
  });
}

$("entrar").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!code) {
    code = $("codigo").value;
    if (code.length !== 4) return erro("O código tem 4 letras.");
    history.replaceState(null, "", `/j/${code}`);
    $("chip-sala").textContent = `Sala ${code}`; $("chip-sala").hidden = false;
  }
  const nome = $("nome").value.trim();
  if (!nome) return erro("Digite um apelido.");
  localStorage.setItem("sc-nome", nome);
  pararOlhar();
  $("ok").disabled = true; erro("");
  conectarSala(nome);
});

function tratar(m) {
  if (m.t === "you") { meuId = m.id; entrou = true; meuAvatar = m.avatar; localStorage.setItem("sc-avatar", String(m.avatar)); pararOlhar(); }
  else if (m.t === "lobby" && entrou) { vipId = m.vip; desenhar(m); }
  else if (m.t === "jogo" && entrou) { jogoAtual = m; renderJogo(); }
  else if (m.t === "err") {
    if (!entrou) { net.parar(); if (m.code === "sala-inexistente") localStorage.removeItem(tokenKey()); telaEntrar(m.msg); }
    else aviso(m.msg);
  } else if (m.t === "out") {
    localStorage.removeItem(tokenKey()); net.parar(); meuId = null; entrou = false; jogoAtual = null;
    if (m.motivo === "sala-nova") { // o anfitrião gerou outro código
      code = ""; history.replaceState(null, "", "/j");
      $("campo-codigo").hidden = false; $("codigo").value = ""; $("codigo-vis").hidden = true; $("chip-sala").hidden = true;
      telaEntrar("A sala mudou de código. Escaneie o novo QR code ou digite o código que está na tela.");
      return;
    }
    telaEntrar(m.motivo === "removido" ? "O VIP removeu você da sala." : "");
  }
}

// ---------- tela de jogo ----------
function barraLider(v) {
  const souVip = vipId === meuId;
  pausado = !!v.pausado;
  document.body.classList.toggle("pausado", pausado);
  $("pausa-aviso").hidden = !pausado;
  $("controles-jogo").hidden = !souVip || v.fase === "fim";
  $("ctl-pausa").textContent = pausado ? "Continuar" : "Pausar";
  $("encerrar").hidden = !souVip;
  $("encerrar").textContent = v.fase === "fim" ? "Voltar ao lobby" : "Encerrar jogo";
  $("encerrar").dataset.fim = v.fase === "fim" ? "1" : "";
}
async function renderJogo() {
  if (!jogoAtual || !emJogo || !/^[a-z0-9]+$/.test(jogoAtual.id)) return;
  const n = ++nRender;
  const { id, v } = jogoAtual;
  barraLider(v);
  if (v.fase === "intro") { $("jogo").innerHTML = intro(v, false); return; }
  const mod = await import(`/jogos/${id}.js`);
  if (n !== nRender || !emJogo) return;
  mod.controle($("jogo"), v, { enviar: (x) => net.enviar(x), vip: vipId === meuId });
}

// Mantém a tela do celular acesa enquanto está na sala.
let trava = null;
async function acender() { try { trava = await navigator.wakeLock?.request("screen"); } catch {} }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && entrou) acender(); });

// ---------- lobby ----------
function desenhar(m) {
  if (!trava) acender();
  $("entrar").hidden = true; $("sala").hidden = false;
  const eu = m.players.find((p) => p.id === meuId);
  if (!eu) return;
  $("eu").innerHTML = `${avatar(eu.name, eu.color)}<span>Você é <b>${esc(eu.name)}</b></span>`;

  emJogo = m.phase === "jogo";
  $("lobby").hidden = emJogo;
  $("jogo").hidden = !emJogo;
  if (emJogo) { renderJogo(); return; }
  $("encerrar").hidden = true; $("controles-jogo").hidden = true; $("pausa-aviso").hidden = true; jogoAtual = null; $("jogo").innerHTML = "";
  document.body.classList.remove("noite", "pausado");

  const souVip = m.vip === meuId;
  $("titulo").textContent = `Sala ${code}`;
  $("contagem").innerHTML = `${ico("users")}${m.players.length} de ${m.max}`;
  $("lista").innerHTML = "";
  for (const p of m.players) {
    const li = document.createElement("li");
    li.className = p.on ? "" : "off";
    li.innerHTML = `${avatar(p.name, p.color)}<span class="nome">${esc(p.name)}</span>${p.bot ? '<span class="chip">bot</span>' : ""}`;
    if (p.id === m.vip) li.insertAdjacentHTML("beforeend", '<span class="vip">VIP</span>');
    if (souVip && p.id !== meuId) {
      const b = document.createElement("button");
      b.className = "btn mini"; b.textContent = "Remover";
      b.onclick = () => net.enviar({ t: "kick", id: p.id });
      li.append(b);
    }
    $("lista").append(li);
  }

  const vip = m.players.find((p) => p.id === m.vip);
  $("jogos").innerHTML = "";
  const escolhido = m.jogos.find((j) => j.id === m.escolhido);
  const faltaPara = (j) => Math.max(0, Math.max(m.min, j.min) - m.players.length);
  const botaoJogo = (j) => {
    const vis = CATALOGO[j.id] ?? { cor: "#fff" };
    const f = faltaPara(j);
    const b = document.createElement("button");
    b.className = "jogo-btn";
    b.innerHTML = `<span class="jogo-icone" style="--c:${vis.cor}">${ico(j.id)}</span><span class="txt"><strong>${esc(j.nome)}</strong><small>${esc(j.desc)}${f > 0 ? ` (completa com ${f} bot${f > 1 ? "s" : ""})` : ""}</small></span>`;
    b.onclick = () => { net.enviar({ t: "escolher", jogo: j.id }); window.scrollTo({ top: 0, behavior: "smooth" }); };
    return b;
  };
  if (souVip) {
    if (escolhido) {
      const f = faltaPara(escolhido);
      const comecar = document.createElement("button");
      comecar.className = "btn lg";
      comecar.textContent = `Começar ${escolhido.nome}${f > 0 ? ` (+${f} bot${f > 1 ? "s" : ""})` : ""}`;
      comecar.onclick = () => net.enviar({ t: "start", jogo: escolhido.id });
      $("jogos").append(comecar);
      $("jogos").insertAdjacentHTML("beforeend", '<p class="dica">Ou escolha outro jogo:</p>');
      for (const j of m.jogos.filter((x) => x.id !== escolhido.id)) $("jogos").append(botaoJogo(j));
    } else for (const j of m.jogos) $("jogos").append(botaoJogo(j));
  }

  // opções do líder: tempo das rodadas e bots
  $("lider-opcoes").hidden = !souVip;
  if (souVip) {
    $("seg-tempo").innerHTML = m.tempos.map((t) => `<button type="button" role="radio" aria-checked="${t === m.config.tempo}" data-t="${t}">${NOME_TEMPO[t] ?? t + "x"}</button>`).join("");
    $("seg-tempo").querySelectorAll("button").forEach((b) => (b.onclick = () => net.enviar({ t: "config", tempo: Number(b.dataset.t) })));
    $("bot-n").textContent = m.players.filter((p) => p.bot).length;
    const atuais = escolhido ? m.ajustes[escolhido.id] ?? {} : {};
    $("ajustes-cel").innerHTML = (escolhido?.ajustes ?? []).map((a) => `<div class="opcao"><span>${esc(a.rotulo)}</span><div class="segmentado" role="radiogroup" aria-label="${esc(a.rotulo)}">${a.opcoes.map((o) => `<button type="button" role="radio" aria-checked="${atuais[a.chave] === o}" data-c="${a.chave}" data-v="${o}">${o}</button>`).join("")}</div></div>`).join("");
    $("ajustes-cel").querySelectorAll("button").forEach((b) => (b.onclick = () => net.enviar({ t: "config", jogo: escolhido.id, chave: b.dataset.c, valor: Number(b.dataset.v) })));
  }

  $("dica").textContent = souVip
    ? (escolhido ? `Jogo escolhido: ${escolhido.nome}. Comece quando todo mundo entrar.` : "Você é o VIP. Escolha o jogo quando todo mundo entrar.")
    : (escolhido ? `Jogo escolhido: ${escolhido.nome}. Esperando começar.` : `Esperando ${vip?.name ?? "o VIP"} escolher o jogo.`);
  if (souVip && !escolhido) $("dica").textContent = "Você é o VIP. Toque em um jogo para escolher.";
}

$("bot-mais").onclick = () => net.enviar({ t: "bot", d: 1 });
$("bot-menos").onclick = () => net.enviar({ t: "bot", d: -1 });
$("ctl-pausa").onclick = () => net.enviar({ t: "ctl", a: pausado ? "retomar" : "pausar" });
$("ctl-pular").onclick = () => net.enviar({ t: "ctl", a: "pular" });
$("ctl-mais").onclick = () => net.enviar({ t: "ctl", a: "mais" });
$("encerrar").onclick = () => {
  if ($("encerrar").dataset.fim || confirm("Encerrar o jogo e voltar ao lobby?")) net.enviar({ t: "voltar" });
};
$("sair").onclick = () => { if (confirm("Sair da sala?")) net.enviar({ t: "sair" }); };

// Voltou a abrir a página com a sala conhecida: reentra sozinho (reconexão).
if (code && localStorage.getItem(tokenKey()) && localStorage.getItem("sc-nome")) {
  $("ok").disabled = true;
  pararOlhar();
  conectarSala(localStorage.getItem("sc-nome"));
}
