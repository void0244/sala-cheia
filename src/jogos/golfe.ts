import { Game, Ctx, placar, posicao, restante, limiar, ajuste, shuffle } from "./tipos";

// Minigolfe por turnos: cada um dá uma tacada por vez, com um limite de tacadas por buraco.
// A pista é montada em blocos (16 x 9): um caminho sorteado do início ao buraco, alargado, com obstáculos.
const COLS = 16, LINS = 9, C = 100, W = COLS * C, H = LINS * C;
const RB = 15, RH = 24, ATRITO = 1.25, ATRITO_AREIA = 4.2, RESTITUICAO = 0.78, V_MIN = 80, V_MAX = 1550, V_ENTRA = 620, V_PARA = 24;
const T_TURNO = 20000, T_OFF = 4000, T_ROLA_MAX = 12000, T_RES = 7000;

type XY = [number, number];
type Seg = [number, number, number, number];
type Rect = [number, number, number, number];
type Buraco = {
  tee: XY; hole: XY; celulas: number[]; paredes: Seg[]; areia: Rect[]; agua: Rect[];
  impulsos: { r: Rect; dx: number; dy: number }[]; bumpers: { x: number; y: number; r: number }[];
  moinhos: { x: number; y: number; l: number; v: number; a0: number }[]; via: XY[]; par: number;
};
type Bola = { x: number; y: number; vx: number; vy: number; golpes: number; afundou: boolean; ant: XY };
type St = {
  fase: "mirando" | "rolando" | "resultado" | "fim"; i: number; buracos: Buraco[]; bolas: Record<string, Bola>;
  ordem: string[]; vez: number; limite: number; res: Record<string, { golpes: number; ganho: number; afundou: boolean }>;
  pontos: Record<string, number>; ult: number; t0: number; fim: number | null; dur: number;
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const int = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const idx = (x: number, y: number) => y * COLS + x;
const centro = (i: number): XY => [(i % COLS) * C + C / 2, Math.floor(i / COLS) * C + C / 2];
const dentro = (p: XY, [x, y, w, h]: Rect) => p[0] >= x && p[0] <= x + w && p[1] >= y && p[1] <= y + h;

// ---------- geração da pista ----------
function juntar(segs: Seg[]): Seg[] {
  const grupos = new Map<string, [number, number][]>();
  for (const [x1, y1, x2, y2] of segs) {
    const k = y1 === y2 ? `h${y1}` : `v${x1}`;
    (grupos.get(k) ?? grupos.set(k, []).get(k)!).push(y1 === y2 ? [x1, x2] : [y1, y2]);
  }
  const out: Seg[] = [];
  for (const [k, lista] of grupos) {
    lista.sort((a, b) => a[0] - b[0]);
    let [ini, fim] = lista[0];
    const fecha = () => { const f = Number(k.slice(1)); out.push(k[0] === "h" ? [ini, f, fim, f] : [f, ini, f, fim]); };
    for (const [a, b] of lista.slice(1)) { if (a <= fim) fim = Math.max(fim, b); else { fecha(); ini = a; fim = b; } }
    fecha();
  }
  return out;
}

function pertoDoSeg(px: number, py: number, [x1, y1, x2, y2]: Seg): XY {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return [x1 + t * dx, y1 + t * dy];
}
const livre = (p: XY, bu: Pick<Buraco, "celulas" | "paredes" | "agua"> & { bumpers?: Buraco["bumpers"] }, m: number) => {
  const cx = Math.floor(p[0] / C), cy = Math.floor(p[1] / C);
  if (!bu.celulas.includes(idx(cx, cy)) || bu.agua.some((r) => dentro(p, [r[0] - m, r[1] - m, r[2] + 2 * m, r[3] + 2 * m]))) return false;
  if (bu.bumpers?.some((u) => Math.hypot(u.x - p[0], u.y - p[1]) < u.r + m)) return false;
  return !bu.paredes.some((s) => { const [qx, qy] = pertoDoSeg(p[0], p[1], s); return Math.abs(qx - p[0]) < m && Math.abs(qy - p[1]) < m && Math.hypot(qx - p[0], qy - p[1]) < m; });
};
function visivel(a: XY, b: XY, bu: Pick<Buraco, "celulas" | "paredes" | "agua"> & { bumpers?: Buraco["bumpers"] }) {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 14));
  for (let k = 1; k <= n; k++) if (!livre([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], bu, RB + 1)) return false;
  return true;
}

