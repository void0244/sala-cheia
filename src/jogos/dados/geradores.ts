// Geradores de conteúdo: combinam listas pequenas e dados do GitHub para nunca repetir de verdade.
import { QMP as QMP_FIXAS, FRASES as FRASES_FIXAS, QUIZ as QUIZ_FIXAS } from "../banco";
import { ORTOGRAFIA } from "./ortografia";
import { PAISES, ESTADOS, ELEMENTOS } from "./geografia";
import { CAT_TODAS, CAT_DESENHAVEIS } from "./palavras";

const rnd = () => Math.random();
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
const embaralha = <T,>(a: T[]): T[] => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const varios = <T,>(a: readonly T[], n: number, exceto?: T): T[] => embaralha(a.filter((x) => x !== exceto)).slice(0, n);
const peso = <T,>(opcoes: [number, T][]): T => { let r = rnd() * opcoes.reduce((s, o) => s + o[0], 0); for (const [p, v] of opcoes) { if ((r -= p) <= 0) return v; } return opcoes[0][1]; };

// ---------------------------------------------------------------- Quem é mais provável
const ACOES = ["chorar", "rir sem parar", "dormir", "cantar bem alto", "dançar sozinho", "discutir com um desconhecido", "passar mal de nervoso", "tirar mil selfies", "esquecer o nome de alguém", "contar uma piada sem graça", "pedir desculpas sem motivo", "se perder", "fazer um novo amigo", "falar alto demais", "dar risada na hora errada", "comer demais", "morrer de vergonha", "dar um conselho que ninguém pediu", "atender uma ligação importante", "esquecer a carteira", "fazer um discurso emocionado", "ficar sem bateria", "derrubar o celular", "tropeçar", "se atrapalhar todo", "fingir que entendeu", "puxar assunto com qualquer um", "chegar atrasado", "ser o primeiro a chegar", "começar uma discussão à toa", "virar o centro das atenções", "soltar um espirro enorme", "ficar com soluço", "contar um segredo sem querer", "falar o nome errado de alguém", "pegar no sono em pé", "gravar um vídeo vergonhoso", "comentar a vida dos outros", "fazer uma pergunta fora de hora", "sair correndo", "pedir o prato mais estranho do cardápio", "tentar fazer amizade com um bicho", "dar uma de guia turístico", "fingir que está ocupado", "pedir ajuda para tudo", "fazer uma dancinha viral", "assustar alguém sem querer", "esquecer o que ia falar", "inventar uma história absurda", "ficar emocionado à toa", "viver no mundo da lua", "exagerar numa história", "cantar parabéns desafinado", "perder a paciência", "rir de uma piada que não entendeu", "fazer carinho em todo animal que vê", "comer o último pedaço sem avisar", "pedir para tirar uma foto com todo mundo", "se esconder de alguém", "dar um abraço apertado em um desconhecido", "mandar áudio de cinco minutos", "responder mensagem só no dia seguinte"];
const CONTEXTOS = ["no culto", "no ensaio do louvor", "no acampamento de jovens", "na escola bíblica", "na cantina da igreja", "no retiro", "no encontro de jovens", "em um casamento", "numa reunião de trabalho", "no meio de um filme", "numa entrevista de emprego", "dentro de um elevador", "num voo longo", "na fila do banco", "durante uma prova", "numa festa de aniversário", "na academia", "no supermercado", "num ônibus lotado", "num jantar de família", "numa videochamada", "num restaurante chique", "na praia", "num churrasco", "numa viagem de carro", "num jogo de futebol", "no trânsito", "numa festa surpresa", "numa excursão da escola", "na aula mais chata do semestre", "na casa dos avós", "numa festa junina", "no meio de uma tempestade", "na fila do cinema", "na formatura", "numa reunião de condomínio", "no escritório às seis da manhã", "numa trilha", "numa feira", "num piquenique", "na sala de espera do dentista", "no meio da rua"];
// frases do dia a dia da igreja, com humor leve
const DA_IGREJA = ["dormir durante o sermão", "cantar no louvor bem alto, mesmo desafinado", "chegar atrasado na escola bíblica", "esquecer a Bíblia em casa", "fazer uma oração de vinte minutos", "confundir os nomes dos personagens da Bíblia", "saber vários versículos de cor", "chorar em todo acampamento de jovens", "ser o primeiro na fila do lanche depois do culto", "organizar a cantina da igreja", "virar regente do coral", "convidar a rua inteira para o culto", "dar o testemunho mais longo da noite", "levar um bolo para o encontro de jovens", "dar carona para meio mundo", "orar antes de qualquer coisa, até do videogame", "emprestar o casaco para quem está com frio", "ficar no som e esquecer o microfone desligado", "trocar a letra do louvor", "bater palma no ritmo errado", "puxar o amém na hora errada", "decorar o nome de todos os visitantes", "se perder procurando o livro de Obadias", "ser voluntário para tudo na igreja"];
const PROFISSOES_ENGRACADAS = ["celebridade da internet", "dono de uma padaria famosa", "apresentador de TV", "cantor de chuveiro profissional", "campeão de soletração", "youtuber de culinária", "prefeito da cidade", "astronauta", "dublê de filme de ação", "guia turístico", "vendedor de picolé na praia", "professor de ginástica", "artista de circo", "jogador de futebol famoso", "chef de cozinha", "detetive", "missionário em um país distante", "mágico de festa infantil", "apresentador de rádio", "maestro de orquestra"];
const DESAFIOS = ["uma semana sem celular", "um apocalipse zumbi", "uma ilha deserta", "uma maratona de filmes sem dormir", "um dia inteiro sem falar", "uma viagem de vinte horas de ônibus", "uma festa de criança com trinta crianças", "um mês sem açúcar", "um acampamento sem internet", "uma mudança de casa", "uma semana só comendo macarrão", "um dia sem café"];
const SUPERLATIVOS = ["o último a sair da igreja", "o primeiro a dormir", "quem mais come no rodízio", "quem mais enrola para responder mensagem", "quem sempre esquece o aniversário dos outros", "quem mais ri sozinho", "quem tem mais abas abertas no navegador", "quem mais perde as chaves", "quem mais fala dormindo", "quem sempre está com fome", "quem mais se atrasa", "quem mais manda figurinha", "quem mais chora em filme", "quem conta a mesma história toda vez", "quem mais tira foto da comida"];

