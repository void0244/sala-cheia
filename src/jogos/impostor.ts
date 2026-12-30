import { Game, Ctx, shuffle, placar, posicao, restante, limpar, decorrido, limiar, sorteia, ajuste } from "./tipos";
import { sortearImpostor } from "./dados/geradores";

const RODADAS = 3;
const DICAS_BOT = ["comum", "conhecido", "normal", "interessante", "popular", "útil", "antigo", "bonito", "famoso", "grande", "pequeno", "divertido", "barulhento", "colorido", "gostoso", "rápido", "caro", "barato", "leve", "pesado", "redondo", "quente", "frio", "macio", "duro", "brilhante", "perigoso", "raro", "clássico", "moderno"];
const T = { revelar: 8000, dicas: 30000, debate: 25000, votacao: 20000, resultado: 8000 };
type Fase = "revelar" | "dicas" | "debate" | "votacao" | "resultado" | "fim";
type St = {
  fase: Fase; r: number; rodadas: { cat: string; palavra: string }[]; cat: string; palavra: string; impostor: string;
  dicas: Record<string, string>; votos: Record<string, string>; cont: Record<string, number>;
  pegou: boolean; ganhos: Record<string, number>; pontos: Record<string, number>; fim: number | null; dur: number;
};

function fixa(st: St, c: Ctx, fase: Fase, ms: number) { st.fase = fase; st.dur = Math.round(ms * c.k); st.fim = c.now + st.dur; }

function nova(st: St, c: Ctx) {
  st.cat = st.rodadas[st.r].cat;
  st.palavra = st.rodadas[st.r].palavra;
  const on = c.players.filter((p) => c.online.has(p.id));
  st.impostor = shuffle(on.length ? on : c.players)[0].id;
  st.dicas = {}; st.votos = {}; st.cont = {}; st.ganhos = {}; st.pegou = false;
  fixa(st, c, "revelar", T.revelar);
}