export function gerarBuraco(dificuldade: number): Buraco {
  // 1) caminho sorteado da esquerda para a direita, podendo subir e descer
  let x = 1, y = int(1, LINS - 2), vert = 0, passos = 0;
  const fx = COLS - 2, fy = int(1, LINS - 2);
  const caminho: XY[] = [[x, y]];
  while ((x !== fx || y !== fy) && passos++ < 90) {
    let mx = 0, my = 0;
    if (x === fx) my = Math.sign(fy - y);
    else if (Math.random() < 0.45) { my = vert || (Math.random() < 0.5 ? 1 : -1); if (y + my < 1 || y + my > LINS - 2) my = -my; if (vert && my !== vert) { my = 0; mx = 1; } }
    else mx = 1;
    x += mx; y += my; vert = my; caminho.push([x, y]);
  }
  // 2) alarga o caminho e cria algumas praças
  const F = new Set<number>();
  const add = (cx: number, cy: number) => { if (cx >= 0 && cy >= 0 && cx < COLS && cy < LINS) F.add(idx(cx, cy)); };
  let lado = Math.random() < 0.5 ? 1 : -1;
  caminho.forEach(([cx, cy]) => {
    add(cx, cy);
    if (Math.random() < 0.2) lado = -lado;
    if (Math.random() < 0.55) add(cx, cy + lado);
    if (Math.random() < 0.18) add(cx + lado, cy);
  });
  const pracas = [caminho[int(2, Math.max(2, caminho.length - 3))], caminho[int(2, Math.max(2, caminho.length - 3))]];
  for (const [px, py] of [...pracas, caminho[0], caminho[caminho.length - 1]]) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) add(px + dx, py + dy);
  // 3) paredes em toda borda da pista
  const segs: Seg[] = [];
  for (const i of F) {
    const cx = i % COLS, cy = Math.floor(i / COLS), X = cx * C, Y = cy * C;
    if (cy === 0 || !F.has(idx(cx, cy - 1))) segs.push([X, Y, X + C, Y]);
    if (cy === LINS - 1 || !F.has(idx(cx, cy + 1))) segs.push([X, Y + C, X + C, Y + C]);
    if (cx === 0 || !F.has(idx(cx - 1, cy))) segs.push([X, Y, X, Y + C]);
    if (cx === COLS - 1 || !F.has(idx(cx + 1, cy))) segs.push([X + C, Y, X + C, Y + C]);
  }
  const celulas = [...F];
  const tee = centro(idx(...caminho[0])), hole = centro(idx(...caminho[caminho.length - 1]));
  // 4) obstáculos (água e areia nunca ficam no caminho principal, então sempre há passagem)
  const noCaminho = new Set(caminho.map(([a, b]) => idx(a, b)));
  const longe = (i: number) => Math.hypot(centro(i)[0] - tee[0], centro(i)[1] - tee[1]) > 190 && Math.hypot(centro(i)[0] - hole[0], centro(i)[1] - hole[1]) > 170;
  const abertas = celulas.filter((i) => { const cx = i % COLS, cy = Math.floor(i / COLS); return [-1, 0, 1].every((dx) => [-1, 0, 1].every((dy) => F.has(idx(cx + dx, cy + dy)))) && longe(i); });
  const laterais = shuffle(celulas.filter((i) => !noCaminho.has(i) && longe(i)));
  const agua: Rect[] = laterais.slice(0, int(1, 1 + dificuldade)).map((i) => [(i % COLS) * C + 12, Math.floor(i / COLS) * C + 12, C - 24, C - 24]);
  const areia: Rect[] = shuffle(celulas.filter(longe).filter((i) => !laterais.slice(0, 3).includes(i))).slice(0, int(1, 3)).map((i) => [(i % COLS) * C + 8, Math.floor(i / COLS) * C + 8, C - 16, C - 16]);
  const moinhos = abertas.length && Math.random() < 0.35 + dificuldade * 0.25 ? [abertas[int(0, abertas.length - 1)]].map((i) => ({ x: centro(i)[0], y: centro(i)[1], l: 75, v: (Math.random() < 0.5 ? -1 : 1) * rnd(1.1, 1.8), a0: rnd(0, 3) })) : [];
  const bumpers = shuffle(abertas).filter((i) => !moinhos.some((m) => Math.hypot(centro(i)[0] - m.x, centro(i)[1] - m.y) < 150)).slice(0, int(1, 2 + dificuldade))
    .map((i) => ({ x: Math.round(centro(i)[0] + rnd(-30, 30)), y: Math.round(centro(i)[1] + rnd(-30, 30)), r: 24 }));
  const impulsos = shuffle(caminho.slice(2, -3).map((p, k) => ({ p, prox: caminho[k + 3] }))).slice(0, int(0, 2))
    .map(({ p, prox }) => ({ r: [p[0] * C + 20, p[1] * C + 20, C - 40, C - 40] as Rect, dx: Math.sign(prox[0] - p[0]), dy: Math.sign(prox[1] - p[1]) }))
    .filter((q) => q.dx || q.dy);
  const base = { celulas, paredes: juntar(segs), agua };
  // 5) pontos de referência para os bots: o caminho "puxado" em linhas retas
  const nos = caminho.map(([a, b]) => centro(idx(a, b)));
  const via: XY[] = [];
  let a = 0;
  while (a < nos.length - 1) { let b = nos.length - 1; while (b > a + 1 && !visivel(nos[a], nos[b], base)) b--; via.push(nos[b]); a = b; }
  let comp = 0, ant = tee;
  for (const p of via) { comp += Math.hypot(p[0] - ant[0], p[1] - ant[1]); ant = p; }
  return { tee, hole, ...base, areia, impulsos, bumpers, moinhos, via, par: Math.max(2, Math.min(5, Math.ceil(comp / 700) + 1)) };
}

