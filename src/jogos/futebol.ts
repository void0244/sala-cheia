import { Game, Ctx, placar, posicao, restante, ajuste, shuffle, limiar } from "./tipos";

// Futebol de botão: dois times num campo visto de cima. Joystick para andar, botões para chutar e correr.
const W = 1600, H = 900, RP = 28, RB = 17, GY0 = 290, GY1 = 610;
const VEL = 300, ACEL = 1800, SPRINT = 1.6, T_SPRINT = 800, CD_SPRINT = 3000, CHUTE = 1150, ALCANCE = RP + RB + 18, T_GOL = 3500;
type Jog = { x: number; y: number; vx: number; vy: number; dx: number; dy: number; corre: number; espera: number; chutou: number };
type St = {
  fase: "jogando" | "gol" | "fim"; eq: Record<string, 0 | 1>; j: Record<string, Jog>; bola: { x: number; y: number; vx: number; vy: number };
  gols: [number, number]; art: Record<string, number>; ultimo: string | null; marcou: { id: string | null; time: 0 | 1; contra: boolean } | null;
  pontos: Record<string, number>; ult: number; fim: number | null; dur: number; resta: number; volta: number;
};
const lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function posicionar(st: St) {
  const times: string[][] = [[], []];
  for (const [id, e] of Object.entries(st.eq)) times[e].push(id);
  for (const e of [0, 1]) {
    const n = times[e].length;
    times[e].forEach((id, k) => {
      const col = k < 5 ? 0 : k < 10 ? 1 : 2, linha = k % 5, porCol = Math.min(5, n - col * 5);
      const x = W / 2 - (200 + col * 190), y = H / 2 + (linha - (porCol - 1) / 2) * 150;
      st.j[id] = { ...st.j[id], x: e === 0 ? x : W - x, y, vx: 0, vy: 0 };
    });
  }
  st.bola = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
  st.ultimo = null;
}

function passo(st: St, h: number, agora: number) {
  const ids = Object.keys(st.j);
  for (const id of ids) {
    const p = st.j[id], v = VEL * (agora < p.corre ? SPRINT : 1);
    const ax = p.dx * v - p.vx, ay = p.dy * v - p.vy, m = Math.hypot(ax, ay), passoV = ACEL * h;
    if (m > passoV) { p.vx += (ax / m) * passoV; p.vy += (ay / m) * passoV; } else { p.vx += ax; p.vy += ay; }
    p.x = lim(p.x + p.vx * h, RP, W - RP); p.y = lim(p.y + p.vy * h, RP, H - RP);
  }
  for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
    const p = st.j[ids[a]], q = st.j[ids[b]], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d >= 2 * RP) continue;
    const e = (2 * RP - d) / 2;
    p.x -= (dx / d) * e; p.y -= (dy / d) * e; q.x += (dx / d) * e; q.y += (dy / d) * e;
  }
  const bl = st.bola;
  for (const id of ids) {
    const p = st.j[id], dx = bl.x - p.x, dy = bl.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d >= RP + RB) continue;
    const nx = dx / d, ny = dy / d;
    bl.x = p.x + nx * (RP + RB); bl.y = p.y + ny * (RP + RB);
    const empurra = Math.max(0, p.vx * nx + p.vy * ny) * 1.12 + 40, atual = bl.vx * nx + bl.vy * ny;
    if (atual < empurra) { bl.vx += (empurra - atual) * nx; bl.vy += (empurra - atual) * ny; st.ultimo = id; }
  }
  for (const [tx, ty] of [[0, GY0], [0, GY1], [W, GY0], [W, GY1]]) { // traves
    const dx = bl.x - tx, dy = bl.y - ty, d = Math.hypot(dx, dy);
    if (d < RB + 9 && d > 0) { const nx = dx / d, ny = dy / d, vn = bl.vx * nx + bl.vy * ny; bl.x = tx + nx * (RB + 9); bl.y = ty + ny * (RB + 9); if (vn < 0) { bl.vx -= 1.8 * vn * nx; bl.vy -= 1.8 * vn * ny; } }
  }
  bl.x += bl.vx * h; bl.y += bl.vy * h;
  if (bl.y < RB) { bl.y = RB; bl.vy = Math.abs(bl.vy) * 0.85; }
  if (bl.y > H - RB) { bl.y = H - RB; bl.vy = -Math.abs(bl.vy) * 0.85; }
  const noGol = bl.y > GY0 && bl.y < GY1;
  if (!noGol && bl.x < RB) { bl.x = RB; bl.vx = Math.abs(bl.vx) * 0.85; }
  if (!noGol && bl.x > W - RB) { bl.x = W - RB; bl.vx = -Math.abs(bl.vx) * 0.85; }
  const f = Math.exp(-0.85 * h);
  bl.vx *= f; bl.vy *= f;
}

