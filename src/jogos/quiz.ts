import { Game, Ctx, shuffle, placar, posicao, restante, decorrido, limiar, sorteia, ajuste } from "./tipos";
import { gerarQuiz } from "./dados/geradores";

const RODADAS = 8, T_PERG = 15000, T_RES = 6000;
type Q = { q: string; alts: string[]; certa: number };
type St = {
  fase: "pergunta" | "resultado" | "fim"; i: number; qs: Q[];
  resp: Record<string, { alt: number; t: number }>; pontos: Record<string, number>;
  ganho: Record<string, number>; dist: number[]; fim: number | null; dur: number;
};

export const quiz: Game = {
  id: "quiz",
  ajustes: [{ chave: "rodadas", rotulo: "Perguntas", opcoes: [5, 8, 12, 15, 20], padrao: 8 }],
  nome: "Quiz relâmpago",
  desc: "Perguntas de conhecimentos gerais. Quem acerta mais rápido ganha mais.",
  min: 2,
  regras: "Leia a pergunta na tela e toque na resposta no celular. Quem acerta mais rápido ganha mais pontos.",

  start(c) {
    const t = Math.round(T_PERG * c.k);
    const qs = gerarQuiz(ajuste(c, "rodadas", RODADAS)).map(([q, certa, ...erradas]) => {
      const alts = shuffle([certa, ...erradas]);
      return { q, alts, certa: alts.indexOf(certa) };
    });
    return { fase: "pergunta", i: 0, qs, resp: {}, pontos: Object.fromEntries(c.players.map((p) => [p.id, 0])), ganho: {}, dist: [0, 0, 0, 0], fim: c.now + t, dur: t } satisfies St;
  },

  chave: (st: St) => `${st.fase}:${st.i}`,
  deadline: (st: St) => st.fim,

  act(st: St, c, pid, m) {
    if (m.a !== "responder" || st.fase !== "pergunta" || st.resp[pid]) return;
    if (!Number.isInteger(m.alt) || m.alt < 0 || m.alt > 3) return;
    st.resp[pid] = { alt: m.alt, t: c.now };
  },

  tick(st: St, c) {
    if (st.fase === "pergunta") {
      const on = c.players.filter((p) => c.online.has(p.id));
      const todos = on.length > 0 && on.every((p) => st.resp[p.id]);
      if (!todos && c.now < (st.fim ?? 0)) return;
      const q = st.qs[st.i];
      st.ganho = {}; st.dist = [0, 0, 0, 0];
      for (const [id, r] of Object.entries(st.resp)) {
        st.dist[r.alt]++;
        if (r.alt === q.certa) {
          st.ganho[id] = 500 + Math.round((500 * Math.max(0, (st.fim ?? 0) - r.t)) / st.dur);
          st.pontos[id] = (st.pontos[id] ?? 0) + st.ganho[id];
        }
      }
      st.fase = "resultado"; st.dur = Math.round(T_RES * c.k); st.fim = c.now + st.dur;
    } else if (st.fase === "resultado" && c.now >= (st.fim ?? 0)) {
      st.i++;
      if (st.i >= st.qs.length) { st.fase = "fim"; st.fim = null; return; }
      st.fase = "pergunta"; st.resp = {}; st.ganho = {};
      st.dur = Math.round(T_PERG * c.k); st.fim = c.now + st.dur;
    }
  },

  deslocar(st: St, ms: number) { for (const r of Object.values(st.resp)) r.t += ms; },

  bot(st: St, c, id) {
    if (st.fase !== "pergunta" || st.resp[id] || decorrido(st, c) < limiar(id, "q" + st.i, 0.1, 0.8)) return null;
    const q = st.qs[st.i];
    return { a: "responder", alt: Math.random() < 0.5 ? q.certa : sorteia([0, 1, 2, 3]) }; // acerta uns 60% das vezes
  },

  view(st: St, c: Ctx, pid) {
    const lista = placar(st.pontos, c);
    if (st.fase === "fim") return pid === null ? { fase: "fim", placar: lista.slice(0, 12) } : { fase: "fim", pos: posicao(lista, pid), pontos: st.pontos[pid] ?? 0, n: lista.length };
    const q = st.qs[st.i];
    const base = { fase: st.fase, i: st.i + 1, total: st.qs.length, q: q.q, alts: q.alts, ms: restante(st.fim, c), dur: st.dur };
    if (st.fase === "pergunta") {
      if (pid === null) return { ...base, resp: Object.keys(st.resp).length, de: c.players.filter((p) => c.online.has(p.id)).length };
      return { ...base, escolha: st.resp[pid]?.alt ?? null };
    }
    if (pid === null) return { ...base, certa: q.certa, dist: st.dist, placar: lista.slice(0, 5) };
    const r = st.resp[pid];
    return { ...base, certa: q.certa, escolha: r?.alt ?? null, acertou: r ? r.alt === q.certa : null, ganho: st.ganho[pid] ?? 0, pontos: st.pontos[pid] ?? 0, pos: posicao(lista, pid) };
  },
};
