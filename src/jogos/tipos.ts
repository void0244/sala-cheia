export type Jogador = { id: string; name: string; color: number; bot?: boolean }; // color = número do boneco (0 a 19)
// k = fator de tempo (1 normal; 0.1 nos testes automáticos)
export type Ctx = { players: Jogador[]; online: Set<string>; now: number; k: number; ajustes?: Record<string, number> };
// Ajuste que o líder escolhe antes da partida (ex.: número de rodadas).
export type Ajuste = { chave: string; rotulo: string; opcoes: number[]; padrao: number };

export interface Game {
  id: string;
  nome: string;
  desc: string;
  min: number;
  regras: string; // texto da tela de "como jogar" (6 s antes de cada partida)
  celMs?: number; // jogos em tempo real: de quanto em quanto tempo os celulares também recebem a visão (ex.: golfe)
  bot?(st: any, c: Ctx, id: string): any | any[] | null; // ação de um jogador-robô neste instante (ou null)
  deslocar?(st: any, ms: number): void; // ao pausar/retomar: ajusta horários guardados no estado
  ajustes?: Ajuste[];
  quieto?(st: any): boolean; // tempo real: nada está se mexendo (não precisa mandar a tela a cada passo)
  tickMs?: number; // jogos em tempo real: o servidor simula a cada tickMs e manda só à tela
  relay?(st: any, c: Ctx, pid: string, m: any): any | null; // repassa direto à tela, sem guardar (ex.: traços do desenho)
  start(c: Ctx): any;
  act(st: any, c: Ctx, pid: string, m: any): void;
  tick(st: any, c: Ctx): void; // avança por tempo ou quando todos responderam
  chave(st: any): string; // muda quando a fase muda (decide quem recebe broadcast)
  deadline(st: any): number | null; // próximo momento em que algo acontece sozinho
  view(st: any, c: Ctx, pid: string | null): any; // pid null = tela
}

export function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  const u = new Uint32Array(r.length);
  crypto.getRandomValues(u);
  for (let i = r.length - 1; i > 0; i--) {
    const j = u[i] % (i + 1);
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

export function placar(pontos: Record<string, number>, c: Ctx) {
  return c.players
    .map((p) => ({ id: p.id, name: p.name, color: p.color, pontos: pontos[p.id] ?? 0 }))
    .sort((a, b) => b.pontos - a.pontos);
}

export const posicao = (lista: { id: string; pontos: number }[], id: string) => {
  const me = lista.find((x) => x.id === id);
  return me ? lista.findIndex((x) => x.pontos === me.pontos) + 1 : lista.length;
};

export const restante = (fim: number | null, c: Ctx) => (fim === null ? 0 : Math.max(0, fim - c.now));

export const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();

const PROIBIDAS = ["porra", "caralho", "puta", "buceta", "viado", "cuzao", "cuzão"];
const RE_PROIBIDAS = new RegExp(`(?<![\\p{L}])(${PROIBIDAS.join("|")})(?![\\p{L}])`, "giu");

// Texto digitado por jogadores: sem HTML, sem quebras, tamanho limitado, palavrões trocados por ***.
export function limpar(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  const t = v.replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
  return t.replace(RE_PROIBIDAS, "***");
}

// Para bots: quanto do tempo da fase já passou (0 a 1) e um "limiar" estável por bot e fase (cada bot age num momento diferente).
export const decorrido = (st: { fim: number | null; dur: number }, c: Ctx) => (st.fim === null || !st.dur ? 1 : 1 - Math.max(0, st.fim - c.now) / st.dur);
export function limiar(id: string, chave: string, min = 0.12, max = 0.75): number {
  let h = 2166136261;
  for (const ch of id + "|" + chave) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return min + ((h >>> 0) / 4294967295) * (max - min);
}
export const sorteia = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

export const ajuste = (c: Ctx, chave: string, padrao: number) => c.ajustes?.[chave] ?? padrao;