export const futebol: Game = {
  id: "futebol",
  nome: "Futebol",
  desc: "Dois times, uma bola. Joystick para correr, botões para chutar e dar pique.",
  min: 2,
  regras: "A sala se divide em dois times (Rosa e Ciano). Use o joystick para se mover, o botão Chutar perto da bola e o botão Pique para correr mais. Quem fizer mais gols até o fim do tempo vence.",
  ajustes: [{ chave: "minutos", rotulo: "Minutos", opcoes: [2, 3, 5, 8], padrao: 3 }],
  tickMs: 40,

  start(c) {
    const ids = shuffle(c.players.map((p) => p.id));
    const dur = Math.round(ajuste(c, "minutos", 3) * 60000 * c.k);
    const st = {
      fase: "jogando", eq: Object.fromEntries(ids.map((id, k) => [id, (k % 2) as 0 | 1])), j: {}, gols: [0, 0], art: {}, marcou: null,
      pontos: Object.fromEntries(ids.map((id) => [id, 0])), ult: c.now, fim: c.now + dur, dur, resta: dur, volta: 0,
    } as unknown as St;
    for (const id of ids) st.j[id] = { x: 0, y: 0, vx: 0, vy: 0, dx: 0, dy: 0, corre: 0, espera: 0, chutou: 0 };
    posicionar(st);
    return st;
  },

  chave: (st: St) => `${st.fase}:${st.gols[0]}:${st.gols[1]}`,
  deadline: (st: St) => st.fim,
  deslocar(st: St, ms: number) { st.volta += ms; for (const p of Object.values(st.j)) { p.corre += ms; p.espera += ms; p.chutou += ms; } },

  act(st: St, c, pid, m) {
    const p = st.j[pid];
    if (!p || st.fase === "fim") return;
    if (m.a === "mov") {
      let x = Number(m.x), y = Number(m.y);
      if (!isFinite(x) || !isFinite(y)) return;
      const n = Math.hypot(x, y);
      if (n > 1) { x /= n; y /= n; }
      p.dx = x; p.dy = y;
    } else if (m.a === "correr" && c.now >= p.espera) { p.corre = c.now + T_SPRINT; p.espera = c.now + CD_SPRINT; }
    else if (m.a === "chute" && st.fase === "jogando") {
      p.chutou = c.now + 200;
      const dx = st.bola.x - p.x, dy = st.bola.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d > ALCANCE) return;
      const mira = Math.hypot(p.dx, p.dy) > 0.25;
      const ux = mira ? p.dx : dx / d, uy = mira ? p.dy : dy / d, n = Math.hypot(ux, uy) || 1;
      st.bola.vx = (ux / n) * CHUTE; st.bola.vy = (uy / n) * CHUTE; st.ultimo = pid;
    }
  },

  tick(st: St, c) {
    if (st.fase === "fim") return;
    const dt = Math.max(0, Math.min(0.1, (c.now - st.ult) / 1000));
    st.ult = c.now;
    if (st.fase === "gol") {
      if (c.now >= st.volta) { st.fase = "jogando"; st.marcou = null; st.fim = c.now + st.resta; posicionar(st); }
      return;
    }
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let k = 0; k < n; k++) {
      passo(st, h, c.now);
      const bl = st.bola;
      if ((bl.x < -RB || bl.x > W + RB) && bl.y > GY0 - RB && bl.y < GY1 + RB) {
        const time: 0 | 1 = bl.x < 0 ? 1 : 0;
        st.gols[time]++;
        const quem = st.ultimo, contra = !!quem && st.eq[quem] !== time;
        if (quem && !contra) st.art[quem] = (st.art[quem] ?? 0) + 1;
        st.marcou = { id: quem, time, contra };
        st.resta = Math.max(0, (st.fim ?? c.now) - c.now);
        st.fase = "gol"; st.volta = c.now + Math.round(T_GOL * c.k); st.fim = st.volta;
        return;
      }
    }
    if (c.now >= (st.fim ?? 0)) {
      const venc = st.gols[0] === st.gols[1] ? -1 : st.gols[0] > st.gols[1] ? 0 : 1;
      for (const [id, e] of Object.entries(st.eq)) st.pontos[id] = (e === venc ? 300 : venc === -1 ? 100 : 0) + (st.art[id] ?? 0) * 200;
      st.fase = "fim"; st.fim = null;
    }
  },

  // Um bot de cada time fica de goleiro; os outros buscam a bola por trás e chutam para o gol.
  bot(st: St, c, id) {
    const p = st.j[id], time = st.eq[id];
    if (!p || st.fase !== "jogando") return null;
    const bl = st.bola, golAdv = [time === 0 ? W + 20 : -20, H / 2], meuGol = time === 0 ? 70 : W - 70;
    const meusBots = c.players.filter((q) => q.bot && st.eq[q.id] === time).map((q) => q.id).sort();
    const perto = Math.hypot(bl.x - p.x, bl.y - p.y);
    const goleiro = meusBots[0] === id && meusBots.length + c.players.filter((q) => !q.bot && st.eq[q.id] === time).length > 2;
    let ax = golAdv[0] - bl.x, ay = golAdv[1] - bl.y; const an = Math.hypot(ax, ay) || 1; ax /= an; ay /= an;
    // só os dois mais próximos disputam a bola; os outros abrem o jogo (evita o bolo)
    const fila = meusBots.filter((x) => !(goleiro && x === id) && x !== (meusBots.length > 2 ? meusBots[0] : "")).sort((x, y) => Math.hypot(st.j[x].x - bl.x, st.j[x].y - bl.y) - Math.hypot(st.j[y].x - bl.x, st.j[y].y - bl.y));
    const vez = fila.indexOf(id);
    let tx: number, ty: number;
    if (goleiro && perto > 230) { tx = meuGol; ty = lim(bl.y, GY0 + 20, GY1 - 20); }
    else if (vez >= 2) { // apoio: espalhados à frente e atrás da bola
      const k = vez - 2, lado = k % 2 ? 1 : -1;
      tx = lim(bl.x + (time === 0 ? 1 : -1) * (k % 4 < 2 ? 260 : -320), 120, W - 120);
      ty = lim(H / 2 + lado * (170 + 110 * Math.floor(k / 4)), 80, H - 80);
    } else {
      const atras = (p.x - bl.x) * ax + (p.y - bl.y) * ay < 0; // já está atrás da bola em relação ao gol
      const folga = atras ? RP : 110 + limiar(id, "f", 0, 60);
      tx = bl.x - ax * folga; ty = bl.y - ay * folga + (atras ? 0 : (p.y < bl.y ? -60 : 60));
    }
    let dx = tx - p.x, dy = ty - p.y; const dn = Math.hypot(dx, dy) || 1;
    dx /= dn; dy /= dn; if (dn < 12) { dx = 0; dy = 0; }
    const acoes: any[] = [{ a: "mov", x: dx, y: dy }];
    const deFrente = ((bl.x - p.x) * ax + (bl.y - p.y) * ay) / (perto || 1);
    if (perto < ALCANCE && c.now > p.chutou && (deFrente > 0.1 || Math.random() < 0.08)) {
      const erro = (Math.random() - 0.5) * (deFrente > 0.1 ? 0.4 : 1.6); // chutão para tirar a bola do bolo
      acoes.push({ a: "mov", x: ax * Math.cos(erro) - ay * Math.sin(erro), y: ax * Math.sin(erro) + ay * Math.cos(erro) }, { a: "chute" });
    } else if (perto > 260 && Math.random() < 0.04) acoes.push({ a: "correr" });
    return acoes;
  },

  view(st: St, c: Ctx, pid) {
    const lista = placar(st.pontos, c);
    const venc = st.gols[0] === st.gols[1] ? -1 : st.gols[0] > st.gols[1] ? 0 : 1;
    const quem = (id: string | null) => c.players.find((p) => p.id === id);
    if (st.fase === "fim") {
      const art = c.players.filter((p) => st.art[p.id]).map((p) => ({ id: p.id, name: p.name, color: p.color, pontos: st.art[p.id] })).sort((a, b) => b.pontos - a.pontos).slice(0, 5);
      return pid === null ? { fase: "fim", gols: st.gols, venc, art, placar: lista.slice(0, 12) } : { fase: "fim", gols: st.gols, venc, time: st.eq[pid], meus: st.art[pid] ?? 0, pos: posicao(lista, pid), pontos: st.pontos[pid] ?? 0, n: lista.length };
    }
    const marcou = st.marcou ? { nome: quem(st.marcou.id)?.name ?? "", time: st.marcou.time, contra: st.marcou.contra } : null;
    const base = { fase: st.fase, gols: st.gols, ms: st.fase === "gol" ? st.resta : restante(st.fim, c), dur: st.dur, marcou };
    if (pid === null) {
      return { ...base, w: W, h: H, gy0: GY0, gy1: GY1, r: RP, rb: RB, bola: { x: Math.round(st.bola.x), y: Math.round(st.bola.y) },
        j: Object.entries(st.j).map(([id, p]) => ({ id, n: quem(id)?.name ?? "?", c: quem(id)?.color ?? 0, x: Math.round(p.x), y: Math.round(p.y), t: st.eq[id], s: c.now < p.corre ? 1 : 0, k: c.now < p.chutou ? 1 : 0 })) };
    }
    return { ...base, time: st.eq[pid], meus: st.art[pid] ?? 0 };
  },
};
