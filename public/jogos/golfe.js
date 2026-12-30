import { esc, cor, barra, fimTela, fimCel, avatar, retratos, desenharBoneco, bonecos } from "./util.js";

// Cone de mira (setor circular): quanto mais forte, mais comprido e mais vermelho.
export function cone(g, x, y, ang, forca, alcance) {
  const meia = 0.24 - forca * 0.1, R = 46 + forca * alcance;
  const c = forca < 0.45 ? "#7cf5a8" : forca < 0.75 ? "#ffe14d" : "#ff5c5c";
  const grad = g.createRadialGradient(x, y, 0, x, y, R);
  grad.addColorStop(0, c + "f0"); grad.addColorStop(1, c + "30");
  g.beginPath(); g.moveTo(x, y); g.arc(x, y, R, ang - meia, ang + meia); g.closePath();
  g.fillStyle = grad; g.fill(); g.lineWidth = 3; g.strokeStyle = c; g.stroke();
  g.setLineDash([14, 10]); g.strokeStyle = "#fff"; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * R, y + Math.sin(ang) * R); g.stroke(); g.setLineDash([]);
  const px = x + Math.cos(ang) * (R + 18), py = y + Math.sin(ang) * (R + 18);
  g.beginPath(); g.moveTo(px, py); g.lineTo(px - Math.cos(ang - 0.5) * 24, py - Math.sin(ang - 0.5) * 24); g.lineTo(px - Math.cos(ang + 0.5) * 24, py - Math.sin(ang + 0.5) * 24); g.closePath(); g.fillStyle = "#fff"; g.fill();
}

function pista(g, bu, t) {
  g.fillStyle = "#1d5c3a"; g.fillRect(0, 0, 1600, 900);
  g.fillStyle = "rgba(255,255,255,.05)";
  for (let y = 30; y < 900; y += 60) for (let x = (y / 60) % 2 ? 60 : 20; x < 1600; x += 90) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  const xy = (i) => [(i % 16) * 100, Math.floor(i / 16) * 100];
  g.fillStyle = "rgba(0,0,0,.25)"; for (const i of bu.celulas) { const [x, y] = xy(i); g.fillRect(x, y + 10, 100, 100); }
  for (const i of bu.celulas) { const [x, y] = xy(i); g.fillStyle = ((i % 16) + Math.floor(i / 16)) % 2 ? "#4bbd6c" : "#45b265"; g.fillRect(x, y, 100, 100); }
  for (const [x, y, w, h] of bu.areia) { g.fillStyle = "#e9cf8e"; g.beginPath(); g.roundRect(x, y, w, h, 24); g.fill(); g.fillStyle = "#c9a862"; for (let k = 0; k < 14; k++) g.fillRect(x + 12 + ((k * 37) % (w - 24)), y + 12 + ((k * 23) % (h - 24)), 4, 4); }
  for (const [x, y, w, h] of bu.agua) {
    g.fillStyle = "#2a8fd6"; g.beginPath(); g.roundRect(x, y, w, h, 20); g.fill(); g.lineWidth = 4; g.strokeStyle = "#bfe6ff";
    for (let k = 0; k < 3; k++) { const yy = y + 20 + k * 24, f = (t * 30 + k * 17) % 20; g.beginPath(); g.moveTo(x + 10 + f, yy); g.quadraticCurveTo(x + 22 + f, yy - 8, x + 34 + f, yy); g.stroke(); }
  }
  for (const q of bu.impulsos) {
    const [x, y, w, h] = q.r, cx = x + w / 2, cy = y + h / 2, a = Math.atan2(q.dy, q.dx);
    g.save(); g.translate(cx, cy); g.rotate(a); g.fillStyle = "rgba(255,225,77,.35)"; g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = "#ffe14d"; g.lineWidth = 7; g.lineJoin = "round";
    for (let k = -1; k <= 1; k++) { const o = k * 18 + ((t * 40) % 18); g.beginPath(); g.moveTo(o - 8, -16); g.lineTo(o + 6, 0); g.lineTo(o - 8, 16); g.stroke(); }
    g.restore();
  }
  g.lineCap = "round";
  for (const [desloca, larg, c] of [[8, 18, "rgba(0,0,0,.28)"], [0, 18, "#c9a46b"], [-3, 9, "#f7e2b0"]]) {
    g.strokeStyle = c; g.lineWidth = larg; g.beginPath();
    for (const [x1, y1, x2, y2] of bu.paredes) { g.moveTo(x1, y1 + desloca); g.lineTo(x2, y2 + desloca); }
    g.stroke();
  }
  for (const u of bu.bumpers) {
    g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.arc(u.x, u.y + 7, u.r, 0, 7); g.fill();
    g.fillStyle = "#ff6ab8"; g.beginPath(); g.arc(u.x, u.y, u.r, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = "#fff"; g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(u.x, u.y, u.r * 0.35, 0, 7); g.fill();
  }
}
function moinhos(g, bu, t) {
  for (const m of bu.moinhos) {
    g.save(); g.translate(m.x, m.y); g.rotate(m.a0 + m.v * t);
    g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(-m.l, -4, 2 * m.l, 18);
    for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? "#fff" : "#ff5c5c"; g.fillRect(-m.l + (k * m.l) / 3, -9, m.l / 3, 18); }
    g.restore();
    g.fillStyle = "#101236"; g.beginPath(); g.arc(m.x, m.y, 12, 0, 7); g.fill();
  }
}