// ---------- caminho para os bots: distância até o buraco numa grade fina ----------
const PASSO = 25, GX = W / PASSO, GY = H / PASSO;
const campos = new WeakMap<Buraco, Int32Array>(); // calculado uma vez por pista (não é salvo)
function campo(bu: Buraco): Int32Array {
  let d = campos.get(bu);
  if (d) return d;
  d = new Int32Array(GX * GY).fill(-1);
  const ini = Math.floor(bu.hole[1] / PASSO) * GX + Math.floor(bu.hole[0] / PASSO);
  const fila = [ini];
  d[ini] = 0;
  for (let q = 0; q < fila.length; q++) {
    const i = fila[q], x = i % GX, y = Math.floor(i / GX);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = ny * GX + nx;
      if (nx < 0 || ny < 0 || nx >= GX || ny >= GY || d[k] !== -1 || !livre([nx * PASSO + PASSO / 2, ny * PASSO + PASSO / 2], bu, RB + 1)) continue;
      d[k] = d[i] + 1; fila.push(k);
    }
  }
  campos.set(bu, d);
  return d;
}
// Ponto mais adiante no caminho até o buraco que dá para acertar em linha reta.
function alvoDoBot(bu: Buraco, de: XY): XY {
  if (visivel(de, bu.hole, bu)) return bu.hole;
  const d = campo(bu);
  let atual = -1, melhor = Infinity;
  const cx = Math.floor(de[0] / PASSO), cy = Math.floor(de[1] / PASSO);
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) { const k = (cy + dy) * GX + cx + dx; if (d[k] >= 0 && d[k] + Math.abs(dx) + Math.abs(dy) < melhor) { melhor = d[k] + Math.abs(dx) + Math.abs(dy); atual = k; } }
  let alvo: XY = bu.hole, passos = 0;
  while (atual >= 0 && d[atual] > 0 && passos++ < 400) {
    const x = atual % GX, y = Math.floor(atual / GX);
    const prox = [atual + 1, atual - 1, atual + GX, atual - GX].find((k) => k >= 0 && k < d.length && d[k] >= 0 && d[k] === d[atual] - 1 && Math.abs((k % GX) - x) <= 1 && Math.abs(Math.floor(k / GX) - y) <= 1);
    if (prox === undefined) break;
    atual = prox;
    if (passos % 3 !== 0) continue;
    const p: XY = [(atual % GX) * PASSO + PASSO / 2, Math.floor(atual / GX) * PASSO + PASSO / 2];
    if (visivel(de, p, bu)) alvo = p;
  }
  return alvo;
}

