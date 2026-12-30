import { esc, cor, barra, fimTela, fimCel, placarHTML } from "./util.js";

// ---------- tela: desenha a arena interpolando entre os últimos retratos do servidor ----------
export function tela(root, v) {
  if (v.fase === "fim") { root.innerHTML = fimTela(v); return; }
  if (v.fase === "resultado") { root.innerHTML = `<div class="jg"><h2 class="frase">Partida ${v.i} de ${v.total}</h2>${placarHTML(v.placar)}${barra(v)}</div>`; return; }
  let cv = root.querySelector("#a-cv");
  if (!cv) {
    root.innerHTML = `<div class="jg"><div class="jg-topo"><span id="a-vivos"></span><span>Fuja dos vermelhos!</span></div><div id="a-barra">${barra(v)}</div><canvas id="a-cv" class="arena" width="1000" height="1000"></canvas></div>`;
    cv = root.querySelector("#a-cv");
    const estado = { snaps: [] };
    root._arena = estado;
    const g = cv.getContext("2d");
    const quadro = () => {
      if (!cv.isConnected) return;
      requestAnimationFrame(quadro);
      const alvo = performance.now() - 130, s = estado.snaps;
      if (!s.length) return;
      let a = s[0], b = s[s.length - 1];
      for (let i = s.length - 1; i > 0; i--) if (s[i - 1].t <= alvo) { a = s[i - 1]; b = s[i]; break; }
      const f = b.t === a.t ? 1 : Math.max(0, Math.min(1, (alvo - a.t) / (b.t - a.t)));
      g.clearRect(0, 0, 1000, 1000);
      g.font = "bold 22px system-ui"; g.textAlign = "center";
      for (const [id, q] of b.m) {
        const p = a.m.get(id) ?? q;
        const x = p.x + (q.x - p.x) * f, y = p.y + (q.y - p.y) * f;
        g.beginPath(); g.arc(x, y, estado.r, 0, 7);
        g.fillStyle = q.p ? "#ff2d2d" : cor(q.c); g.fill();
        g.lineWidth = 4; g.strokeStyle = q.p ? "#101236" : "#fff"; g.stroke();
        g.fillStyle = "#fff"; g.fillText(q.n, x, y < 70 ? y + estado.r + 24 : y - estado.r - 8);
      }
    };
    requestAnimationFrame(quadro);
  }
  const e = root._arena;
  e.r = v.r;
  e.snaps.push({ t: performance.now(), m: new Map(v.j.map((j) => [j.id, j])) });
  if (e.snaps.length > 4) e.snaps.shift();
  root.querySelector("#a-vivos").textContent = `${v.vivos} sem contaminar`;
}

// ---------- celular: joystick ----------
export function controle(root, v, api) {
  if (v.fase === "fim") { root.innerHTML = fimCel(v); return; }
  if (v.fase === "resultado") { root.innerHTML = `${barra(v)}<h2>Partida ${v.i} de ${v.total} encerrada</h2><p class="grande">${v.pos}º lugar, ${v.pontos} pontos</p><p>A próxima começa em instantes.</p>`; return; }
  const papel = v.peg ? "Você é pegador! Contamine todo mundo." : "Fuja dos pegadores!";
  if (root.querySelector(".stick")) { // já montado: só atualiza o texto (não pode interromper o dedo no joystick)
    root.querySelector("#papel").textContent = papel;
    root.querySelector("#papel").classList.toggle("imp", v.peg);
    return;
  }
  root.innerHTML = `${barra(v)}<p class="papel-box ${v.peg ? "imp" : ""}" id="papel">${papel}</p>
    <div class="stick" id="st"><div class="knob" id="kn"></div></div>`;
  const st = root.querySelector("#st"), kn = root.querySelector("#kn");
  let ativo = false, x = 0, y = 0, enviado = [9, 9];
  const mover = (e) => {
    const r = st.getBoundingClientRect(), R = r.width / 2;
    let dx = (e.clientX - (r.left + R)) / R, dy = (e.clientY - (r.top + R)) / R;
    const n = Math.hypot(dx, dy); if (n > 1) { dx /= n; dy /= n; }
    x = dx; y = dy;
    kn.style.transform = `translate(${dx * R * 0.6}px, ${dy * R * 0.6}px)`;
  };
  st.onpointerdown = (e) => { e.preventDefault(); st.setPointerCapture(e.pointerId); ativo = true; mover(e); };
  st.onpointermove = (e) => ativo && mover(e);
  st.onpointerup = st.onpointercancel = () => { ativo = false; x = y = 0; kn.style.transform = ""; };
  const loop = setInterval(() => {
    if (!st.isConnected) return clearInterval(loop);
    const qx = Math.round(x * 20) / 20, qy = Math.round(y * 20) / 20;
    if (qx !== enviado[0] || qy !== enviado[1]) { enviado = [qx, qy]; api.enviar({ t: "acao", a: "mov", x: qx, y: qy }); }
  }, 100); // no máximo 10 mensagens por segundo, só quando muda
}
