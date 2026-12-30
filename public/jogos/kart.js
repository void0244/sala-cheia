import { esc, cor, barra, fimTela, fimCel, placarHTML, avatar, retratos, desenharBoneco, bonecos } from "./util.js";
import { montarPad } from "./pad.js";

const ITEM = { turbo: "Turbo", lama: "Poça de lama", bola: "Bola de gude" };
const difAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function fundo(g, s) {
  g.fillStyle = "#57a84f"; g.fillRect(0, 0, 1600, 900);
  g.fillStyle = "#4f9c48"; for (let y = 0; y < 900; y += 90) for (let x = (y / 90) % 2 ? 90 : 0; x < 1600; x += 180) g.fillRect(x, y, 90, 90);
  const p = s.pista, linha = () => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  g.lineJoin = g.lineCap = "round";
  linha(); g.strokeStyle = "#fff"; g.lineWidth = s.larg + 18; g.stroke();
  linha(); g.setLineDash([26, 26]); g.strokeStyle = "#ff5c5c"; g.lineWidth = s.larg + 18; g.stroke(); g.setLineDash([]);
  linha(); g.strokeStyle = "#5b5f73"; g.lineWidth = s.larg; g.stroke();
  linha(); g.setLineDash([22, 30]); g.strokeStyle = "rgba(255,255,255,.45)"; g.lineWidth = 3; g.stroke(); g.setLineDash([]);
  // largada quadriculada
  const a = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]);
  g.save(); g.translate(p[0][0], p[0][1]); g.rotate(a);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? "#101236" : "#fff"; g.fillRect(i * 14 - 14, -s.larg / 2 + (j * s.larg) / 8, 14, s.larg / 8); }
  g.restore();
  for (const [x, y] of s.impulsos) { g.fillStyle = "rgba(255,225,77,.8)"; g.beginPath(); g.arc(x, y, 26, 0, 7); g.fill(); g.fillStyle = "#101236"; g.font = "bold 30px sans-serif"; g.textAlign = "center"; g.fillText("≫", x, y + 10); }
}

