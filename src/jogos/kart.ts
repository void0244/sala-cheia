import { Game, Ctx, placar, posicao, restante, ajuste, shuffle, limiar } from "./tipos";

// Corrida de kart vista de cima, com pista fechada sorteada, caixas de itens e voltas.
const W = 1600, H = 900, LARG = 132, RK = 17, AMOSTRAS = 12;
const VMAX = 400, VTURBO = 600, VGRAMA = 170, ACEL = 430, GIRO = 3.6, T_LARGADA = 3000, T_MAX = 180000, T_APOS = 30000, T_RES = 8000;
type XY = [number, number];
type Item = "turbo" | "lama" | "bola";
type K = { x: number; y: number; a: number; v: number; idx: number; volta: number; dx: number; dy: number; acel: boolean; freio: boolean; item: Item | null; turbo: number; giro: number; fim: number | null; pos: number };
type St = {
  fase: "largada" | "correndo" | "resultado" | "fim"; corrida: number; corridas: number; voltas: number;
  pista: XY[]; caixas: { x: number; y: number; volta: number }[]; impulsos: XY[]; pocas: { x: number; y: number; dono: string; t: number }[];
  bolas: { x: number; y: number; vx: number; vy: number; dono: string; t: number }[]; k: Record<string, K>;
  pontos: Record<string, number>; chegada: string[]; ult: number; fim: number | null; dur: number;
};
const PONTOS_POS = [500, 420, 360, 300, 260, 220, 190, 160, 130, 110, 90, 80, 70, 60, 50, 45, 40, 35, 30, 30];
const difAng = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// Pista: pontos em volta de uma elipse com raio sorteado, ligados por uma curva suave (Catmull-Rom).
export function gerarPista(): XY[] {
  for (let t = 0; t < 80; t++) {
    const n = 10, fase = Math.random() * 6.28;
    const ctr: XY[] = Array.from({ length: n }, (_, i) => {
      const ang = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.25 + fase, r = 0.66 + Math.random() * 0.34;
      return [W / 2 + Math.cos(ang) * r * 690, H / 2 + Math.sin(ang) * r * 370];
    });
    const pts: XY[] = [];
    for (let i = 0; i < n; i++) {
      const p0 = ctr[(i + n - 1) % n], p1 = ctr[i], p2 = ctr[(i + 1) % n], p3 = ctr[(i + 2) % n];
      for (let s = 0; s < AMOSTRAS; s++) {
        const u = s / AMOSTRAS, u2 = u * u, u3 = u2 * u;
        pts.push([0, 1].map((d) => Math.round(0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * u + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * u3))) as XY);
      }
    }
    const N = pts.length;
    const dentro = pts.every(([x, y]) => x > LARG / 2 + 8 && x < W - LARG / 2 - 8 && y > LARG / 2 + 8 && y < H - LARG / 2 - 8);
    // trechos distantes da pista não podem se encostar
    const separada = pts.every((p, i) => pts.every((q, j) => Math.min(Math.abs(i - j), N - Math.abs(i - j)) < 16 || Math.hypot(p[0] - q[0], p[1] - q[1]) > LARG + 14));
    if (dentro && separada) return pts;
  }
  return Array.from({ length: 120 }, (_, i) => [Math.round(W / 2 + Math.cos((i / 120) * 6.283) * 620), Math.round(H / 2 + Math.sin((i / 120) * 6.283) * 300)] as XY);
}
const lado = (pista: XY[], i: number, d: number): XY => {
  const N = pista.length, a = pista[(i + N - 1) % N], b = pista[(i + 1) % N], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1;
  return [Math.round(pista[i][0] - (dy / n) * d), Math.round(pista[i][1] + (dx / n) * d)];
};

function novaCorrida(st: St, c: Ctx) {
  const pista = gerarPista(), N = pista.length;
  st.pista = pista;
  st.caixas = [0.16, 0.41, 0.66, 0.88].flatMap((f) => [-38, 0, 38].map((d) => { const [x, y] = lado(pista, Math.floor(N * f), d); return { x, y, volta: 0 }; }));
  st.impulsos = [0.29, 0.74].map((f) => pista[Math.floor(N * f)]);
  st.pocas = []; st.bolas = []; st.chegada = [];
  const ids = shuffle(c.players.map((p) => p.id));
  st.k = Object.fromEntries(ids.map((id, i) => {
    const atras = 3 + Math.floor(i / 3) * 3, idx = (N - atras) % N, [x, y] = lado(pista, idx, ((i % 3) - 1) * 40);
    const prox = pista[(idx + 1) % N];
    return [id, { x, y, a: Math.atan2(prox[1] - pista[idx][1], prox[0] - pista[idx][0]), v: 0, idx, volta: -1, dx: 0, dy: 0, acel: false, freio: false, item: null, turbo: 0, giro: 0, fim: null, pos: i + 1 }];
  }));
  st.fase = "largada"; st.dur = Math.round(T_LARGADA * c.k); st.fim = c.now + st.dur; st.ult = c.now;
}