// ---------- física ----------
function reflete(b: Bola, nx: number, ny: number, vbx = 0, vby = 0, e = RESTITUICAO) {
  const vn = (b.vx - vbx) * nx + (b.vy - vby) * ny;
  if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
}
function passo(b: Bola, bu: Buraco, h: number, t: number): "agua" | null {
  const imp = bu.impulsos.find((q) => dentro([b.x, b.y], q.r));
  if (imp) { b.vx += imp.dx * 1500 * h; b.vy += imp.dy * 1500 * h; }
  b.x += b.vx * h; b.y += b.vy * h;
  for (const s of bu.paredes) {
    const [qx, qy] = pertoDoSeg(b.x, b.y, s), dx = b.x - qx, dy = b.y - qy, d = Math.hypot(dx, dy);
    if (d >= RB || d === 0) continue;
    b.x += (dx / d) * (RB - d); b.y += (dy / d) * (RB - d);
    reflete(b, dx / d, dy / d);
  }
  for (const u of bu.bumpers) {
    const dx = b.x - u.x, dy = b.y - u.y, d = Math.hypot(dx, dy) || 1, min = RB + u.r;
    if (d >= min) continue;
    b.x += (dx / d) * (min - d); b.y += (dy / d) * (min - d);
    reflete(b, dx / d, dy / d, 0, 0, 1.1);
    const v = Math.hypot(b.vx, b.vy);
    if (v < 260) { b.vx = (dx / d) * 260; b.vy = (dy / d) * 260; }
  }
  for (const m of bu.moinhos) {
    const a = m.a0 + m.v * t, cx = Math.cos(a) * m.l, cy = Math.sin(a) * m.l;
    const [qx, qy] = pertoDoSeg(b.x, b.y, [m.x - cx, m.y - cy, m.x + cx, m.y + cy]);
    const dx = b.x - qx, dy = b.y - qy, d = Math.hypot(dx, dy), min = RB + 9;
    if (d >= min || d === 0) continue;
    b.x += (dx / d) * (min - d); b.y += (dy / d) * (min - d);
    reflete(b, dx / d, dy / d, -m.v * (qy - m.y), m.v * (qx - m.x), 0.8); // a hélice empurra a bola
  }
  b.x = Math.max(RB, Math.min(W - RB, b.x)); b.y = Math.max(RB, Math.min(H - RB, b.y));
  if (bu.agua.some((r) => dentro([b.x, b.y], r))) return "agua";
  const atrito = bu.areia.some((r) => dentro([b.x, b.y], r)) ? ATRITO_AREIA : ATRITO;
  const f = Math.exp(-atrito * h);
  b.vx *= f; b.vy *= f;
  if (!imp && Math.hypot(b.vx, b.vy) < V_PARA) { b.vx = 0; b.vy = 0; }
  return null;
}

// ---------- turnos ----------
const atual = (st: St) => st.ordem[st.vez];
const ativa = (st: St, id: string) => { const b = st.bolas[id]; return !!b && !b.afundou && b.golpes < st.limite; };
function fixa(st: St, c: Ctx, fase: St["fase"], ms: number) { st.fase = fase; st.dur = ms; st.fim = c.now + ms; }
function turno(st: St, c: Ctx) { fixa(st, c, "mirando", Math.round((c.online.has(atual(st)) ? T_TURNO : T_OFF) * c.k)); }
function proximo(st: St, c: Ctx) {
  for (let k = 1; k <= st.ordem.length; k++) {
    const v = (st.vez + k) % st.ordem.length;
    if (ativa(st, st.ordem[v])) { st.vez = v; turno(st, c); return; }
  }
  for (const id of st.ordem) { // todos acabaram: pontua o buraco
    const b = st.bolas[id];
    const ganho = b.afundou ? Math.max(100, 1000 - 150 * (b.golpes - 1)) : 0;
    st.res[id] = { golpes: b.golpes, ganho, afundou: b.afundou };
    st.pontos[id] = (st.pontos[id] ?? 0) + ganho;
  }
  fixa(st, c, "resultado", Math.round(T_RES * c.k));
}
function novoBuraco(st: St, c: Ctx) {
  const bu = st.buracos[st.i];
  st.bolas = Object.fromEntries(st.ordem.map((id) => [id, { x: bu.tee[0], y: bu.tee[1], vx: 0, vy: 0, golpes: 0, afundou: false, ant: bu.tee }]));
  st.res = {}; st.t0 = c.now; st.ult = c.now; st.vez = st.i % st.ordem.length;
  turno(st, c);
}
const totalGolpes = (st: St) => Object.values(st.bolas).reduce((s, b) => s + b.golpes, 0);

