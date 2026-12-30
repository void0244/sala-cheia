import { esc, cor, barra, fimTela, fimCel, placarHTML, letrasDica } from "./util.js";

const COR = ["#101236", "#e0245e", "#2530e8", "#1fa34a", "#ff9a3d", "#ffffff"];
const LARG = [4, 8, 14, 26];

// ---------- tela ----------
export function tela(root, v) {
  if (v.fase === "fim") { root.innerHTML = fimTela(v); root.dataset.rodada = ""; return; }
  if (!root.querySelector("canvas") || root.dataset.rodada !== String(v.i)) {
    root.innerHTML = `<div class="jg"><div class="jg-topo" id="d-topo"></div><div id="d-barra"></div><div class="desenho-corpo"><canvas width="1000" height="750"></canvas><aside id="d-lado"></aside></div></div>`;
    root.dataset.rodada = String(v.i);
    root._ult = null;
  }
  root.querySelector("#d-topo").innerHTML = `<span>Rodada ${v.i} de ${v.total}</span><span>${esc(v.desenhista.name)} está desenhando</span>`;
  if (root.dataset.fase !== v.fase + v.i) root.querySelector("#d-barra").innerHTML = barra(v);
  root.dataset.fase = v.fase + v.i;
  if (v.fase === "desenhando") {
    root.querySelector("#d-lado").innerHTML = `${letrasDica(v.dica)}<p>${v.acertaram} de ${v.de} acertaram</p><ul class="feed">${v.feed.map((f) => `<li style="--c:${cor(f.c)}">${f.ok ? `<b>${esc(f.n)}</b> acertou!` : `<b>${esc(f.n)}</b>: ${esc(f.txt)}`}</li>`).join("")}</ul>`;
  } else {
    root.querySelector("#d-lado").innerHTML = `<h3>A palavra era</h3><p class="palavra-final">${esc(v.palavra)}</p><p>${v.quem.length ? `Acertaram: ${v.quem.map(esc).join(", ")}` : "Ninguém acertou."}</p>${placarHTML(v.placar)}`;
  }
}

export function fx(root, p) {
  const cv = root.querySelector("canvas");
  if (!cv) return;
  const g = cv.getContext("2d");
  if (p.k === "l") { g.clearRect(0, 0, cv.width, cv.height); root._ult = null; return; }
  g.lineCap = g.lineJoin = "round";
  g.strokeStyle = COR[p.c]; g.lineWidth = LARG[p.w - 1] * 1.4;
  let [lx, ly] = p.n || !root._ult ? [null, null] : root._ult;
  for (const [x, y] of p.p) {
    const px = x, py = y * 0.75;
    g.beginPath();
    if (lx === null) { g.moveTo(px, py); g.lineTo(px + 0.1, py); } else { g.moveTo(lx, ly); g.lineTo(px, py); }
    g.stroke();
    [lx, ly] = [px, py];
  }
  root._ult = [lx, ly];
}

// ---------- celular ----------
export function controle(root, v, api) {
  if (v.fase === "fim") { root.innerHTML = fimCel(v); return; }
  if (v.fase === "resultado") { root.innerHTML = `${barra(v)}<h2>A palavra era ${esc(v.palavra)}</h2><p>${v.ganho ? `+${v.ganho} pontos. ` : ""}Você tem ${v.pontos} pontos e está em ${v.pos}º.</p>`; return; }

  if (!v.souDesenhista) {
    const form = root.querySelector("#chute");
    if (form && root.dataset.rod === String(v.i) && !v.acertou) { const i = form.querySelector("input"); i.value = ""; i.focus(); return; } // mantém o teclado aberto
    root.dataset.rod = String(v.i);
    root.innerHTML = `${barra(v)}<p class="dica">Rodada ${v.i} de ${v.total}. ${esc(v.desenhista.name)} está desenhando.</p>${letrasDica(v.dica)}` +
      (v.acertou ? `<p class="grande">Você acertou! +${v.ganho}</p>` : `<form id="chute" class="campo"><input maxlength="30" autocomplete="off" autocapitalize="none" enterkeyhint="send" placeholder="Seu palpite" required><button class="btn" type="submit">Chutar</button></form>`);
    const f = root.querySelector("#chute");
    if (f) f.onsubmit = (e) => { e.preventDefault(); api.enviar({ t: "acao", a: "chutar", txt: f.querySelector("input").value }); };
    return;
  }

  root.dataset.rod = "";
  root.innerHTML = `${barra(v)}<p class="dica">Desenhe: <b>${esc(v.palavra)}</b></p><canvas class="prancheta" width="1000" height="750"></canvas>
    <div class="paleta">${COR.map((c, k) => `<button class="cor" data-c="${k}" style="--c:${c}" aria-label="${k === 5 ? "Borracha" : "Cor " + (k + 1)}" aria-pressed="${k === 0}"></button>`).join("")}</div>
    <div class="paleta"><button class="btn mini" data-w="1">Fino</button><button class="btn mini" data-w="2">Médio</button><button class="btn mini" data-w="3">Grosso</button><button class="btn mini" id="lim">Limpar</button></div>`;
  const cv = root.querySelector("canvas"), g = cv.getContext("2d");
  let cc = 0, w = 2, buf = [], novo = true, riscando = false, timer = null, ult = null;
  g.lineCap = g.lineJoin = "round";
  root.querySelectorAll(".cor").forEach((b) => (b.onclick = () => { cc = Number(b.dataset.c); root.querySelectorAll(".cor").forEach((x) => x.setAttribute("aria-pressed", x === b)); }));
  root.querySelectorAll("[data-w]").forEach((b) => (b.onclick = () => (w = Number(b.dataset.w))));
  root.querySelector("#lim").onclick = () => { g.clearRect(0, 0, 1000, 750); api.enviar({ t: "acao", a: "limpar" }); };

  const ponto = (e) => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(1000, ((e.clientX - r.left) / r.width) * 1000)) | 0, Math.max(0, Math.min(1000, ((e.clientY - r.top) / r.height) * 1000)) | 0]; };
  const desenhar = (a, b) => { g.strokeStyle = COR[cc]; g.lineWidth = LARG[w - 1] * 1.4; g.beginPath(); g.moveTo(a[0], a[1] * 0.75); g.lineTo(b[0] + (a === b ? 0.1 : 0), b[1] * 0.75); g.stroke(); };
  const enviar = () => {
    if (!buf.length) return;
    const p = buf.splice(0, 80);
    api.enviar({ t: "acao", a: "tracos", n: novo ? 1 : 0, c: cc, w: cc === 5 ? 4 : w, p });
    novo = false;
    if (buf.length === 0) buf = [p[p.length - 1]]; // ponto de ligação com o próximo envio
  };
  cv.onpointerdown = (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); riscando = true; novo = true; ult = ponto(e); buf = [ult]; desenhar(ult, ult); timer = setInterval(enviar, 80); };
  cv.onpointermove = (e) => { if (!riscando) return; const p = ponto(e); desenhar(ult, p); buf.push(p); ult = p; };
  const solta = () => { if (!riscando) return; riscando = false; clearInterval(timer); enviar(); buf = []; };
  cv.onpointerup = cv.onpointercancel = solta;
}