export function gerarQmp(n: number): string[] {
  const usados = new Set<string>(), saida: string[] = [];
  const fixas = embaralha(QMP_FIXAS);
  let tent = 0;
  while (saida.length < n && tent++ < 200) {
    const q = peso<() => string>([
      [3, () => fixas.pop() ?? `${pick(ACOES)} ${pick(CONTEXTOS)}`],
      [4, () => pick(DA_IGREJA)],
      [4, () => `${pick(ACOES)} ${pick(CONTEXTOS)}`],
      [1, () => `virar ${pick(PROFISSOES_ENGRACADAS)}`],
      [1, () => `sobreviver a ${pick(DESAFIOS)}`],
      [1, () => `ser ${pick(SUPERLATIVOS)}`],
    ])();
    if (!usados.has(q)) { usados.add(q); saida.push(q); }
  }
  return saida;
}

// ---------------------------------------------------------------- Melhor resposta
const PRODUTOS = ["perfume", "sabão em pó", "refrigerante", "sorvete", "aplicativo", "filme", "livro", "time de futebol", "banda de rock", "restaurante", "hotel", "remédio", "carro", "chiclete", "creme dental", "pizzaria", "academia", "curso online", "série", "videogame", "shampoo", "marca de tênis", "festival de música", "estacionamento"];
const ESTRANHOS = ["que ninguém pediu", "com gosto de chuva", "vindo do futuro", "que só funciona às terças", "para quem tem medo de gato", "para sogras", "com muito glitter", "caríssimo e inútil", "para quem acorda cedo", "inventado no fundo do mar", "feito só para você", "aprovado por pinguins"];
const COISAS_RUINS = ["conselho", "presente", "apelido", "nome para um cachorro", "desculpa", "jeito de acordar alguém", "música para tocar", "lugar para se esconder", "tema de festa", "resposta", "truque de mágica", "emprego", "hobby", "nome de bebê", "cheiro"];
const SITUACOES = ["um culto de domingo", "uma entrevista de emprego", "o dia do casamento", "uma viagem de avião", "um aniversário de criança", "uma reunião às 8 da manhã", "uma noite de insônia", "uma formatura", "um jantar com os avós", "um dia de chuva", "a segunda-feira", "uma mudança de casa", "uma festa surpresa", "o dia da prova"];
const PERSONAGENS = ["seu eu do futuro", "um pirata perdido", "seu chefe", "o síndico do prédio", "um alienígena", "o seu cachorro", "um astronauta confuso", "o entregador de pizza", "um mágico aposentado", "o seu ex-professor", "um vendedor de enciclopédias", "o dono do restaurante", "um dinossauro com dor nas costas", "o porteiro do prédio", "um palhaço que virou coach"];
const LUGARES = ["trânsito", "escola", "supermercado", "avião", "praia", "elevador", "academia", "condomínio", "cinema", "hospital", "ônibus", "banco", "biblioteca", "festa de casamento", "aula de ioga"];
const SUJEITOS = ["o gato", "o cachorro", "o porteiro", "o garçom", "o motorista do ônibus", "o professor", "a vovó", "o bebê", "o pombo da praça", "o papagaio", "o vizinho de cima", "o cobrador"];
const MOMENTOS = ["ao ver você dançando", "quando você chega atrasado", "olhando pela janela", "quando acaba o wifi", "na segunda-feira de manhã", "quando alguém canta no chuveiro", "ao ouvir seu nome na chamada", "quando você faz uma dancinha", "durante uma reunião chata"];
const OBRAS = ["livro", "filme", "documentário", "álbum", "podcast", "musical"];
const AUTORES = ["um padeiro desempregado", "uma vovó hacker", "um gato filósofo", "um marinheiro que enjoa no mar", "um urso vegetariano", "um robô apaixonado", "um dentista que odeia sorrisos", "um cantor que só sabe uma música", "um leão que tem medo de gente", "uma sereia que não sabe nadar"];

