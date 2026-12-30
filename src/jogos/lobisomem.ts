import { Game, Ctx, shuffle, restante, decorrido, limiar, sorteia, ajuste } from "./tipos";

type Papel = "lobo" | "vidente" | "medico" | "aldeao";
type Fase = "revelar" | "noite" | "amanhecer" | "debate" | "votacao" | "linchamento" | "entrepartida" | "fim";
const T = { revelar: 10000, noite: 30000, amanhecer: 7000, debate: 40000, votacao: 25000, linchamento: 7000 };
const MAX_DIAS = 7; // se a vila não resolver em 7 dias, os lobisomens vencem

type St = {
  fase: Fase; dia: number; papeis: Record<string, Papel>; vivos: Record<string, boolean>;
  alvoLobos: Record<string, string>; alvoVidente?: string; protegido?: string;
  visoes: { alvo: string; lobo: boolean }[]; morto: string | null;
  votos: Record<string, string>; cont: Record<string, number>; eliminado: string | null;
  venceu?: "lobos" | "vila"; fim: number | null; dur: number;
  partida: number; total: number; vitorias: Record<string, number>;
};

const fixa = (st: St, c: Ctx, fase: Fase, ms: number) => { st.fase = fase; st.dur = Math.round(ms * c.k); st.fim = c.now + st.dur; };
const vivosIds = (st: St) => Object.keys(st.vivos).filter((id) => st.vivos[id]);
function vitoria(st: St): "lobos" | "vila" | undefined {
  const v = vivosIds(st), lobos = v.filter((id) => st.papeis[id] === "lobo").length;
  if (lobos === 0) return "vila";
  if (lobos >= v.length - lobos) return "lobos";
}
// Mais votado; empate decide no sorteio quando `sorteia`, senão ninguém.
function maisVotado(votos: string[], sorteia: boolean): string | null {
  const cont: Record<string, number> = {};
  for (const v of votos) cont[v] = (cont[v] ?? 0) + 1;
  const max = Math.max(0, ...Object.values(cont));
  const lideres = Object.keys(cont).filter((id) => cont[id] === max);
  if (!max) return null;
  return lideres.length === 1 || sorteia ? shuffle(lideres)[0] : null;
}

function sortearPapeis(st: St, c: Ctx) {
  const ids = shuffle(c.players.map((p) => p.id));
  const n = ids.length, lobos = Math.max(1, Math.floor(n / 4));
  const papeis: Record<string, Papel> = {};
  ids.forEach((id, k) => { papeis[id] = k < lobos ? "lobo" : k === lobos ? "vidente" : k === lobos + 1 && n >= 7 ? "medico" : "aldeao"; });
  Object.assign(st, { dia: 1, papeis, vivos: Object.fromEntries(ids.map((id) => [id, true])), alvoLobos: {}, visoes: [], morto: null, votos: {}, cont: {}, eliminado: null, alvoVidente: undefined, protegido: undefined, venceu: undefined });
  fixa(st, c, "revelar", T.revelar);
}
// Fim de uma partida: conta a vitória e decide se começa outra.
function encerra(st: St, c: Ctx) {
  for (const id of Object.keys(st.papeis)) if ((st.papeis[id] === "lobo") === (st.venceu === "lobos")) st.vitorias[id] = (st.vitorias[id] ?? 0) + 1;
  if (st.partida + 1 < st.total) fixa(st, c, "entrepartida", 10000);
  else { st.fase = "fim"; st.fim = null; }
}