const progresso = (st: St, k: K) => k.volta * st.pista.length + k.idx;
function posicoes(st: St) {
  const ids = Object.keys(st.k).sort((a, b) => {
    const A = st.k[a], B = st.k[b];
    if (A.fim !== null || B.fim !== null) return (A.fim ?? Infinity) - (B.fim ?? Infinity);
    return progresso(st, B) - progresso(st, A);
  });
  ids.forEach((id, i) => (st.k[id].pos = i + 1));
  return ids;
}

function passo(st: St, id: string, h: number, agora: number) {
  const k = st.k[id], pista = st.pista, N = pista.length;
  const girando = agora < k.giro, terminou = k.fim !== null;
  if (girando) { k.a += 11 * h; k.v *= Math.exp(-3 * h); }
  else {
    const m = Math.hypot(k.dx, k.dy);
    let alvo = m > 0.25 ? Math.atan2(k.dy, k.dx) : k.a, acel = k.acel, freio = k.freio;
    if (terminou) { const p = pista[(k.idx + 6) % N]; alvo = Math.atan2(p[1] - k.y, p[0] - k.x); acel = true; freio = false; }
    const d = difAng(alvo - k.a), giro = GIRO * (0.4 + 0.6 * Math.min(1, Math.abs(k.v) / 160));
    k.a += Math.max(-giro * h, Math.min(giro * h, d));
    if (acel) k.v += ACEL * h; else if (freio) k.v -= 650 * h; else k.v *= Math.exp(-0.9 * h);
  }
  // fora do asfalto é grama: anda devagar
  let dist = Infinity, idx = k.idx;
  for (let j = -10; j <= 14; j++) { const i = (k.idx + j + N) % N, d = Math.hypot(pista[i][0] - k.x, pista[i][1] - k.y); if (d < dist) { dist = d; idx = i; } }
  const grama = dist > LARG / 2;
  const max = agora < k.turbo ? VTURBO : grama ? VGRAMA : terminou ? VMAX * 0.6 : VMAX;
  if (agora < k.turbo && k.v < 520) k.v = 520;
  if (k.v > max) k.v = Math.max(max, k.v - 900 * h);
  k.v = Math.max(-140, k.v);
  k.x += Math.cos(k.a) * k.v * h; k.y += Math.sin(k.a) * k.v * h;
  if (k.x < RK || k.x > W - RK || k.y < RK || k.y > H - RK) { k.x = Math.max(RK, Math.min(W - RK, k.x)); k.y = Math.max(RK, Math.min(H - RK, k.y)); k.v *= 0.5; }
  // volta: passou do fim da lista de pontos para o começo (ou o contrário)
  if (k.idx > N - 20 && idx < 20) k.volta++; else if (k.idx < 20 && idx > N - 20) k.volta--;
  k.idx = idx;
  if (k.fim === null && k.volta >= st.voltas) { k.fim = agora; st.chegada.push(id); k.item = null; }
}

function itens(st: St, id: string, agora: number) {
  const k = st.k[id];
  if (k.fim !== null) return;
  for (const cx of st.caixas) {
    if (cx.volta > agora || Math.hypot(cx.x - k.x, cx.y - k.y) > RK + 16) continue;
    cx.volta = agora + 3500;
    if (!k.item) { const atras = k.pos > Object.keys(st.k).length / 2; const r = Math.random(); k.item = r < (atras ? 0.6 : 0.3) ? "turbo" : r < (atras ? 0.8 : 0.65) ? "bola" : "lama"; }
  }
  if (st.impulsos.some((p) => Math.hypot(p[0] - k.x, p[1] - k.y) < 34)) k.turbo = Math.max(k.turbo, agora + 500);
  const i = st.pocas.findIndex((p) => Math.hypot(p.x - k.x, p.y - k.y) < 30 && (p.dono !== id || agora - p.t > 1200));
  if (i >= 0) { k.giro = agora + 800; st.pocas.splice(i, 1); }
}