export function gerarFrases(n: number): string[] {
  const usados = new Set<string>(), saida: string[] = [];
  const fixas = embaralha(FRASES_FIXAS);
  let tent = 0;
  while (saida.length < n && tent++ < 200) {
    const q = peso<() => string>([
      [2, () => fixas.pop() ?? `Nome de ${pick(PRODUTOS)} ${pick(ESTRANHOS)}:`],
      [2, () => `Nome de ${pick(PRODUTOS)} ${pick(ESTRANHOS)}:`],
      [2, () => `O slogan de ${pick(PRODUTOS)} ${pick(ESTRANHOS)}:`],
      [3, () => `O pior ${pick(COISAS_RUINS)} para ${pick(SITUACOES)}:`],
      [2, () => `${cap(pick(PERSONAGENS))} liga para você às 3 da manhã. O que diz?`],
      [2, () => `A nova regra obrigatória em ${pick(LUGARES)}:`],
      [2, () => `O que ${pick(SUJEITOS)} pensa ${pick(MOMENTOS)}:`],
      [2, () => `Título do ${pick(OBRAS)} de ${pick(AUTORES)}:`],
    ])();
    if (!usados.has(q)) { usados.add(q); saida.push(q); }
  }
  return saida;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- Quiz
type Q = [string, string, string, string, string]; // pergunta, certa, erradas...
const numeros = (certa: number, n = 3): string[] => {
  const ruins = new Set<number>();
  const deltas = embaralha([1, -1, 2, -2, 10, -10, 5, -5, 11, -11, Math.max(2, Math.round(certa * 0.1)), -Math.max(2, Math.round(certa * 0.1)), 100, -100]);
  for (const d of deltas) { const v = certa + d; if (v > 0 && v !== certa) ruins.add(v); if (ruins.size >= n) break; }
  return [...ruins].slice(0, n).map(String);
};
function matematica(): Q {
  const t = int(0, 6);
  if (t === 0) { const a = int(12, 899), b = int(12, 899); return [`Quanto é ${a} + ${b}?`, String(a + b), ...numeros(a + b)] as Q; }
  if (t === 1) { const a = int(120, 999), b = int(12, a - 10); return [`Quanto é ${a} − ${b}?`, String(a - b), ...numeros(a - b)] as Q; }
  if (t === 2) { const a = int(3, 15), b = int(3, 15); return [`Quanto é ${a} × ${b}?`, String(a * b), ...numeros(a * b)] as Q; }
  if (t === 3) { const b = int(2, 12), c = int(3, 15); return [`Quanto é ${b * c} ÷ ${b}?`, String(c), ...numeros(c)] as Q; }
  if (t === 4) { const p = pick([10, 20, 25, 50, 75]), base = pick([40, 80, 120, 160, 200, 240, 320, 400]); const r = (base * p) / 100; return [`Quanto é ${p}% de ${base}?`, String(r), ...numeros(r)] as Q; }
  if (t === 5) { const n = int(6, 20); return [`Quanto é ${n}²?`, String(n * n), ...numeros(n * n)] as Q; }
  const a = int(2, 9), d = int(2, 9), seq = [0, 1, 2, 3].map((i) => a + d * i); const prox = a + d * 4;
  return [`Qual é o próximo número da sequência ${seq.join(", ")}?`, String(prox), ...numeros(prox)] as Q;
}
function capitais(): Q {
  const t = int(0, 2);
  const [pais, cap, cont] = pick(PAISES);
  if (t === 0) return [`Qual é a capital de ${pais}?`, cap, ...varios(PAISES.map((p) => p[1]), 3, cap)] as Q;
  if (t === 1) return [`${cap} é a capital de qual país?`, pais, ...varios(PAISES.map((p) => p[0]), 3, pais)] as Q;
  return [`Em qual continente fica ${pais}?`, cont, ...varios(["América do Sul", "América do Norte", "América Central", "Europa", "Ásia", "África", "Oceania"], 3, cont)] as Q;
}
function estados(): Q {
  const [uf, cap] = pick(ESTADOS);
  return int(0, 1) === 0
    ? ([`Qual é a capital do estado ${uf}?`, cap, ...varios(ESTADOS.map((e) => e[1]), 3, cap)] as Q)
    : ([`${cap} é capital de qual estado?`, uf, ...varios(ESTADOS.map((e) => e[0]), 3, uf)] as Q);
}
function quimica(): Q {
  const [simbolo, nome] = pick(ELEMENTOS);
  return int(0, 1) === 0
    ? ([`Qual é o símbolo químico de ${nome.toLowerCase()}?`, simbolo, ...varios(ELEMENTOS.map((e) => e[0]), 3, simbolo)] as Q)
    : ([`Qual elemento tem o símbolo ${simbolo}?`, nome, ...varios(ELEMENTOS.map((e) => e[1]), 3, nome)] as Q);
}
const romano = (n: number) => { const t: [number, string][] = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]; let s = ""; for (const [v, r] of t) while (n >= v) { s += r; n -= v; } return s; };
function romanos(): Q {
  const n = int(4, 399);
  return [`Que número é ${romano(n)}?`, String(n), ...numeros(n)] as Q;
}
function ortografia(): Q {
  const [certa, ...erradas] = pick(ORTOGRAFIA).split("|");
  return ["Qual palavra está escrita corretamente?", certa, ...erradas] as Q;
}