export const lobisomem: Game = {
  id: "lobisomem",
  ajustes: [{ chave: "partidas", rotulo: "Partidas", opcoes: [1, 2, 3, 5], padrao: 1 }],
  nome: "Lobisomem",
  desc: "A vila dorme, os lobisomens caçam. Descubra quem são antes que seja tarde.",
  min: 5,
  regras: "Cada um recebe um papel secreto no celular. De noite, os lobisomens escolhem uma vítima, a vidente investiga e o médico protege. De dia, a vila debate e vota em quem eliminar. A vila vence se pegar todos os lobisomens.",

  start(c) {
    const st = { partida: 0, total: ajuste(c, "partidas", 1), vitorias: Object.fromEntries(c.players.map((p) => [p.id, 0])) } as unknown as St;
    sortearPapeis(st, c);
    return st;
  },

  chave: (st: St) => `${st.partida}:${st.fase}:${st.dia}`,
  deadline: (st: St) => st.fim,

  act(st: St, c, pid, m) {
    if (!st.vivos[pid] || typeof m.alvo !== "string" || !st.vivos[m.alvo]) return;
    const papel = st.papeis[pid];
    if (st.fase === "noite" && m.a === "alvo") {
      if (papel === "lobo" && st.papeis[m.alvo] !== "lobo") st.alvoLobos[pid] = m.alvo;
      else if (papel === "vidente" && m.alvo !== pid) st.alvoVidente = m.alvo;
      else if (papel === "medico") st.protegido = m.alvo;
    } else if (st.fase === "votacao" && m.a === "votar" && m.alvo !== pid) st.votos[pid] = m.alvo;
  },

  tick(st: St, c) {
    const vencido = c.now >= (st.fim ?? 0);
    const on = vivosIds(st).filter((id) => c.online.has(id));
    if (st.fase === "revelar" && vencido) fixa(st, c, "noite", T.noite);
    else if (st.fase === "noite") {
      const atores = on.filter((id) => st.papeis[id] !== "aldeao");
      const prontos = atores.length > 0 && atores.every((id) => (st.papeis[id] === "lobo" ? st.alvoLobos[id] : st.papeis[id] === "vidente" ? st.alvoVidente : st.protegido));
      if (!vencido && !prontos) return;
      const vitima = maisVotado(Object.values(st.alvoLobos), true);
      st.morto = vitima && vitima !== st.protegido ? vitima : null;
      if (st.morto) st.vivos[st.morto] = false;
      const vidente = Object.keys(st.papeis).find((id) => st.papeis[id] === "vidente");
      if (vidente && st.vivos[vidente] && st.alvoVidente) st.visoes.push({ alvo: st.alvoVidente, lobo: st.papeis[st.alvoVidente] === "lobo" });
      st.alvoLobos = {}; st.alvoVidente = undefined; st.protegido = undefined;
      st.venceu = vitoria(st);
      fixa(st, c, "amanhecer", T.amanhecer);
    } else if (st.fase === "amanhecer" && vencido) {
      if (st.venceu) encerra(st, c); else { st.votos = {}; fixa(st, c, "debate", T.debate); }
    } else if (st.fase === "debate" && vencido) fixa(st, c, "votacao", T.votacao);
    else if (st.fase === "votacao" && (vencido || (on.length > 0 && on.every((id) => st.votos[id])))) {
      st.cont = {};
      for (const alvo of Object.values(st.votos)) st.cont[alvo] = (st.cont[alvo] ?? 0) + 1;
      st.eliminado = maisVotado(Object.values(st.votos), false);
      if (st.eliminado) st.vivos[st.eliminado] = false;
      st.venceu = vitoria(st);
      fixa(st, c, "linchamento", T.linchamento);
    } else if (st.fase === "entrepartida" && vencido) { st.partida++; sortearPapeis(st, c); }
    else if (st.fase === "linchamento" && vencido) {
      st.dia++;
      if (!st.venceu && st.dia > MAX_DIAS) st.venceu = "lobos";
      if (st.venceu) encerra(st, c); else { st.morto = null; fixa(st, c, "noite", T.noite); }
    }
  },

  bot(st: St, c, id) {
    if (!st.vivos[id]) return null;
    const papel = st.papeis[id], dec = decorrido(st, c);
    const vivos = vivosIds(st).filter((x) => x !== id);
    if (st.fase === "noite" && papel !== "aldeao" && dec >= limiar(id, "n" + st.dia, 0.15, 0.7)) {
      if (papel === "lobo") { if (st.alvoLobos[id]) return null; const alvos = vivos.filter((x) => st.papeis[x] !== "lobo"); return alvos.length ? { a: "alvo", alvo: sorteia(alvos) } : null; }
      if (papel === "vidente") { if (st.alvoVidente) return null; const novos = vivos.filter((x) => !st.visoes.some((v) => v.alvo === x)); const l = novos.length ? novos : vivos; return l.length ? { a: "alvo", alvo: sorteia(l) } : null; }
      if (st.protegido) return null;
      return { a: "alvo", alvo: sorteia(Math.random() < 0.2 ? [id, ...vivos] : vivos) };
    }
    if (st.fase === "votacao" && !st.votos[id] && dec >= limiar(id, "v" + st.dia, 0.2, 0.8) && vivos.length) {
      const lobos = vivos.filter((x) => st.papeis[x] === "lobo");
      let alvo: string;
      if (papel === "lobo") { const inocentes = vivos.filter((x) => st.papeis[x] !== "lobo"); alvo = sorteia(inocentes.length ? inocentes : vivos); }
      else {
        const achado = st.visoes.find((v) => v.lobo && st.vivos[v.alvo]); // a vidente acusa quem descobriu
        alvo = papel === "vidente" && achado ? achado.alvo : lobos.length && Math.random() < 0.35 ? sorteia(lobos) : sorteia(vivos);
      }
      return { a: "votar", alvo };
    }
    return null;
  },

  view(st: St, c: Ctx, pid) {
    const quem = (id: string) => { const p = c.players.find((x) => x.id === id); return p ? { id, name: p.name, color: p.color } : { id, name: "?", color: 0 }; };
    const base = { fase: st.fase, dia: st.dia, ms: restante(st.fim, c), dur: st.dur };
    const vivos = vivosIds(st).map(quem), mortos = Object.keys(st.vivos).filter((id) => !st.vivos[id]).map(quem);
    const todos = () => c.players.map((p) => ({ name: p.name, color: p.color, papel: st.papeis[p.id], vivo: !!st.vivos[p.id] }));

    if (st.fase === "fim" || st.fase === "entrepartida") {
      const extra = { ...base, partida: st.partida + 1, total: st.total };
      const ranking = st.total > 1 ? c.players.map((p) => ({ id: p.id, name: p.name, color: p.color, pontos: st.vitorias[p.id] ?? 0 })).sort((a, b) => b.pontos - a.pontos).slice(0, 8) : undefined;
      if (pid === null) return { ...extra, venceu: st.venceu, papeis: todos(), ranking };
      return { ...extra, venceu: st.venceu, papel: st.papeis[pid], ganhou: (st.papeis[pid] === "lobo") === (st.venceu === "lobos"), vitorias: st.vitorias[pid] ?? 0 };
    }
    const onVivos = vivosIds(st).filter((id) => c.online.has(id)).length;
    if (pid === null) {
      if (st.fase === "revelar") return base;
      if (st.fase === "noite" || st.fase === "debate") return { ...base, vivos, mortos };
      if (st.fase === "amanhecer") return { ...base, morto: st.morto ? quem(st.morto) : null };
      if (st.fase === "votacao") return { ...base, vivos, votaram: Object.keys(st.votos).length, de: onVivos };
      const votos = Object.keys(st.cont).map((id) => ({ ...quem(id), n: st.cont[id] })).sort((a, b) => b.n - a.n);
      return { ...base, eliminado: st.eliminado ? { ...quem(st.eliminado), papel: st.papeis[st.eliminado] } : null, votos };
    }

    const papel = st.papeis[pid], vivo = !!st.vivos[pid];
    const eu = { ...base, papel, vivo, visoes: papel === "vidente" ? st.visoes.map((v) => ({ ...quem(v.alvo), lobo: v.lobo })) : undefined };
    if (papel === "lobo") Object.assign(eu, { aliados: Object.keys(st.papeis).filter((id) => st.papeis[id] === "lobo" && id !== pid).map((id) => ({ ...quem(id), vivo: !!st.vivos[id] })) });
    if (!vivo) return eu;
    if (st.fase === "noite") {
      const alvos = vivos.filter((p) => (papel === "lobo" ? st.papeis[p.id] !== "lobo" : papel === "vidente" ? p.id !== pid : papel === "medico"));
      const escolha = papel === "lobo" ? st.alvoLobos[pid] : papel === "vidente" ? st.alvoVidente : papel === "medico" ? st.protegido : undefined;
      return { ...eu, opcoes: papel === "aldeao" ? [] : alvos, escolha: escolha ?? null };
    }
    if (st.fase === "amanhecer") return { ...eu, morto: st.morto ? quem(st.morto) : null };
    if (st.fase === "votacao") return { ...eu, opcoes: vivos.filter((p) => p.id !== pid), voto: st.votos[pid] ?? null };
    if (st.fase === "debate") return { ...eu, vivos, mortos };
    if (st.fase === "linchamento") return { ...eu, eliminado: st.eliminado ? { ...quem(st.eliminado), papel: st.papeis[st.eliminado] } : null };
    return eu;
  },
};