export const golfe: Game = {
  id: "golfe",
  nome: "Minigolfe",
  desc: "Cada um na sua vez: coloque a bola no buraco dentro do limite de tacadas.",
  min: 2,
  regras: "Uma tacada por vez. No seu turno, arraste para trás no celular para mirar e solte. O cone na tela mostra a direção. Cuidado com água (volta e perde uma tacada), areia e hélices. Acerte o buraco antes de acabarem as tacadas.",
  ajustes: [{ chave: "buracos", rotulo: "Buracos", opcoes: [1, 3, 5, 9], padrao: 3 }, { chave: "tacadas", rotulo: "Tacadas por buraco", opcoes: [4, 5, 7, 10], padrao: 7 }],
  tickMs: 40,

  start(c) {
    const n = ajuste(c, "buracos", 3);
    const st = { i: 0, buracos: Array.from({ length: n }, (_, k) => gerarBuraco(Math.min(2, k))), ordem: shuffle(c.players.map((p) => p.id)), limite: ajuste(c, "tacadas", 7), pontos: Object.fromEntries(c.players.map((p) => [p.id, 0])) } as unknown as St;
    novoBuraco(st, c);
    return st;
  },

  chave: (st: St) => `${st.fase}:${st.i}:${st.vez}:${totalGolpes(st)}`,
  deadline: (st: St) => st.fim,
  quieto: (st: St) => st.fase !== "rolando",

  // a mira não muda o jogo: vai direto do celular para a tela
  relay(st: St, _c, pid, m) {
    if (m.a !== "mira" || st.fase !== "mirando" || pid !== atual(st)) return null;
    const ang = Number(m.ang), forca = Number(m.forca);
    if (!isFinite(ang) || !isFinite(forca)) return null;
    return { k: "mira", ang, forca: Math.max(0, Math.min(1, forca)) };
  },

  act(st: St, c, pid, m) {
    const b = st.bolas[pid];
    if (m.a !== "tacada" || st.fase !== "mirando" || pid !== atual(st) || !b || !ativa(st, pid)) return;
    const ang = Number(m.ang), forca = Number(m.forca);
    if (!isFinite(ang) || !isFinite(forca)) return;
    const v = V_MIN + (V_MAX - V_MIN) * Math.max(0, Math.min(1, forca));
    b.ant = [b.x, b.y];
    b.vx = Math.cos(ang) * v; b.vy = Math.sin(ang) * v; b.golpes++;
    st.ult = c.now;
    fixa(st, c, "rolando", T_ROLA_MAX);
  },

  tick(st: St, c) {
    if (st.fase === "rolando") {
      const bu = st.buracos[st.i], b = st.bolas[atual(st)];
      const dt = Math.max(0, Math.min(0.1, (c.now - st.ult) / 1000));
      st.ult = c.now;
      if (b) {
        const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n;
        for (let k = 0; k < n && (b.vx || b.vy); k++) {
          const caiu = passo(b, bu, h, (c.now - st.t0) / 1000 - dt + h * k);
          if (caiu === "agua") { [b.x, b.y] = b.ant; b.vx = b.vy = 0; b.golpes++; break; } // caiu na água: volta e perde uma tacada
          if (Math.hypot(b.x - bu.hole[0], b.y - bu.hole[1]) < RH && Math.hypot(b.vx, b.vy) < V_ENTRA) { b.afundou = true; [b.x, b.y] = bu.hole; b.vx = b.vy = 0; }
        }
      }
      if (!b || (!b.vx && !b.vy) || c.now >= (st.fim ?? 0)) { if (b) b.vx = b.vy = 0; proximo(st, c); }
    } else if (st.fase === "mirando") {
      const id = atual(st);
      if (!ativa(st, id)) proximo(st, c); // saiu do jogo
      else if (c.now >= (st.fim ?? 0)) { st.bolas[id].golpes++; proximo(st, c); } // demorou demais: perde a tacada
    } else if (st.fase === "resultado" && c.now >= (st.fim ?? 0)) {
      st.i++;
      if (st.i >= st.buracos.length) { st.fase = "fim"; st.fim = null; return; }
      novoBuraco(st, c);
    }
  },

  // O bot "mira" por um instante (aparece o cone na tela) e depois dá a tacada.
  bot(st: St, c, id) {
    if (st.fase !== "mirando" || id !== atual(st) || !ativa(st, id)) return null;
    const b = st.bolas[id], bu = st.buracos[st.i], chave = `${st.i}:${st.vez}:${b.golpes}`;
    const escala = Math.min(1, st.dur / T_TURNO), passado = st.dur - Math.max(0, (st.fim ?? 0) - c.now);
    const espera = limiar(id, "w" + chave, 500, 1100) * escala, mirando = 1100 * escala;
    if (passado < espera) return null;
    const alvo = alvoDoBot(bu, [b.x, b.y]);
    const dx = alvo[0] - b.x, dy = alvo[1] - b.y;
    const ang = Math.atan2(dy, dx) + limiar(id, "a" + chave, -0.05, 0.05);
    const forca = Math.max(0.01, Math.min(1, (Math.hypot(dx, dy) * ATRITO * (alvo === bu.hole ? 1.12 : 1.05) + 24 - V_MIN) / (V_MAX - V_MIN) + limiar(id, "f" + chave, -0.02, 0.03)));
    if (passado < espera + mirando) return { a: "mira", ang: ang + Math.sin(passado / 140) * 0.05 * (1 - (passado - espera) / mirando), forca: forca * Math.min(1, 0.35 + (passado - espera) / mirando) };
    return { a: "tacada", ang, forca };
  },

  view(st: St, c: Ctx, pid) {
    const lista = placar(st.pontos, c);
    if (st.fase === "fim") return pid === null ? { fase: "fim", placar: lista.slice(0, 12) } : { fase: "fim", pos: posicao(lista, pid), pontos: st.pontos[pid] ?? 0, n: lista.length };
    const bu = st.buracos[st.i];
    const quem = (id: string) => c.players.find((p) => p.id === id);
    const dono = quem(atual(st));
    const vez = { id: atual(st), name: dono?.name ?? "?", color: dono?.color ?? 0, restam: st.limite - (st.bolas[atual(st)]?.golpes ?? 0) };
    const base = { fase: st.fase, i: st.i + 1, total: st.buracos.length, par: bu.par, limite: st.limite, ms: restante(st.fim, c), dur: st.dur, vez };
    if (pid === null) {
      const bolas = Object.entries(st.bolas).map(([id, b]) => ({ id, n: quem(id)?.name ?? "?", c: quem(id)?.color ?? 0, x: Math.round(b.x), y: Math.round(b.y), g: b.golpes, f: b.afundou }));
      const resultado = st.fase === "resultado" ? { res: lista.slice(0, 10).map((p) => ({ name: p.name, color: p.color, pontos: p.pontos, golpes: st.res[p.id]?.golpes ?? 0, afundou: !!st.res[p.id]?.afundou })) } : {};
      const { via: _via, par: _par, ...pista } = bu;
      return { ...base, w: W, h: H, r: RB, rh: RH, t: (c.now - st.t0) / 1000, buraco: pista, bolas, ...resultado };
    }
    const b = st.bolas[pid];
    return { ...base, suaVez: atual(st) === pid && st.fase === "mirando", golpes: b?.golpes ?? 0, afundou: !!b?.afundou, esgotou: !!b && !b.afundou && b.golpes >= st.limite, ganho: st.res[pid]?.ganho ?? 0, pontos: st.pontos[pid] ?? 0, pos: posicao(lista, pid) };
  },
};