export function gerarQuiz(n: number): Q[] {
  const usados = new Set<string>(), contagem: Record<string, number> = {}, saida: Q[] = [];
  const fixas = embaralha(QUIZ_FIXAS);
  const fabricas: [number, string, () => Q][] = [
    [10, "fixas", () => fixas.pop() as Q], [18, "paises", capitais], [9, "estados", estados], [8, "quimica", quimica],
    [6, "romanos", romanos], [24, "mat", matematica], [25, "orto", ortografia],
  ];
  let tent = 0;
  while (saida.length < n && tent++ < 300) {
    const [, nome, f] = peso(fabricas.map((x) => [x[0], x] as [number, typeof x]));
    if ((contagem[nome] ?? 0) >= 3) continue; // no máximo 3 do mesmo tipo por partida
    const q = f();
    if (!q || usados.has(q[0])) continue;
    if (new Set(q.slice(1)).size < 4) continue; // alternativas repetidas
    usados.add(q[0]); contagem[nome] = (contagem[nome] ?? 0) + 1; saida.push(q);
  }
  return saida;
}

// ---------------------------------------------------------------- palavras (Impostor e Desenho)
export function sortearImpostor(n: number): { cat: string; palavra: string }[] {
  return embaralha(Object.keys(CAT_TODAS)).slice(0, n).map((cat) => ({ cat, palavra: pick(CAT_TODAS[cat]) }));
}
export function sortearDesenho(n: number): string[] {
  const cats = embaralha(Object.keys(CAT_DESENHAVEIS)), out: string[] = [];
  for (let i = 0; out.length < n && i < 200; i++) { const p = pick(CAT_DESENHAVEIS[cats[i % cats.length]]); if (!out.includes(p)) out.push(p); }
  return out;
}