// ---------- tela ----------
export function tela(root, v) {
  if (v.fase === "fim") { root.innerHTML = fimTela(v); root._g = null; return; }
  if (!root.querySelector("#g-cv")) {
    bonecos();
    root.innerHTML = `<div class="campo-tela"><div class="hud"><span id="g-info"></span><span id="g-vez" class="hud-destaque"></span><span id="g-afund"></span></div><div id="g-barra"></div>
      <div class="palco-jogo"><canvas id="g-cv" class="campo16" width="1600" height="900"></canvas><aside class="lado-jogo" id="g-lado"></aside></div></div>`;
    const cv = root.querySelector("#g-cv"), g = cv.getContext("2d");
    const E = (root._g = { r: retratos(), mira: null, lado: 0, v: null });
    const quadro = () => {
      if (!cv.isConnected) return;
      requestAnimationFrame(quadro);
      const q = E.r.entre(90);
      if (!q) return;
      const s = q.novo.d, bu = s.buraco, t = s.t + (performance.now() - q.novo.t) / 1000 - 0.09;
      pista(g, bu, t);
      // buraco com bandeira
      const [hx, hy] = bu.hole;
      g.fillStyle = "#101236"; g.beginPath(); g.arc(hx, hy, s.rh, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = "#fff"; g.beginPath(); g.arc(hx, hy, s.rh + 3, 0, 7); g.stroke();
      g.strokeStyle = "#fff"; g.lineWidth = 5; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx, hy - 78); g.stroke();
      g.fillStyle = "#ff5c5c"; g.beginPath(); g.moveTo(hx, hy - 80); g.lineTo(hx + 46, hy - 64); g.lineTo(hx, hy - 48); g.fill();
      g.fillStyle = "#fff"; g.font = "bold 18px Bricolage, sans-serif"; g.textAlign = "center"; g.fillText(String(s.i), hx + 16, hy - 58);
      moinhos(g, bu, t);
      // bolas
      const antes = new Map(q.a.bolas.map((b) => [b.id, b]));
      const pulso = 4 + Math.sin(performance.now() / 180) * 3;
      for (const b of [...q.b.bolas].sort((x, y) => Number(x.id === s.vez.id) - Number(y.id === s.vez.id))) {
        if (b.f) continue;
        const p = antes.get(b.id) ?? b, x = p.x + (b.x - p.x) * q.f, y = p.y + (b.y - p.y) * q.f, meu = b.id === s.vez.id;
        g.globalAlpha = meu ? 1 : 0.55;
        g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.arc(x, y + 6, s.r, 0, 7); g.fill();
        desenharBoneco(g, b.c, x, y, s.r); g.lineWidth = 3; g.strokeStyle = "#fff"; g.beginPath(); g.arc(x, y, s.r, 0, 7); g.stroke();
        g.globalAlpha = 1;
        if (meu) {
          g.lineWidth = 4; g.strokeStyle = "#ffe14d"; g.beginPath(); g.arc(x, y, s.r + 6 + pulso, 0, 7); g.stroke();
          if (s.fase === "mirando" && E.mira && performance.now() - E.mira.em < 1500) cone(g, x, y, E.mira.ang, E.mira.forca, 420);
          g.font = "bold 24px Bricolage, sans-serif"; g.lineWidth = 6; g.strokeStyle = "rgba(16,18,54,.85)"; g.fillStyle = "#fff";
          const ny = y < 60 ? y + 52 : y - 30; g.strokeText(b.n, x, ny); g.fillText(b.n, x, ny);
        }
      }
    };
    requestAnimationFrame(quadro);
  }
  const E = root._g;
  if (E.v && (E.v.fase !== v.fase || E.v.vez.id !== v.vez.id)) E.mira = null;
  E.v = v; E.r.por(v);
  root.querySelector("#g-info").textContent = `Buraco ${v.i} de ${v.total} · Par ${v.par}`;
  root.querySelector("#g-vez").innerHTML = v.fase === "resultado" ? "Resultado do buraco" : `${avatar(v.vez.name, v.vez.color)} Vez de ${esc(v.vez.name)} <small>${v.vez.restam} tacada${v.vez.restam === 1 ? "" : "s"}</small>`;
  root.querySelector("#g-afund").textContent = `${v.afundaram ?? v.bolas.filter((b) => b.f).length} de ${v.bolas.length} no buraco`;
  const k = `${v.fase}:${v.i}:${v.vez.id}:${v.vez.restam}`;
  if (root.dataset.k !== k) { root.dataset.k = k; root.querySelector("#g-barra").innerHTML = v.fase === "rolando" ? `<div class="barra"></div>` : barra(v); }
  if (performance.now() - E.lado > 250 || v.fase !== "rolando") {
    E.lado = performance.now();
    const lista = v.fase === "resultado" && v.res
      ? v.res.map((p, n) => `<li><span class="pos">${n + 1}</span>${avatar(p.name, p.color)}<span class="nm">${esc(p.name)}</span><small>${p.afundou ? p.golpes + " tac." : "não entrou"}</small><b>${p.pontos}</b></li>`).join("")
      : v.bolas.map((b) => `<li class="${b.f ? "ok" : ""}${b.id === v.vez.id ? " vez" : ""}">${avatar(b.n, b.c)}<span class="nm">${esc(b.n)}</span><b>${b.g}/${v.limite}${b.f ? " ✓" : ""}</b></li>`).join("");
    root.querySelector("#g-lado").innerHTML = `<h3>${v.fase === "resultado" ? "Placar" : "Tacadas"}</h3><ol>${lista}</ol>`;
  }
}
export function fx(root, p) {
  if (p.k === "mira" && root._g) root._g.mira = p.forca > 0.01 ? { ang: p.ang, forca: p.forca, em: performance.now() } : null;
}

