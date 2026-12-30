import { Game, Ctx, placar, posicao, restante, decorrido, limiar, sorteia, ajuste } from "./tipos";
import { gerarQmp } from "./dados/geradores";

const RODADAS = 8, T_VOTO = 20000, T_RES = 7000;

type St = {
  fase: "votando" | "resultado" | "fim"; i: number; perguntas: string[];
  votos: Record<string, string>; cont: Record<string, number>; pontos: Record<string, number>;
  fim: number | null; dur: number;
};

export const qmp: Game = {
  id: "qmp",
  ajustes: [{ chave: "rodadas", rotulo: "Frases", opcoes: [5, 8, 12, 15], padrao: 8 }],
  nome: "Quem é mais provável",
  desc: "Todo mundo vota em quem combina mais com a frase.",
  min: 3,
  regras: "Aparece uma frase na tela. Escolha no celular quem combina mais com ela. Cada voto recebido vale 100 pontos.",

  start(c) {
    const t = Math.round(T_VOTO * c.k);
    return {
      fase: "votando", i: 0, perguntas: gerarQmp(ajuste(c, "rodadas", RODADAS)), votos: {}, cont: {},
      pontos: Object.fromEntries(c.players.map((p) => [p.id, 0])), fim: c.now + t, dur: t,
    } satisfies St;
  },

  chave: (st: St) => `${st.fase}:${st.i}`,
  deadline: (st: St) => st.fim,

  act(st: St, c, pid, m) {
    if (m.a !== "votar" || st.fase !== "votando") return;
    const alvo = m.alvo;
    if (typeof alvo !== "string" || alvo === pid || !c.players.some((p) => p.id === alvo)) return;
    st.votos[pid] = alvo;
  },

  tick(st: St, c) {
    if (st.fase === "votando") {
      const on = c.players.filter((p) => c.online.has(p.id));
      const todos = on.length > 0 && on.every((p) => st.votos[p.id]);
      if (!todos && c.now < (st.fim ?? 0)) return;
      st.cont = {};
      for (const alvo of Object.values(st.votos)) st.cont[alvo] = (st.cont[alvo] ?? 0) + 1;
      for (const [id, n] of Object.entries(st.cont)) st.pontos[id] = (st.pontos[id] ?? 0) + n * 100;
      st.fase = "resultado"; st.dur = Math.round(T_RES * c.k); st.fim = c.now + st.dur;
    } else if (st.fase === "resultado" && c.now >= (st.fim ?? 0)) {
      st.i++;
      if (st.i >= st.perguntas.length) { st.fase = "fim"; st.fim = null; return; }
      st.fase = "votando"; st.votos = {}; st.cont = {};
      st.dur = Math.round(T_VOTO * c.k); st.fim = c.now + st.dur;
    }
  },

  bot(st: St, c, id) {
    if (st.fase !== "votando" || st.votos[id] || decorrido(st, c) < limiar(id, "v" + st.i)) return null;
    const alvo = sorteia(c.players.filter((p) => p.id !== id));
    return alvo ? { a: "votar", alvo: alvo.id } : null;
  },

  view(st: St, c: Ctx, pid) {
    const base = { fase: st.fase, i: st.i + 1, total: st.perguntas.length, pergunta: st.perguntas[st.i], ms: restante(st.fim, c), dur: st.dur };
    const lista = placar(st.pontos, c);
    const maxVotos = Math.max(0, ...Object.values(st.cont));
    if (st.fase === "fim") return pid === null ? { fase: "fim", placar: lista.slice(0, 12) } : { fase: "fim", pos: posicao(lista, pid), pontos: st.pontos[pid] ?? 0, n: lista.length };
    if (pid === null) {
      if (st.fase === "votando") {
        const on = c.players.filter((p) => c.online.has(p.id)).length;
        return { ...base, votaram: Object.keys(st.votos).length, de: on };
      }
      const ranking = c.players.map((p) => ({ id: p.id, name: p.name, color: p.color, votos: st.cont[p.id] ?? 0 })).filter((r) => r.votos > 0).sort((a, b) => b.votos - a.votos).slice(0, 6);
      return { ...base, ranking, max: maxVotos, placar: lista.slice(0, 5) };
    }
    if (st.fase === "votando") {
      return { ...base, voto: st.votos[pid] ?? null, opcoes: c.players.filter((p) => p.id !== pid).map((p) => ({ id: p.id, name: p.name, color: p.color })) };
    }
    const lideres = c.players.filter((p) => maxVotos > 0 && (st.cont[p.id] ?? 0) === maxVotos).map((p) => p.name);
    return { ...base, meus: st.cont[pid] ?? 0, lideres, souLider: maxVotos > 0 && (st.cont[pid] ?? 0) === maxVotos };
  },
};