export const impostor: Game = {
  id: "impostor",
  ajustes: [{ chave: "rodadas", rotulo: "Rodadas", opcoes: [1, 3, 5, 8], padrao: 3 }],
  nome: "Impostor",
  desc: "Todo mundo sabe a palavra, menos um. Descubra quem é.",
  min: 3,
  regras: "Todos recebem a mesma palavra no celular, menos o impostor. Cada um escreve uma dica de uma palavra, sem entregar demais. Depois todos conversam e votam em quem parece o impostor.",

  start(c) {
    const st = { r: 0, rodadas: sortearImpostor(ajuste(c, "rodadas", RODADAS)), pontos: Object.fromEntries(c.players.map((p) => [p.id, 0])) } as St;
    nova(st, c);
    return st;
  },

  chave: (st: St) => `${st.fase}:${st.r}`,
  deadline: (st: St) => st.fim,

  act(st: St, c, pid, m) {
    if (m.a === "dica" && st.fase === "dicas" && !st.dicas[pid]) {
      const t = limpar(m.txt, 16).split(" ")[0];
      if (t) st.dicas[pid] = t;
    } else if (m.a === "votar" && st.fase === "votacao") {
      if (typeof m.alvo === "string" && m.alvo !== pid && c.players.some((p) => p.id === m.alvo)) st.votos[pid] = m.alvo;
    }
  },

  tick(st: St, c) {
    const on = c.players.filter((p) => c.online.has(p.id));
    const todos = (mapa: Record<string, string>) => on.length > 0 && on.every((p) => mapa[p.id]);
    const vencido = c.now >= (st.fim ?? 0);
    if (st.fase === "revelar" && vencido) fixa(st, c, "dicas", T.dicas);
    else if (st.fase === "dicas" && (vencido || todos(st.dicas))) fixa(st, c, "debate", T.debate);
    else if (st.fase === "debate" && vencido) fixa(st, c, "votacao", T.votacao);
    else if (st.fase === "votacao" && (vencido || todos(st.votos))) {
      st.cont = {};
      for (const alvo of Object.values(st.votos)) st.cont[alvo] = (st.cont[alvo] ?? 0) + 1;
      const max = Math.max(0, ...Object.values(st.cont));
      const lideres = Object.keys(st.cont).filter((id) => st.cont[id] === max);
      st.pegou = max > 0 && lideres.length === 1 && lideres[0] === st.impostor;
      st.ganhos = {};
      if (st.pegou) for (const [v, alvo] of Object.entries(st.votos)) { if (alvo === st.impostor) st.ganhos[v] = 100; }
      else st.ganhos[st.impostor] = 300;
      for (const [id, g] of Object.entries(st.ganhos)) st.pontos[id] = (st.pontos[id] ?? 0) + g;
      fixa(st, c, "resultado", T.resultado);
    } else if (st.fase === "resultado" && vencido) {
      st.r++;
      if (st.r >= st.rodadas.length) { st.fase = "fim"; st.fim = null; } else nova(st, c);
    }
  },

  bot(st: St, c, id) {
    if (st.fase === "dicas" && !st.dicas[id] && decorrido(st, c) >= limiar(id, "d" + st.r, 0.1, 0.7)) return { a: "dica", txt: sorteia(DICAS_BOT) };
    if (st.fase === "votacao" && !st.votos[id] && decorrido(st, c) >= limiar(id, "v" + st.r, 0.15, 0.75)) {
      const outros = c.players.filter((p) => p.id !== id);
      const sabe = id !== st.impostor && Math.random() < 0.4; // quem não é o impostor às vezes desconfia da pessoa certa
      return { a: "votar", alvo: sabe ? st.impostor : sorteia(outros).id };
    }
    return null;
  },

  view(st: St, c: Ctx, pid) {
    const lista = placar(st.pontos, c);
    if (st.fase === "fim") return pid === null ? { fase: "fim", placar: lista.slice(0, 12) } : { fase: "fim", pos: posicao(lista, pid), pontos: st.pontos[pid] ?? 0, n: lista.length };
    const base = { fase: st.fase, r: st.r + 1, total: st.rodadas.length, cat: st.cat, ms: restante(st.fim, c), dur: st.dur };
    const on = c.players.filter((p) => c.online.has(p.id)).length;
    const dicas = c.players.map((p) => ({ name: p.name, color: p.color, dica: st.dicas[p.id] ?? "—" }));
    const imp = c.players.find((p) => p.id === st.impostor);

    if (pid === null) {
      if (st.fase === "revelar") return base;
      if (st.fase === "dicas") return { ...base, enviaram: Object.keys(st.dicas).length, de: on };
      if (st.fase === "debate") return { ...base, dicas };
      if (st.fase === "votacao") return { ...base, dicas, votaram: Object.keys(st.votos).length, de: on };
      const votos = c.players.map((p) => ({ name: p.name, color: p.color, n: st.cont[p.id] ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
      return { ...base, impostor: { name: imp?.name ?? "?", color: imp?.color ?? 0 }, palavra: st.palavra, pegou: st.pegou, votos };
    }

    const souImpostor = pid === st.impostor;
    const papel = { souImpostor, palavra: souImpostor ? null : st.palavra };
    if (st.fase === "revelar") return { ...base, ...papel };
    if (st.fase === "dicas") return { ...base, ...papel, enviou: st.dicas[pid] ?? null };
    if (st.fase === "debate") return { ...base, ...papel, dicas };
    if (st.fase === "votacao") return { ...base, ...papel, voto: st.votos[pid] ?? null, opcoes: c.players.filter((p) => p.id !== pid).map((p) => ({ id: p.id, name: p.name, color: p.color })) };
    return { ...base, ...papel, pegou: st.pegou, impostorNome: imp?.name ?? "?", palavra: st.palavra, ganho: st.ganhos[pid] ?? 0, pontos: st.pontos[pid] ?? 0 };
  },
};