export function tela(root, v) {
  if (v.fase === "fim") { root.innerHTML = fimTela(v); root._k = null; return; }
  if (!root.querySelector("#k-cv")) {
    bonecos();
    root.innerHTML = `<div class="campo-tela"><div class="hud"><span id="k-info"></span><span class="hud-destaque">Aponte o joystick e segure Acelerar</span><span></span></div>
      <div class="palco-jogo"><canvas id="k-cv" class="campo16" width="1600" height="900"></canvas><aside class="lado-jogo" id="k-lado"></aside><div class="aviso-meio" id="k-cont" hidden></div></div></div>`;
    const cv = root.querySelector("#k-cv"), g = cv.getContext("2d");
    const E = (root._k = { r: retratos(), fundo: null, chave: "", lado: 0 });
    const quadro = () => {
      if (!cv.isConnected) return;
      requestAnimationFrame(quadro);
      const q = E.r.entre(90);
      if (!q) return;
      const s = q.novo.d;
      if (E.chave !== String(s.i) + s.pista[0]) { // desenha o fundo uma vez por corrida
        E.chave = String(s.i) + s.pista[0]; E.fundo = document.createElement("canvas"); E.fundo.width = 1600; E.fundo.height = 900; fundo(E.fundo.getContext("2d"), s);
      }
      g.drawImage(E.fundo, 0, 0);
      const t = performance.now() / 1000;
      for (const c of s.caixas) if (c.on) { g.save(); g.translate(c.x, c.y); g.rotate(t * 1.6); g.fillStyle = "#b79bff"; g.fillRect(-12, -12, 24, 24); g.strokeStyle = "#fff"; g.lineWidth = 3; g.strokeRect(-12, -12, 24, 24); g.restore(); g.fillStyle = "#fff"; g.font = "bold 18px sans-serif"; g.textAlign = "center"; g.fillText("?", c.x, c.y + 6); }
      for (const p of s.pocas) { g.fillStyle = "#6b4423"; g.beginPath(); g.ellipse(p.x, p.y, 26, 18, 0.4, 0, 7); g.fill(); g.fillStyle = "#8a5a2b"; g.beginPath(); g.ellipse(p.x - 6, p.y - 4, 10, 6, 0, 0, 7); g.fill(); }
      for (const b of s.bolas) { g.fillStyle = "#4de1ff"; g.beginPath(); g.arc(b.x, b.y, 10, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke(); }
      const antes = new Map(q.a.karts.map((k) => [k.id, k]));
      for (const k of [...q.b.karts].reverse()) {
        const o = antes.get(k.id) ?? k, x = o.x + (k.x - o.x) * q.f, y = o.y + (k.y - o.y) * q.f, ang = o.a / 100 + difAng((k.a - o.a) / 100) * q.f;
        g.save(); g.translate(x, y); g.rotate(ang);
        g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(-20, -10, 42, 28);
        if (k.t) { g.fillStyle = Math.random() < 0.5 ? "#ffe14d" : "#ff9a3d"; g.beginPath(); g.moveTo(-22, -8); g.lineTo(-44 - Math.random() * 10, 0); g.lineTo(-22, 8); g.fill(); }
        g.fillStyle = "#101236"; for (const [wx, wy] of [[-16, -17], [8, -17], [-16, 9], [8, 9]]) g.fillRect(wx, wy, 12, 8);
        g.fillStyle = cor(k.c); g.beginPath(); g.roundRect(-22, -12, 44, 24, 8); g.fill(); g.lineWidth = 3; g.strokeStyle = "#101236"; g.stroke();
        g.fillStyle = "#101236"; g.fillRect(14, -8, 5, 16);
        g.restore();
        desenharBoneco(g, k.c, x, y, 12);
        if (k.g) { g.font = "24px sans-serif"; g.textAlign = "center"; g.fillStyle = "#ffe14d"; g.fillText("✶ ✶", x, y - 24); }
        g.font = "bold 19px Bricolage, sans-serif"; g.textAlign = "center"; g.lineWidth = 5; g.strokeStyle = "rgba(16,18,54,.85)"; g.fillStyle = "#fff";
        const ny = y < 70 ? y + 38 : y - 24; g.strokeText(k.n, x, ny); g.fillText(k.n, x, ny);
      }
    };
    requestAnimationFrame(quadro);
  }
  const E = root._k;
  E.r.por(v);
  root.querySelector("#k-info").textContent = `${v.total > 1 ? `Corrida ${v.i} de ${v.total} · ` : ""}${v.voltas} volta${v.voltas > 1 ? "s" : ""}`;
  const cont = root.querySelector("#k-cont");
  cont.hidden = !(v.fase === "largada" || v.fase === "resultado");
  if (v.fase === "largada") cont.innerHTML = `<b>${Math.max(1, Math.ceil(v.ms / (v.dur / 3 || 1000)))}</b><span>Preparar…</span>`;
  if (v.fase === "resultado") cont.innerHTML = `<b>Fim da corrida</b>${placarHTML(v.placar.slice(0, 5))}`;
  if (performance.now() - E.lado > 300) {
    E.lado = performance.now();
    root.querySelector("#k-lado").innerHTML = `<h3>Posições</h3><ol>${v.karts.map((k) => `<li class="${k.f ? "ok" : ""}"><span class="pos">${k.p}</span>${avatar(k.n, k.c)}<span class="nm">${esc(k.n)}</span><b>${k.f ? "🏁" : `${Math.min(v.voltas, k.v + 1)}/${v.voltas}`}</b></li>`).join("")}</ol>`;
  }
}

export function controle(root, v, api) {
  if (v.fase === "fim") { root.innerHTML = fimCel(v); return; }
  if (v.fase === "resultado") { root.innerHTML = `${barra(v)}<h2>Fim da corrida ${v.i}</h2><p class="grande">${v.posicao}º lugar</p><p>${v.pontos} pontos no total.</p>`; return; }
  if (!root.querySelector(".pad")) {
    root.innerHTML = `<div class="pad-info"><b id="kc-pos"></b><span id="kc-volta"></span></div><p class="dica" id="kc-estado"></p><div id="kc-pad"></div>`;
    montarPad(root.querySelector("#kc-pad"), {
      botoes: [{ id: "acel", rotulo: "Acelerar", cor: "#7cf5a8" }, { id: "item", rotulo: "Item", cor: "#ffe14d", classe: "peq" }, { id: "freio", rotulo: "Frear", cor: "#ff6ab8", classe: "peq" }],
      onMov: (x, y) => api.enviar({ t: "acao", a: "mov", x, y }),
      onBotao: (id, desceu) => { if (id === "item") { if (desceu) api.enviar({ t: "acao", a: "item" }); } else api.enviar({ t: "acao", a: id, on: desceu }); },
    });
  }
  root.querySelector("#kc-pos").textContent = `${v.posicao}º de ${v.n}`;
  root.querySelector("#kc-volta").textContent = v.terminou ? "Chegou!" : `Volta ${v.volta} de ${v.voltas}`;
  root.querySelector("#kc-estado").textContent = v.fase === "largada" ? "Preparar para a largada…" : v.terminou ? "Espere os outros terminarem." : "Aponte o joystick para onde quer ir.";
  const b = root.querySelector('.bt[data-id="item"]');
  b.textContent = v.item ? ITEM[v.item] : "Item";
  b.disabled = !v.item;
}
