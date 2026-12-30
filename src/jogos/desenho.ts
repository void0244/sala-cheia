import { Game, Ctx, shuffle, placar, posicao, restante, limpar, norm, decorrido, limiar, sorteia, ajuste } from "./tipos";
import { CAT_DESENHAVEIS } from "./dados/palavras";
const CHUTES_BOT = Object.values(CAT_DESENHAVEIS).flat();
import { sortearDesenho } from "./dados/geradores";

const MAX_RODADAS = 6, T_DES = 60000, T_RES = 6000;
type Item = { n: string; c: number; txt?: string; ok?: boolean };
type St = {
  fase: "desenhando" | "resultado" | "fim"; i: number; ordem: string[]; palavras: string[];
  acertos: Record<string, number>; feed: Item[]; ganhos: Record<string, number>;
  pontos: Record<string, number>; fim: number | null; dur: number;
};
const fixa = (st: St, c: Ctx, fase: St["fase"], ms: number) => { st.fase = fase; st.dur = Math.round(ms * c.k); st.fim = c.now + st.dur; };
const dica = (p: string) => p.replace(/\p{L}/gu, "_");

export const desenho: Game = {
  id: "desenho",
  ajustes: [{ chave: "rodadas", rotulo: "Desenhos", opcoes: [3, 6, 10], padrao: 6 }],
  nome: "Desenho e adivinha",
  desc: "Um desenha no celular, os outros adivinham o que é.",
  min: 3,
  regras: "Uma pessoa por vez recebe uma palavra e desenha no celular. O desenho aparece na tela. Os outros digitam o palpite no celular. Quem acerta mais rápido ganha mais.",

  start(c) {
    const ids = shuffle(c.players.map((p) => p.id));
    const n = ajuste(c, "rodadas", MAX_RODADAS);
    const ordem = Array.from({ length: n }, (_, k) => ids[k % ids.length]);
    const t = Math.round(T_DES * c.k);
    return { fase: "desenhando", i: 0, ordem, palavras: sortearDesenho(n), acertos: {}, feed: [], ganhos: {}, pontos: Object.fromEntries(c.players.map((p) => [p.id, 0])), fim: c.now + t, dur: t } satisfies St;
  },

  chave: (st: St) => `${st.fase}:${st.i}`,
  deadline: (st: St) => st.fim,

  // Traços não são guardados: vão direto para a tela, que desenha.
  relay(st: St, _c, pid, m) {
    if (st.fase !== "desenhando" || pid !== st.ordem[st.i]) return null;
    if (m.a === "limpar") return { k: "l" };
    if (m.a !== "tracos" || !Array.isArray(m.p) || m.p.length === 0 || m.p.length > 80) return null;
    const p = m.p.map((q: any) => [Number(q?.[0]), Number(q?.[1])]);
    if (p.some(([x, y]: number[]) => !(x >= 0 && x <= 1000 && y >= 0 && y <= 1000))) return null;
    return { k: "t", n: m.n ? 1 : 0, c: Math.max(0, Math.min(5, m.c | 0)), w: Math.max(1, Math.min(4, m.w | 0)), p: p.map(([x, y]: number[]) => [x | 0, y | 0]) };
  },

  act(st: St, c, pid, m) {
    if (m.a !== "chutar" || st.fase !== "desenhando" || pid === st.ordem[st.i] || st.acertos[pid]) return;
    const t = limpar(m.txt, 30);
    if (!t) return;
    const eu = c.players.find((p) => p.id === pid);
    if (!eu) return;
    if (norm(t) === norm(st.palavras[st.i])) {
      st.acertos[pid] = c.now;
      const g = 300 + Math.round((700 * Math.max(0, (st.fim ?? 0) - c.now)) / st.dur);
      st.ganhos[pid] = g;
      st.pontos[pid] = (st.pontos[pid] ?? 0) + g;
      const d = st.ordem[st.i];
      st.pontos[d] = (st.pontos[d] ?? 0) + 100;
      st.ganhos[d] = (st.ganhos[d] ?? 0) + 100;
      st.feed.push({ n: eu.name, c: eu.color, ok: true });
    } else st.feed.push({ n: eu.name, c: eu.color, txt: t });
    st.feed = st.feed.slice(-8);
  },

  tick(st: St, c) {
    const vencido = c.now >= (st.fim ?? 0);
    if (st.fase === "desenhando") {
      const d = st.ordem[st.i];
      const chutadores = c.players.filter((p) => p.id !== d && c.online.has(p.id));
      const todos = chutadores.length > 0 && chutadores.every((p) => st.acertos[p.id]);
      if (vencido || todos || !c.online.has(d)) fixa(st, c, "resultado", T_RES);
    } else if (st.fase === "resultado" && vencido) {
      st.i++;
      if (st.i >= st.ordem.length) { st.fase = "fim"; st.fim = null; return; }
      st.acertos = {}; st.feed = []; st.ganhos = {};
      fixa(st, c, "desenhando", T_DES);
    }
  },

  bot(st: St, c, id) {
    if (st.fase !== "desenhando") return null;
    const d = st.ordem[st.i], dec = decorrido(st, c);
    if (id === d) { // desenhista: rabisca na tela
      const t = c.now / 500;
      const p = Array.from({ length: 6 }, (_, k) => [Math.round(500 + 330 * Math.cos(t + k * 0.15) * Math.cos(t * 0.3)), Math.round(500 + 330 * Math.sin(t * 1.3 + k * 0.15))]);
      return { a: "tracos", n: dec < 0.03 ? 1 : 0, c: Math.floor(limiar(id, "c" + st.i, 0, 4.99)), w: 2, p };
    }
    if (st.acertos[id]) return null;
    const eu = c.players.find((p) => p.id === id);
    if (!eu) return null;
    if (!st.feed.some((f) => f.n === eu.name && !f.ok) && dec >= limiar(id, "e" + st.i, 0.08, 0.45)) return { a: "chutar", txt: sorteia(CHUTES_BOT) };
    if (limiar(id, "s" + st.i, 0, 1) < 0.65 && dec >= limiar(id, "c" + st.i, 0.3, 0.9)) return { a: "chutar", txt: st.palavras[st.i] }; // uns 65% dos bots descobrem
    return null;
  },

  view(st: St, c: Ctx, pid) {
    const lista = placar(st.pontos, c);
    if (st.fase === "fim") return pid === null ? { fase: "fim", placar: lista.slice(0, 12) } : { fase: "fim", pos: posicao(lista, pid), pontos: st.pontos[pid] ?? 0, n: lista.length };
    const d = c.players.find((p) => p.id === st.ordem[st.i]);
    const palavra = st.palavras[st.i];
    const base = { fase: st.fase, i: st.i + 1, total: st.ordem.length, desenhista: { name: d?.name ?? "?", color: d?.color ?? 0 }, ms: restante(st.fim, c), dur: st.dur };
    const acertaram = Object.keys(st.acertos).length;
    if (pid === null) {
      if (st.fase === "desenhando") return { ...base, dica: dica(palavra), acertaram, de: Math.max(0, c.players.filter((p) => p.id !== st.ordem[st.i] && c.online.has(p.id)).length), feed: st.feed };
      return { ...base, palavra, quem: c.players.filter((p) => st.acertos[p.id]).map((p) => p.name), placar: lista.slice(0, 5) };
    }
    if (st.fase === "desenhando") {
      if (pid === st.ordem[st.i]) return { ...base, souDesenhista: true, palavra };
      return { ...base, souDesenhista: false, dica: dica(palavra), acertou: !!st.acertos[pid], ganho: st.ganhos[pid] ?? 0 };
    }
    return { ...base, palavra, ganho: st.ganhos[pid] ?? 0, pontos: st.pontos[pid] ?? 0, pos: posicao(lista, pid) };
  },
};
