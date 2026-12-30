import { Game, Ctx, shuffle, placar, posicao, restante, decorrido, limiar, sorteia, ajuste } from "./tipos";

const RODADAS = 3, T_PUXA = 15000, T_RES = 5000;
type St = {
  fase: "puxando" | "resultado" | "fim"; i: number; eq: Record<string, 0 | 1>;
  total: number; toques: [number, number]; ind: Record<string, number>; vit: [number, number]; ult: number;
  pontos: Record<string, number>; fim: number | null; dur: number;
};
const fixa = (st: St, c: Ctx, fase: St["fase"], ms: number) => { st.fase = fase; st.dur = Math.round(ms * c.k); st.fim = c.now + st.dur; };
const tam = (st: St, e: 0 | 1) => Math.max(1, Object.values(st.eq).filter((x) => x === e).length);
// Força de cada time = toques por jogador (times com 1 pessoa a mais não levam vantagem).
const forca = (st: St) => [st.toques[0] / tam(st, 0), st.toques[1] / tam(st, 1)];
const corda = (st: St) => { const [a, b] = forca(st); return a + b === 0 ? 0 : (b - a) / (a + b); }; // -1 (time 0 vence) a +1 (time 1)

export const cabo: Game = {
  id: "cabo",
  ajustes: [{ chave: "rodadas", rotulo: "Rodadas", opcoes: [1, 3, 5, 7], padrao: 3 }],
  nome: "Cabo de guerra",
  desc: "Dois times, um botão. Quem toca mais rápido puxa a corda.",
  min: 4,
  regras: "A sala se divide em dois times. Toque no botão do celular o mais rápido que conseguir para puxar a corda para o seu lado. Ganha o time que vencer mais rodadas.",
  tickMs: 200,

  start(c) {
    const ids = shuffle(c.players.map((p) => p.id));
    const t = Math.round(T_PUXA * c.k);
    return { fase: "puxando", i: 0, total: ajuste(c, "rodadas", RODADAS), eq: Object.fromEntries(ids.map((id, k) => [id, (k % 2) as 0 | 1])), toques: [0, 0], ind: {}, vit: [0, 0], ult: 0, pontos: Object.fromEntries(ids.map((id) => [id, 0])), fim: c.now + t, dur: t } satisfies St;
  },

  chave: (st: St) => `${st.fase}:${st.i}`,
  deadline: (st: St) => st.fim,

  act(st: St, _c, pid, m) {
    if (m.a !== "toque" || st.fase !== "puxando" || st.eq[pid] === undefined) return;
    st.toques[st.eq[pid]]++;
    st.ind[pid] = (st.ind[pid] ?? 0) + 1;
  },

  tick(st: St, c) {
    const vencido = c.now >= (st.fim ?? 0);
    if (st.fase === "puxando" && vencido) {
      const pos = corda(st);
      if (pos !== 0) {
        const w = pos > 0 ? 1 : 0;
        st.vit[w]++;
        for (const [id, e] of Object.entries(st.eq)) if (e === w) st.pontos[id] += 300;
      }
      fixa(st, c, "resultado", T_RES);
    } else if (st.fase === "resultado" && vencido) {
      st.i++;
      if (st.i >= st.total) { st.fase = "fim"; st.fim = null; return; }
      st.toques = [0, 0]; st.ind = {};
      fixa(st, c, "puxando", T_PUXA);
    }
  },

  bot(st: St, _c, id) {
    if (st.fase !== "puxando" || st.eq[id] === undefined) return null;
    return Math.random() < 0.5 ? [{ a: "toque" }] : [{ a: "toque" }, { a: "toque" }]; // uns 3 a 6 toques por segundo
  },

  view(st: St, c: Ctx, pid) {
    const lista = placar(st.pontos, c);
    const venc = st.vit[0] === st.vit[1] ? -1 : st.vit[1] > st.vit[0] ? 1 : 0;
    if (st.fase === "fim") {
      return pid === null
        ? { fase: "fim", placar: lista.slice(0, 12), vit: st.vit, venc }
        : { fase: "fim", pos: posicao(lista, pid), pontos: st.pontos[pid] ?? 0, n: lista.length, souTime: st.eq[pid], venc, vit: st.vit };
    }
    const base = { fase: st.fase, i: st.i + 1, total: st.total, vit: st.vit, ms: restante(st.fim, c), dur: st.dur };
    if (pid === null) {
      const nomes = (e: number) => c.players.filter((p) => st.eq[p.id] === e).map((p) => p.name);
      return { ...base, corda: corda(st), times: [nomes(0), nomes(1)], toques: st.toques };
    }
    if (st.fase === "puxando") return { ...base, souTime: st.eq[pid] };
    return { ...base, souTime: st.eq[pid], corda: corda(st), pontos: st.pontos[pid] ?? 0, meus: st.ind[pid] ?? 0 };
  },
};