// ---------- celular ----------
export function controle(root, v, api) {
  if (v.fase === "fim") { root.innerHTML = fimCel(v); root._golfe = null; return; }
  if (v.fase === "resultado") {
    root._golfe = null;
    root.innerHTML = `${barra(v)}<h2>${v.afundou ? "Acertou o buraco!" : "Não entrou desta vez"}</h2><p class="grande">${v.afundou ? `+${v.ganho} pontos` : "0 pontos"}</p><p>${v.golpes} tacada${v.golpes === 1 ? "" : "s"}. Total: ${v.pontos} pontos (${v.pos}º lugar).</p>`;
    return;
  }
  if (!root._golfe || root._golfe.i !== v.i) {
    root.innerHTML = `<div id="gc-barra"></div><p class="dica" id="gc-info"></p><div class="golfe-status"><b id="gc-golpes"></b></div>
      <p class="grande" id="gc-estado"></p><canvas class="mira-cv" id="gc-cv" width="600" height="600" aria-label="Arraste para trás e solte para dar a tacada"></canvas>
      <div class="forca"><i id="gc-forca"></i></div>`;
    const E = (root._golfe = { i: v.i, v, arrasto: null, ultimo: 0 });
    const cv = root.querySelector("#gc-cv"), g = cv.getContext("2d"), forcaEl = root.querySelector("#gc-forca");
    const desenha = (ang, forca) => {
      g.clearRect(0, 0, 600, 600);
      g.lineWidth = 3; g.strokeStyle = "rgba(255,255,255,.25)";
      for (const r of [90, 170, 250]) { g.beginPath(); g.arc(300, 300, r, 0, 7); g.stroke(); }
      if (forca > 0.01) cone(g, 300, 300, ang, forca, 210);
      g.beginPath(); g.arc(300, 300, 30, 0, 7); g.fillStyle = "#fff"; g.fill(); g.lineWidth = 6; g.strokeStyle = "#101236"; g.stroke();
      forcaEl.style.transform = `scaleX(${forca})`;
    };
    E.desenha = desenha; desenha(0, 0);
    const calcula = (e) => {
      const r = cv.getBoundingClientRect(), alc = r.width * 0.45;
      const dx = E.arrasto.x - e.clientX, dy = E.arrasto.y - e.clientY; // a bola vai no sentido contrário ao arrasto
      return { ang: Math.atan2(dy, dx), forca: Math.min(1, Math.hypot(dx, dy) / alc) };
    };
    const pode = () => E.v.suaVez && !E.v.pausado;
    const manda = (a, f) => api.enviar({ t: "acao", a: "mira", ang: a, forca: f });
    cv.onpointerdown = (e) => { if (!pode()) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); E.arrasto = { x: e.clientX, y: e.clientY }; };
    cv.onpointermove = (e) => {
      if (!E.arrasto) return;
      const { ang, forca } = calcula(e); desenha(ang, forca);
      if (performance.now() - E.ultimo > 70) { E.ultimo = performance.now(); manda(ang, forca); }
    };
    const solta = (e) => {
      if (!E.arrasto) return;
      const { ang, forca } = e.type === "pointercancel" ? { ang: 0, forca: 0 } : calcula(e);
      E.arrasto = null; desenha(0, 0); manda(0, 0);
      if (forca >= 0.05 && pode()) { navigator.vibrate?.(20); api.enviar({ t: "acao", a: "tacada", ang, forca }); E.v = { ...E.v, suaVez: false }; cv.classList.add("inativa"); }
    };
    cv.onpointerup = cv.onpointercancel = solta;
  }
  const E = root._golfe;
  const virou = v.suaVez && !E.v.suaVez;
  E.v = v;
  root.querySelector("#gc-barra").innerHTML = v.fase === "mirando" ? barra(v) : "";
  root.querySelector("#gc-info").textContent = `Buraco ${v.i} de ${v.total} · Par ${v.par}`;
  root.querySelector("#gc-golpes").textContent = `Tacadas: ${v.golpes} de ${v.limite}`;
  root.querySelector("#gc-estado").textContent = v.suaVez ? "Sua vez! Arraste para trás e solte." : v.afundou ? "Você já acertou o buraco." : v.esgotou ? "Suas tacadas acabaram." : v.fase === "rolando" && v.vez.name ? `Bola de ${v.vez.name} rolando…` : `Vez de ${v.vez.name}.`;
  root.querySelector("#gc-cv").classList.toggle("inativa", !v.suaVez);
  if (!v.suaVez) { E.arrasto = null; E.desenha(0, 0); }
  if (virou) navigator.vibrate?.([30, 60, 30]);
}
