import { esc, barra, fimTela, placarHTML, avatar, retratos, desenharBoneco, bonecos, relogio } from "./util.js";
import { montarPad } from "./pad.js";

const TIME = [{ nome: "Rosa", cor: "#ff6ab8" }, { nome: "Ciano", cor: "#4de1ff" }];

function campo(g, gy0, gy1) {
  for (let k = 0; k < 10; k++) { g.fillStyle = k % 2 ? "#3fae5f" : "#49b969"; g.fillRect(k * 160, 0, 160, 900); }
  g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 5;
  g.strokeRect(4, 4, 1592, 892);
  g.beginPath(); g.moveTo(800, 4); g.lineTo(800, 896); g.stroke();
  g.beginPath(); g.arc(800, 450, 120, 0, 7); g.stroke(); g.beginPath(); g.arc(800, 450, 8, 0, 7); g.fillStyle = "#fff"; g.fill();
  g.strokeRect(4, 210, 220, 480); g.strokeRect(1376, 210, 220, 480);
  for (const [x, lado, c] of [[0, 1, TIME[0].cor], [1600, -1, TIME[1].cor]]) {
    g.fillStyle = c + "55"; g.fillRect(lado === 1 ? x : x - 34, gy0, 34, gy1 - gy0);
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2;
    for (let y = gy0 + 20; y < gy1; y += 22) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + lado * 34, y); g.stroke(); }
    g.fillStyle = "#fff"; for (const y of [gy0, gy1]) { g.beginPath(); g.arc(x + lado * 4, y, 11, 0, 7); g.fill(); }
  }
}

export function tela(root, v) {
  if (v.fase === "fim") {
    const titulo = v.venc === -1 ? "Empate!" : `Time ${TIME[v.venc].nome} venceu!`;
    const art = v.art.length ? `<h3>Artilheiros</h3>${placarHTML(v.art)}` : "";
    root.innerHTML = `<div class="jg"><h2 class="frase">${titulo}</h2><p class="regras-tela">Rosa ${v.gols[0]} x ${v.gols[1]} Ciano</p><div class="quiz-corpo">${art ? `<div class="lado">${art}</div>` : ""}</div><p class="dica-tela">O VIP escolhe o próximo jogo no celular.</p></div>`;
    root._f = null;
    return;
  }
  if (!root.querySelector("#f-cv")) {
    bonecos();
    root.innerHTML = `<div class="campo-tela"><div class="hud hud-placar"><span class="time-chip" style="--c:${TIME[0].cor}">Rosa <b id="f-g0">0</b></span><span id="f-rel" class="hud-relogio"></span><span class="time-chip" style="--c:${TIME[1].cor}"><b id="f-g1">0</b> Ciano</span></div>
      <div class="palco-jogo so"><canvas id="f-cv" class="campo16" width="1600" height="900"></canvas><div class="aviso-meio" id="f-gol" hidden></div></div></div>`;
    const cv = root.querySelector("#f-cv"), g = cv.getContext("2d");
    const E = (root._f = { r: retratos() });
    const quadro = () => {
      if (!cv.isConnected) return;
      requestAnimationFrame(quadro);
      const q = E.r.entre(90);
      if (!q) return;
      const s = q.novo.d;
      campo(g, s.gy0, s.gy1);
      const antes = new Map(q.a.j.map((p) => [p.id, p]));
      g.textAlign = "center"; g.font = "bold 22px Bricolage, sans-serif";
      for (const p of q.b.j) {
        const o = antes.get(p.id) ?? p, x = o.x + (p.x - o.x) * q.f, y = o.y + (p.y - o.y) * q.f;
        g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.ellipse(x, y + 22, s.r, s.r * 0.6, 0, 0, 7); g.fill();
        if (p.s) { g.strokeStyle = "#ffe14d"; g.lineWidth = 6; g.beginPath(); g.arc(x, y, s.r + 8, 0, 7); g.stroke(); }
        g.fillStyle = TIME[p.t].cor; g.beginPath(); g.arc(x, y, s.r + (p.k ? 4 : 0), 0, 7); g.fill();
        desenharBoneco(g, p.c, x, y, s.r - 7);
        g.lineWidth = 3; g.strokeStyle = "#101236"; g.beginPath(); g.arc(x, y, s.r, 0, 7); g.stroke();
        g.lineWidth = 5; g.strokeStyle = "rgba(16,18,54,.8)"; g.fillStyle = "#fff"; g.strokeText(p.n, x, y + s.r + 24); g.fillText(p.n, x, y + s.r + 24);
      }
      const bx = q.a.bola.x + (q.b.bola.x - q.a.bola.x) * q.f, by = q.a.bola.y + (q.b.bola.y - q.a.bola.y) * q.f;
      g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.ellipse(bx, by + 14, s.rb, s.rb * 0.6, 0, 0, 7); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(bx, by, s.rb, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = "#101236"; g.stroke();
      g.fillStyle = "#101236"; g.beginPath(); g.arc(bx, by, s.rb * 0.38, 0, 7); g.fill();
      for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283 + (bx + by) / 60; g.beginPath(); g.arc(bx + Math.cos(a) * s.rb * 0.78, by + Math.sin(a) * s.rb * 0.78, 3.2, 0, 7); g.fill(); }
    };
    requestAnimationFrame(quadro);
  }
  root._f.r.por(v);
  root.querySelector("#f-g0").textContent = v.gols[0];
  root.querySelector("#f-g1").textContent = v.gols[1];
  root.querySelector("#f-rel").textContent = relogio(v.ms);
  const gol = root.querySelector("#f-gol");
  gol.hidden = v.fase !== "gol";
  if (v.fase === "gol" && v.marcou) gol.innerHTML = `<b>GOL!</b><span>${v.marcou.contra ? `Gol contra de ${esc(v.marcou.nome)}` : v.marcou.nome ? esc(v.marcou.nome) : ""} · Time ${TIME[v.marcou.time].nome}</span>`;
}

export function controle(root, v, api) {
  if (v.fase === "fim") {
    root._f = null;
    const q = v.venc === -1 ? "Empate!" : v.venc === v.time ? "Seu time venceu!" : "Seu time perdeu.";
    root.innerHTML = `<h2>${q}</h2><p class="grande">Rosa ${v.gols[0]} x ${v.gols[1]} Ciano</p><p>Você fez ${v.meus} gol${v.meus === 1 ? "" : "s"} e tem ${v.pontos} pontos.</p>`;
    return;
  }
  if (!root.querySelector(".pad")) {
    root.innerHTML = `<div class="pad-info"><span class="time-chip" style="--c:${TIME[v.time].cor}">Você: ${TIME[v.time].nome}</span><b id="fc-placar"></b></div><p class="dica" id="fc-estado"></p><div id="fc-pad"></div>`;
    montarPad(root.querySelector("#fc-pad"), {
      botoes: [{ id: "chute", rotulo: "Chutar", cor: "#ffe14d" }, { id: "correr", rotulo: "Pique", cor: "#4de1ff", classe: "peq" }],
      onMov: (x, y) => api.enviar({ t: "acao", a: "mov", x, y }),
      onBotao: (id, desceu) => desceu && api.enviar({ t: "acao", a: id }),
    });
  }
  root.querySelector("#fc-placar").textContent = `${v.gols[0]} x ${v.gols[1]}`;
  root.querySelector("#fc-estado").textContent = v.fase === "gol" ? "Gol! Voltando ao centro…" : "Joystick para andar. Chutar perto da bola manda na direção do joystick.";
}
