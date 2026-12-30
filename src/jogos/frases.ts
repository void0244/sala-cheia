import { Game, Ctx, shuffle, placar, posicao, restante, limpar, decorrido, limiar, sorteia, ajuste } from "./tipos";
import { gerarFrases } from "./dados/geradores";

const RESPOSTAS_BOT = ["Foi o estagiário", "Eu juro que era o gato", "Culpa do Mercúrio retrógrado", "Meu cachorro comeu", "Nem lembro", "Era pra ser surpresa", "Só funciona às terças", "Com muito glitter", "Ninguém pediu, mas eu fiz", "Tava em reunião", "Pergunta pro meu advogado", "Foi sem querer querendo", "Segredo de família", "Aprovado por pinguins", "Depende do dia", "Chama o síndico", "Coisa da minha sogra", "Era melhor ter ficado em casa", "Só eu entendo", "Isso se resolve com café", "Mamãe disse que pode", "Foi o vento", "Não era bem isso", "Eu avisei", "Nunca mais", "Quem pagou essa conta?", "Só mais cinco minutinhos", "Tinha promoção", "Parecia uma boa ideia", "Foi mal, galera"];
const RODADAS = 4, T_ESC = 40000, T_VOTO = 25000, T_RES = 10000;
type St = {
  fase: "escrever" | "votar" | "resultado" | "fim"; i: number; prompts: string[];
  resp: Record<string, string>; ordem: string[]; votos: Record<string, number>; cont: number[];
  ganhos: Record<string, number>; pontos: Record<string, number>; fim: number | null; dur: number;
};
function fixa(st: St, c: Ctx, fase: St["fase"], ms: number) { st.fase = fase; st.dur = Math.round(ms * c.k); st.fim = c.now + st.dur; }

export const frases: Game = {
  id: "frases",
  ajustes: [{ chave: "rodadas", rotulo: "Rodadas", opcoes: [2, 4, 6, 8], padrao: 4 }],
  nome: "Melhor resposta",
  desc: "Complete a frase da forma mais engraçada. A sala vota na melhor.",
  min: 3,
  regras: "Uma frase para completar aparece na tela. Escreva sua resposta no celular. Depois todas as respostas aparecem sem nome e cada um vota na que mais gostou (menos na sua).",

  start(c) {
    const t = Math.round(T_ESC * c.k);
    return { fase: "escrever", i: 0, prompts: gerarFrases(ajuste(c, "rodadas", RODADAS)), resp: {}, ordem: [], votos: {}, cont: [], ganhos: {}, pontos: Object.fromEntries(c.players.map((p) => [p.id, 0])), fim: c.now + t, dur: t } satisfies St;
  },

  chave: (st: St) => `${st.fase}:${st.i}`,
  deadline: (st: St) => st.fim,

  act(st: St, _c, pid, m) {
    if (m.a === "escrever" && st.fase === "escrever" && !st.resp[pid]) {
      const t = limpar(m.txt, 60);
      if (t) st.resp[pid] = t;
    } else if (m.a === "votar" && st.fase === "votar") {
      if (Number.isInteger(m.k) && m.k >= 0 && m.k < st.ordem.length && st.ordem[m.k] !== pid) st.votos[pid] = m.k;
    }
  },

  tick(st: St, c) {
    const on = c.players.filter((p) => c.online.has(p.id));
    const vencido = c.now >= (st.fim ?? 0);
    if (st.fase === "escrever" && (vencido || (on.length > 0 && on.every((p) => st.resp[p.id])))) {
      st.ordem = shuffle(Object.keys(st.resp));
      st.votos = {}; st.cont = st.ordem.map(() => 0);
      if (st.ordem.length < 2) { st.ganhos = {}; fixa(st, c, "resultado", T_RES); return; }
      fixa(st, c, "votar", T_VOTO);
    } else if (st.fase === "votar" && (vencido || (on.length > 0 && on.every((p) => st.votos[p.id] !== undefined)))) {
      st.cont = st.ordem.map(() => 0);
      for (const k of Object.values(st.votos)) st.cont[k]++;
      const max = Math.max(0, ...st.cont);
      st.ganhos = {};
      st.ordem.forEach((id, k) => { const g = st.cont[k] * 100 + (max > 0 && st.cont[k] === max ? 200 : 0); if (g) st.ganhos[id] = g; });
      for (const [id, g] of Object.entries(st.ganhos)) st.pontos[id] = (st.pontos[id] ?? 0) + g;
      fixa(st, c, "resultado", T_RES);
    } else if (st.fase === "resultado" && vencido) {
      st.i++;
      if (st.i >= st.prompts.length) { st.fase = "fim"; st.fim = null; return; }
      st.resp = {}; st.ordem = []; st.votos = {}; st.ganhos = {};
      fixa(st, c, "escrever", T_ESC);
    }
  },

  bot(st: St, c, id) {
    if (st.fase === "escrever" && !st.resp[id] && decorrido(st, c) >= limiar(id, "e" + st.i, 0.1, 0.7)) return { a: "escrever", txt: sorteia(RESPOSTAS_BOT) };
    if (st.fase === "votar" && st.votos[id] === undefined && decorrido(st, c) >= limiar(id, "v" + st.i, 0.15, 0.75)) {
      const ks = st.ordem.map((_, k) => k).filter((k) => st.ordem[k] !== id);
      return ks.length ? { a: "votar", k: sorteia(ks) } : null;
    }
    return null;
  },

  view(st: St, c: Ctx, pid) {
    const lista = placar(st.pontos, c);
    if (st.fase === "fim") return pid === null ? { fase: "fim", placar: lista.slice(0, 12) } : { fase: "fim", pos: posicao(lista, pid), pontos: st.pontos[pid] ?? 0, n: lista.length };
    const base = { fase: st.fase, i: st.i + 1, total: st.prompts.length, prompt: st.prompts[st.i], ms: restante(st.fim, c), dur: st.dur };
    const on = c.players.filter((p) => c.online.has(p.id)).length;
    const nome = (id: string) => c.players.find((p) => p.id === id);
    if (pid === null) {
      if (st.fase === "escrever") return { ...base, enviaram: Object.keys(st.resp).length, de: on };
      if (st.fase === "votar") return { ...base, respostas: st.ordem.map((id, k) => ({ k, texto: st.resp[id] })), votaram: Object.keys(st.votos).length, de: on };
      const ranking = st.ordem.map((id, k) => ({ texto: st.resp[id], name: nome(id)?.name ?? "?", color: nome(id)?.color ?? 0, votos: st.cont[k] ?? 0 })).sort((a, b) => b.votos - a.votos);
      return { ...base, ranking, placar: lista.slice(0, 5) };
    }
    if (st.fase === "escrever") return { ...base, enviou: st.resp[pid] ?? null };
    if (st.fase === "votar") {
      return { ...base, voto: st.votos[pid] ?? null, opcoes: st.ordem.map((id, k) => ({ k, texto: st.resp[id] })).filter((o) => st.ordem[o.k] !== pid) };
    }
    const k = st.ordem.indexOf(pid);
    return { ...base, meu: st.resp[pid] ? { texto: st.resp[pid], votos: k >= 0 ? st.cont[k] ?? 0 : 0 } : null, ganho: st.ganhos[pid] ?? 0, pontos: st.pontos[pid] ?? 0, pos: posicao(lista, pid) };
  },
};