export const kart: Game = {
  id: "kart",
  nome: "Corrida de kart",
  desc: "Pista sorteada, itens e voltas. Joystick para virar e botões para acelerar, frear e usar o item.",
  min: 2,
  regras: "Aponte o joystick para onde o kart deve ir e segure Acelerar. Pegue as caixas para ganhar itens: turbo, poça de lama (fica para trás) e bola de gude (vai para a frente). Na grama o kart anda devagar. Ganha quem completar as voltas primeiro.",
  ajustes: [{ chave: "voltas", rotulo: "Voltas", opcoes: [1, 2, 3, 5], padrao: 3 }, { chave: "corridas", rotulo: "Corridas", opcoes: [1, 2, 3], padrao: 1 }],
  tickMs: 40,
  celMs: 500,

  start(c) {
    const st = { corrida: 0, corridas: ajuste(c, "corridas", 1), voltas: ajuste(c, "voltas", 3), pontos: Object.fromEntries(c.players.map((p) => [p.id, 0])) } as unknown as St;
    novaCorrida(st, c);
    return st;
  },

  chave: (st: St) => `${st.fase}:${st.corrida}:${Object.values(st.k).map((k) => (k.item?.[0] ?? "-") + (k.fim === null ? "" : "f")).join("")}`,
  deadline: (st: St) => st.fim,
  deslocar(st: St, ms: number) {
    for (const k of Object.values(st.k)) { k.turbo += ms; k.giro += ms; if (k.fim !== null) k.fim += ms; }
    for (const o of [...st.pocas, ...st.bolas]) o.t += ms;
    for (const cx of st.caixas) cx.volta += ms;
  },

  act(st: St, c, pid, m) {
    const k = st.k[pid];
    if (!k) return;
    if (m.a === "mov") {
      let x = Number(m.x), y = Number(m.y);
      if (!isFinite(x) || !isFinite(y)) return;
      const n = Math.hypot(x, y);
      if (n > 1) { x /= n; y /= n; }
      k.dx = x; k.dy = y;
    } else if (m.a === "acel") k.acel = !!m.on;
    else if (m.a === "freio") k.freio = !!m.on;
    else if (m.a === "item" && st.fase === "correndo" && k.item && k.fim === null) {
      const agora = c.now, cos = Math.cos(k.a), sin = Math.sin(k.a);
      if (k.item === "turbo") k.turbo = agora + 1500;
      else if (k.item === "lama") st.pocas.push({ x: Math.round(k.x - cos * 40), y: Math.round(k.y - sin * 40), dono: pid, t: agora });
      else st.bolas.push({ x: k.x + cos * 30, y: k.y + sin * 30, vx: cos * 760, vy: sin * 760, dono: pid, t: agora });
      k.item = null;
      if (st.pocas.length > 24) st.pocas.shift();
    }
  },

  tick(st: St, c) {
    if (st.fase === "largada") {
      st.ult = c.now;
      if (c.now >= (st.fim ?? 0)) { st.fase = "correndo"; st.dur = Math.round(T_MAX * c.k); st.fim = c.now + st.dur; }
      return;
    }
    if (st.fase === "resultado") {
      if (c.now >= (st.fim ?? 0)) { st.corrida++; novaCorrida(st, c); }
      return;
    }
    if (st.fase !== "correndo") return;
    const dt = Math.max(0, Math.min(0.1, (c.now - st.ult) / 1000));
    st.ult = c.now;
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, ids = Object.keys(st.k);
    for (let s = 0; s < n; s++) {
      for (const id of ids) passo(st, id, h, c.now);
      for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) { // karts se empurram
        const p = st.k[ids[a]], q = st.k[ids[b]], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
        if (d >= 2 * RK || p.fim !== null || q.fim !== null) continue;
        const e = (2 * RK - d) / 2;
        p.x -= (dx / d) * e; p.y -= (dy / d) * e; q.x += (dx / d) * e; q.y += (dy / d) * e;
      }
      for (const bl of st.bolas) { bl.x += bl.vx * h; bl.y += bl.vy * h; }
    }
    posicoes(st);
    for (const id of ids) itens(st, id, c.now);
    st.bolas = st.bolas.filter((bl) => {
      if (c.now - bl.t > 2000 || bl.x < 0 || bl.x > W || bl.y < 0 || bl.y > H) return false;
      const alvo = ids.find((id) => id !== bl.dono && st.k[id].fim === null && Math.hypot(st.k[id].x - bl.x, st.k[id].y - bl.y) < RK + 12);
      if (alvo) { st.k[alvo].giro = c.now + 900; return false; }
      return true;
    });
    // depois que o primeiro chega, os outros têm 30 s
    if (st.chegada.length && st.chegada.length < ids.length) {
      const limite = st.k[st.chegada[0]].fim! + Math.round(T_APOS * c.k);
      if (limite < (st.fim ?? 0)) { st.fim = limite; st.dur = Math.round(T_APOS * c.k); }
    }
    const online = ids.filter((id) => c.online.has(id));
    if ((online.length && online.every((id) => st.k[id].fim !== null)) || c.now >= (st.fim ?? 0)) {
      posicoes(st).forEach((id, i) => (st.pontos[id] = (st.pontos[id] ?? 0) + (PONTOS_POS[i] ?? 30)));
      if (st.corrida + 1 < st.corridas) { st.fase = "resultado"; st.dur = Math.round(T_RES * c.k); st.fim = c.now + st.dur; }
      else { st.fase = "fim"; st.fim = null; }
    }
  },

  // O bot mira um ponto à frente na pista, freia nas curvas fechadas e usa itens de vez em quando.
  bot(st: St, c, id) {
    const k = st.k[id];
    if (!k || (st.fase !== "correndo" && st.fase !== "largada")) return null;
    const N = st.pista.length, [x, y] = lado(st.pista, (k.idx + 5 + Math.round(Math.abs(k.v) / 90)) % N, limiar(id, "l" + st.corrida, -40, 40));
    const dx = x - k.x, dy = y - k.y, n = Math.hypot(dx, dy) || 1, curva = Math.abs(difAng(Math.atan2(dy, dx) - k.a));
    const habil = limiar(id, "h", 0.82, 1); // uns bots são mais rápidos que outros
    const acoes: any[] = [{ a: "mov", x: dx / n, y: dy / n }, { a: "acel", on: st.fase === "correndo" && !(curva > 0.9 && k.v > 220) && k.v < VMAX * habil }];
    if (k.item && Math.random() < 0.06) acoes.push({ a: "item" });
    return acoes;
  },

  view(st: St, c: Ctx, pid) {
    const lista = placar(st.pontos, c);
    if (st.fase === "fim") return pid === null ? { fase: "fim", placar: lista.slice(0, 12) } : { fase: "fim", pos: posicao(lista, pid), pontos: st.pontos[pid] ?? 0, n: lista.length };
    const quem = (id: string) => c.players.find((p) => p.id === id);
    const base = { fase: st.fase, i: st.corrida + 1, total: st.corridas, voltas: st.voltas, ms: restante(st.fim, c), dur: st.dur };
    if (pid === null) {
      const ordem = Object.keys(st.k).sort((a, b) => st.k[a].pos - st.k[b].pos);
      const karts = ordem.map((id) => { const k = st.k[id]; return { id, n: quem(id)?.name ?? "?", c: quem(id)?.color ?? 0, x: Math.round(k.x), y: Math.round(k.y), a: Math.round(k.a * 100), t: c.now < k.turbo ? 1 : 0, g: c.now < k.giro ? 1 : 0, v: Math.max(0, Math.min(st.voltas, k.volta)), p: k.pos, f: k.fim !== null }; });
      const resultado = st.fase === "resultado" ? { placar: lista.slice(0, 10) } : {};
      return { ...base, w: W, h: H, larg: LARG, pista: st.pista, caixas: st.caixas.map((x) => ({ x: x.x, y: x.y, on: x.volta <= c.now })), impulsos: st.impulsos, pocas: st.pocas.map((p) => ({ x: p.x, y: p.y })), bolas: st.bolas.map((b) => ({ x: Math.round(b.x), y: Math.round(b.y) })), karts, ...resultado };
    }
    const k = st.k[pid];
    return { ...base, posicao: k?.pos ?? 0, n: Object.keys(st.k).length, volta: Math.max(0, Math.min(st.voltas, (k?.volta ?? 0) + 1)), item: k?.item ?? null, terminou: k?.fim != null, pontos: st.pontos[pid] ?? 0 };
  },
};
