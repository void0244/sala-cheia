import { Game, Ctx, shuffle, placar, posicao, restante, decorrido, limiar, sorteia, ajuste } from "./tipos";

const W = 1000, R = 22, VEL = 240, VEL_PEG = 265, T_JOGO = 60000;
type XY = [number, number];
type St = {
  fase: "jogando" | "resultado" | "fim"; partida: number; total: number; pos: Record<string, XY>; dir: Record<string, XY>; peg: Record<string, boolean>;
  vivoMs: Record<string, number>; pontos: Record<string, number>; ult: number; fim: number | null; dur: number;
};
const nPeg = (st: St) => Object.values(st.peg).filter(Boolean).length;
const clamp = (v: number) => Math.max(R, Math.min(W - R, v));

function novaPartida(st: St, c: Ctx) {
  const ids = shuffle(c.players.map((p) => p.id));
  const quantos = Math.max(1, Math.floor(ids.length / 8));
  const t = Math.round(T_JOGO * c.k);
  st.fase = "jogando"; st.ult = c.now; st.fim = c.now + t; st.dur = t;
  st.pos = Object.fromEntries(ids.map((id) => [id, [R + Math.random() * (W - 2 * R), R + Math.random() * (W - 2 * R)] as XY]));
  st.dir = Object.fromEntries(ids.map((id) => [id, [0, 0] as XY]));
  st.peg = Object.fromEntries(ids.map((id, k) => [id, k < quantos]));
  st.vivoMs = Object.fromEntries(ids.map((id) => [id, 0]));
  for (const id of ids) st.pontos[id] ??= 0;
}

export const arena: Game = {
  id: "arena",
  ajustes: [{ chave: "partidas", rotulo: "Partidas", opcoes: [1, 2, 3, 5], padrao: 1 }],
  nome: "Pega-pega contagioso",
  desc: "O celular vira joystick. Fuja dos pegadores por 60 segundos.",
  min: 4,
  regras: "Seu celular é um joystick: arraste o dedo para andar. Os pegadores (vermelhos) contaminam quem encostar. Fuja pelo maior tempo possível: cada segundo vivo vale pontos, e quem pega ganha pontos por contaminação.",
  tickMs: 100,

  start(c) {
    const st = { partida: 0, total: ajuste(c, "partidas", 1), pontos: Object.fromEntries(c.players.map((p) => [p.id, 0])) } as unknown as St;
    novaPartida(st, c);
    return st;
  },
  chave: (st: St) => `${st.fase}:${st.partida}:${nPeg(st)}`,
  deadline: (st: St) => st.fim,

  act(st: St, _c, pid, m) {
    if (m.a !== "mov" || st.fase !== "jogando" || !st.dir[pid]) return;
    let x = Number(m.x), y = Number(m.y);
    if (!isFinite(x) || !isFinite(y)) return;
    const n = Math.hypot(x, y);
    if (n > 1) { x /= n; y /= n; }
    st.dir[pid] = [x, y];
  },

  tick(st: St, c) {
    if (st.fase === "resultado") {
      if (c.now >= (st.fim ?? 0)) { st.partida++; novaPartida(st, c); }
      return;
    }
    if (st.fase !== "jogando") return;
    const dt = Math.max(0, Math.min(200, c.now - st.ult));
    st.ult = c.now;
    for (const id of Object.keys(st.pos)) {
      const v = (st.peg[id] ? VEL_PEG : VEL) * dt / 1000;
      const p = st.pos[id], d = st.dir[id];
      p[0] = clamp(p[0] + d[0] * v); p[1] = clamp(p[1] + d[1] * v);
      if (!st.peg[id]) st.vivoMs[id] += dt;
    }
    for (const a of Object.keys(st.pos).filter((id) => st.peg[id])) {
      for (const b of Object.keys(st.pos)) {
        if (st.peg[b]) continue;
        if (Math.hypot(st.pos[a][0] - st.pos[b][0], st.pos[a][1] - st.pos[b][1]) < 2 * R) { st.peg[b] = true; st.pontos[a] += 100; }
      }
    }
    const vivos = Object.keys(st.pos).filter((id) => !st.peg[id]);
    if (c.now >= (st.fim ?? 0) || vivos.length === 0) {
      for (const id of Object.keys(st.pos)) {
        st.pontos[id] += Math.floor(st.vivoMs[id] / 100) + (vivos.includes(id) ? 200 : 0); // 10 pontos por segundo vivo
      }
      if (st.partida + 1 < st.total) { st.fase = "resultado"; st.dur = Math.round(6000 * c.k); st.fim = c.now + st.dur; }
      else { st.fase = "fim"; st.fim = null; }
    }
  },

  bot(st: St, _c, id) {
    const pos = st.pos[id];
    if (st.fase !== "jogando" || !pos) return null;
    const pegador = !!st.peg[id];
    let alvo: XY | null = null, melhor = Infinity;
    for (const o of Object.keys(st.pos)) {
      if (o === id || (pegador ? !!st.peg[o] : !st.peg[o])) continue; // pegador persegue quem está livre; quem está livre foge dos pegadores
      const dx = st.pos[o][0] - pos[0], dy = st.pos[o][1] - pos[1], d = dx * dx + dy * dy;
      if (d < melhor) { melhor = d; alvo = [dx, dy]; }
    }
    if (!alvo) return { a: "mov", x: 0, y: 0 };
    let [x, y] = pegador ? alvo : [-alvo[0], -alvo[1]];
    const n = Math.hypot(x, y) || 1; x /= n; y /= n;
    if (!pegador) { // longe das paredes e com um pouco de ginga
      const m = 140;
      if (pos[0] < m) x += (m - pos[0]) / m * 1.5; if (pos[0] > W - m) x -= (pos[0] - (W - m)) / m * 1.5;
      if (pos[1] < m) y += (m - pos[1]) / m * 1.5; if (pos[1] > W - m) y -= (pos[1] - (W - m)) / m * 1.5;
      x += (Math.random() - 0.5) * 0.6; y += (Math.random() - 0.5) * 0.6;
    }
    return { a: "mov", x, y };
  },

  view(st: St, c: Ctx, pid) {
    const lista = placar(st.pontos, c);
    if (st.fase === "fim") return pid === null ? { fase: "fim", placar: lista.slice(0, 12) } : { fase: "fim", pos: posicao(lista, pid), pontos: st.pontos[pid] ?? 0, n: lista.length };
    const vivos = Object.keys(st.pos).filter((id) => !st.peg[id]).length;
    const base = { fase: st.fase, i: st.partida + 1, total: st.total, ms: restante(st.fim, c), dur: st.dur, vivos };
    if (st.fase === "resultado") return pid === null ? { ...base, placar: lista.slice(0, 10) } : { ...base, pos: posicao(lista, pid), pontos: st.pontos[pid] ?? 0 };
    if (pid === null) {
      const nome = (id: string) => c.players.find((p) => p.id === id);
      return { ...base, w: W, r: R, j: Object.keys(st.pos).map((id) => ({ id, n: nome(id)?.name ?? "?", c: nome(id)?.color ?? 0, x: Math.round(st.pos[id][0]), y: Math.round(st.pos[id][1]), p: st.peg[id] })) };
    }
    return { ...base, peg: !!st.peg[pid] };
  },
};
