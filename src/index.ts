import { DurableObject } from "cloudflare:workers";
import { JOGOS } from "./jogos/registro";
import type { Ctx } from "./jogos/tipos";

interface Env {
  ROOM: DurableObjectNamespace<Room>;
  ASSETS: Fetcher;
  RAPIDO?: string; // "1" nos testes: encurta todos os tempos de jogo
}

const MAX_PLAYERS = 20;
const MIN_TO_START = 3;
const N_AVATARES = 20; // bonecos disponíveis (um por jogador)
const TEMPOS = [0.5, 0.75, 1, 1.5, 2]; // multiplicador do tempo das rodadas
const INTRO_MS = 6000; // tela de "como jogar"
const ROOM_TTL_MS = 3 * 60 * 60 * 1000; // sala parada some após 3h
const BOT_MS = 300; // de quanto em quanto tempo os bots "pensam"
const NOMES_BOT = ["Robô Rita", "Zé Bot", "Beto Byte", "Dona Bit", "Bot Bernardo", "Pixel", "Tia Tecla", "Chip", "Bolt", "Cabo Jorge", "Bia Bot", "Dudu 404", "Mega Mel", "Léo Laser", "Nina Nano", "Turbo", "Gigi Giga", "Fred Fusível", "Lulu Link", "Max Megabyte", "Zeca Zip", "Duda Data", "Rex", "Kiko Código", "Tina Tela", "Lia Lógica", "Binho", "Cris Circuito", "Wi-Fi Wilson", "Ana Android"];

type Phase = "lobby" | "jogo";
type Player = { id: string; token: string; name: string; color: number; bot?: boolean };
type Jogo = { id: string; st: any; intro?: number; introFeito?: boolean; pausa?: number; ajustes?: Record<string, number> };
type RoomState = { hostKey?: string; escolhido?: string; tempo?: number; ajustes?: Record<string, Record<string, number>>; players: Player[]; phase: Phase; game?: Jogo };
type Attachment = { role: "tela" } | { role: "controle"; id: string } | { role: "visitante" };

// ---------- Worker: roteamento ----------
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    const ws = url.pathname.match(/^\/ws\/([A-Za-z]{4})$/);
    if (ws) {
      if (req.headers.get("Upgrade") !== "websocket") {
        return new Response("Esperado WebSocket", { status: 426 });
      }
      const code = ws[1].toUpperCase();
      return env.ROOM.get(env.ROOM.idFromName(code)).fetch(req);
    }

    // /j  ou  /j/ABCD  -> página do controle (celular)
    if (/^\/j(\/[A-Za-z]{0,4})?\/?$/.test(url.pathname)) {
      return env.ASSETS.fetch(new Request(new URL("/controle", url), req));
    }

    return env.ASSETS.fetch(req);
  },
};

// ---------- Durable Object: uma sala = um objeto ----------
export class Room extends DurableObject<Env> {
  s: RoomState = { players: [], phase: "lobby" };
  timer?: ReturnType<typeof setInterval>;
  timerBots?: ReturnType<typeof setInterval>;
  nTick = 0;
  ultimaChave = "";

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Ping/pong sem acordar o objeto (não gasta cota).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.blockConcurrencyWhile(async () => {
      this.s = (await ctx.storage.get<RoomState>("s")) ?? this.s;
    });
  }

  async fetch(_req: Request): Promise<Response> {
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]); // API de hibernação
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== "string" || raw.length > 2000) return;
    let msg: any;
    try { msg = JSON.parse(raw); } catch { return; }

    switch (msg.t) {
      case "tela": return this.onTela(ws, msg);
      case "join": return this.onJoin(ws, msg);
      case "olhar": return this.onOlhar(ws);
    }

    const att = ws.deserializeAttachment() as Attachment | null;
    if (!att || att.role === "visitante") return;
    const me = att.role === "controle" ? this.s.players.find((p) => p.id === att.id) : undefined;
    if (att.role === "controle" && !me) return;
    // Líder = o anfitrião (computador/TV) ou o VIP (primeiro a entrar). Os dois podem escolher o jogo, começar, pausar, pular etc.
    const lider = att.role === "tela" || (!!me && this.vipId() === me.id);
    if (lider && (await this.comando(msg, me?.id))) return;
    if (!me) return;

    switch (msg.t) {
      case "acao": return this.onAcao(me.id, msg);
      case "sair": return this.remove(me.id, 4002);
    }
  }

  async webSocketClose(ws: WebSocket) {
    try { ws.close(1000, "tchau"); } catch {}
    this.broadcast(ws); // status "online" mudou
    const g = this.s.game;
    if (this.s.phase === "jogo" && !g?.pausa) await this.avancar(undefined, undefined, ws); // talvez todos os presentes já responderam
  }

  async alarm() {
    const g = this.s.game;
    if (this.s.phase === "jogo" && g && !g.pausa) {
      if (g.intro && !g.introFeito && Date.now() >= g.intro - 50) {
        g.introFeito = true;
        await this.save();
        this.broadcastJogo();
        await this.agendar();
        return;
      }
      const d = JOGOS[g.id].deadline(g.st);
      if (d !== null && d <= Date.now() + 50) { await this.avancar(); return; }
    }
    if (this.ctx.getWebSockets().length === 0) {
      this.s = { players: [], phase: "lobby" };
      await this.ctx.storage.deleteAll();
    } else {
      await this.agendar();
    }
  }

  // ---------- comandos do líder (anfitrião na tela ou VIP no celular) ----------
  async comando(msg: any, selfId?: string): Promise<boolean> {
    const lobby = this.s.phase === "lobby";
    switch (msg.t) {
      case "escolher":
        if (lobby && typeof msg.jogo === "string" && JOGOS[msg.jogo]) { this.s.escolhido = msg.jogo; await this.commit(); }
        return true;
      case "iniciar":
      case "start":
        await this.iniciarJogo(msg.jogo ?? this.s.escolhido);
        return true;
      case "config":
        if (lobby && TEMPOS.includes(msg.tempo)) { this.s.tempo = msg.tempo; await this.commit(); }
        if (lobby && this.ajustar(msg.jogo, msg.chave, msg.valor)) await this.commit();
        return true;
      case "bot":
        if (lobby) {
          if (msg.limpar) this.s.players = this.s.players.filter((p) => !p.bot);
          else if (msg.d > 0) this.adicionarBots(1);
          else if (msg.d < 0) { const i = this.s.players.map((p) => !!p.bot).lastIndexOf(true); if (i >= 0) this.s.players.splice(i, 1); }
          await this.commit();
        }
        return true;
      case "ctl":
        await this.controleJogo(msg.a);
        return true;
      case "voltar":
        if (this.s.phase === "jogo") {
          this.s.phase = "lobby";
          this.s.game = undefined;
          await this.commit();
          await this.agendar();
        }
        return true;
      case "kick":
        if (typeof msg.id === "string" && msg.id !== selfId) await this.remove(msg.id, 4001);
        return true;
      case "encerrar-sala": // o anfitrião vai gerar outro código: avisa os celulares e apaga a sala
        if (!selfId) await this.encerrarSala();
        return true;
    }
    return false;
  }

  async onAcao(pid: string, msg: any) {
    const g = this.s.game;
    if (this.s.phase !== "jogo" || !g || g.pausa || Date.now() < (g.intro ?? 0)) return;
    const G = JOGOS[g.id];
    if (G.relay) {
      const p = G.relay(g.st, this.gctx(), pid, msg);
      if (p) { this.paraTela({ t: "fx", id: g.id, p }); return; }
    }
    if (G.tickMs) { G.act(g.st, this.gctx(), pid, msg); this.armar(); return; } // tempo real: sem gravar nem avisar por ação
    await this.avancar(pid, msg);
  }

  // Pausar, retomar, pular a etapa atual ou dar mais tempo.
  async controleJogo(a: unknown) {
    const g = this.s.game;
    if (!g || this.s.phase !== "jogo") return;
    const G = JOGOS[g.id];
    const real = Date.now(), k = this.env.RAPIDO ? 0.1 : 1;
    if (a === "pausar" && !g.pausa) {
      g.pausa = real;
      await this.save();
      this.broadcastJogo();
      this.armar();
    } else if (a === "retomar" && g.pausa) {
      const d = real - g.pausa;
      g.pausa = undefined;
      this.deslocar(g, G, d);
      await this.save();
      this.broadcastJogo();
      await this.agendar();
    } else if (a === "pular") {
      const agora = g.pausa ?? real;
      if (g.intro && !g.introFeito && agora < g.intro) { // pula a tela de regras
        this.deslocar(g, G, -(g.intro - agora));
        g.introFeito = true;
        await this.save();
        this.broadcastJogo();
        await this.agendar();
      } else if (typeof g.st.fim === "number") { // termina a etapa agora
        g.st.fim = this.gctx().now;
        await this.avancar();
      }
    } else if (a === "mais" && typeof g.st.fim === "number") {
      const add = Math.round(15000 * k);
      g.st.fim += add;
      if (typeof g.st.dur === "number") g.st.dur += add;
      await this.save();
      this.broadcastJogo();
      await this.agendar();
    }
  }

  deslocar(g: Jogo, G: (typeof JOGOS)[string], d: number) {
    if (g.intro && !g.introFeito) g.intro += d;
    for (const k of ["fim", "ult"]) if (typeof g.st[k] === "number") g.st[k] += d;
    G.deslocar?.(g.st, d);
  }

  // ---------- ajustes e troca de sala ----------
  ajustar(jogo: unknown, chave: unknown, valor: unknown): boolean {
    const G = typeof jogo === "string" ? JOGOS[jogo] : undefined;
    const a = G?.ajustes?.find((x) => x.chave === chave);
    if (!G || !a || !a.opcoes.includes(valor as number)) return false;
    this.s.ajustes = { ...this.s.ajustes, [G.id]: { ...this.s.ajustes?.[G.id], [a.chave]: valor as number } };
    return true;
  }

  ajustesDe(id: string): Record<string, number> {
    return Object.fromEntries((JOGOS[id].ajustes ?? []).map((a) => [a.chave, this.s.ajustes?.[id]?.[a.chave] ?? a.padrao]));
  }

  async encerrarSala() {
    for (const sock of this.ctx.getWebSockets()) {
      const a = sock.deserializeAttachment() as Attachment | null;
      if (a?.role === "controle") { this.send(sock, { t: "out", motivo: "sala-nova" }); sock.close(4004, "sala nova"); }
    }
    this.s = { players: [], phase: "lobby" };
    this.armar();
    await this.ctx.storage.deleteAll();
  }

  // ---------- jogo ----------
  async iniciarJogo(id: unknown) {
    const G = typeof id === "string" ? JOGOS[id] : undefined;
    if (!G || this.s.phase !== "lobby") return;
    const faltam = Math.max(MIN_TO_START, G.min) - this.s.players.length;
    if (faltam > 0) this.adicionarBots(faltam); // poucos jogadores: completa a sala com bots
    this.s.escolhido = G.id;
    this.s.phase = "jogo";
    const ajustes = this.ajustesDe(G.id);
    this.s.game = undefined;
    const c = this.gctx();
    c.ajustes = ajustes;
    const intro = Math.round(INTRO_MS * (this.env.RAPIDO ? 0.1 : 1)); // a tela de regras não muda com o ajuste de tempo
    c.now += intro; // os prazos do jogo só começam a contar depois dela
    this.s.game = { id: G.id, st: G.start(c), intro: Date.now() + intro, ajustes };
    await this.commit();
    this.broadcastJogo();
    await this.agendar();
  }

  gctx(exclude?: WebSocket): Ctx {
    return {
      players: this.s.players.map((p) => ({ id: p.id, name: p.name, color: p.color, bot: p.bot })),
      online: this.connectedIds(exclude),
      now: this.s.game?.pausa ?? Date.now(),
      k: (this.env.RAPIDO ? 0.1 : 1) * (this.s.tempo ?? 1),
      ajustes: this.s.game?.ajustes,
    };
  }

  // Aplica uma ação (se houver) e avança o relógio do jogo; avisa só quem precisa saber.
  async avancar(pid?: string, msg?: any, exclude?: WebSocket) {
    const g = this.s.game;
    if (!g) return;
    const G = JOGOS[g.id];
    const c = this.gctx(exclude);
    const antes = G.chave(g.st);
    const foto = pid && msg ? JSON.stringify(g.st) : null;
    if (pid && msg) G.act(g.st, c, pid, msg);
    G.tick(g.st, c);
    const mudou = G.chave(g.st) !== antes;
    if (foto !== null && !mudou && JSON.stringify(g.st) === foto) return; // ação sem efeito (fora de hora, repetida, inválida): não grava nem avisa
    await this.save();
    if (mudou || !pid) this.broadcastJogo(undefined, exclude);
    else this.broadcastJogo(pid, exclude);
    await this.agendar();
  }

  broadcastJogo(soPid?: string, exclude?: WebSocket, soTela = false) {
    const g = this.s.game;
    if (!g) return;
    const c = this.gctx(exclude);
    for (const sock of this.ctx.getWebSockets()) {
      if (sock === exclude) continue;
      const a = sock.deserializeAttachment() as Attachment | null;
      if (!a || a.role === "visitante") continue;
      if (a.role === "controle" && (soTela || (soPid && a.id !== soPid))) continue;
      this.send(sock, { t: "jogo", id: g.id, v: this.visao(c, a.role === "tela" ? null : a.id) });
    }
  }

  visao(c: Ctx, pid: string | null) {
    const g = this.s.game!;
    const G = JOGOS[g.id];
    let v: any;
    if (g.intro && !g.introFeito && c.now < g.intro) v = { fase: "intro", nome: G.nome, regras: G.regras, ms: g.intro - c.now, dur: Math.round(INTRO_MS * (this.env.RAPIDO ? 0.1 : 1)) };
    else v = G.view(g.st, c, pid);
    return g.pausa ? { ...v, pausado: true } : v;
  }

  paraTela(m: unknown) {
    const j = JSON.stringify(m);
    for (const sock of this.ctx.getWebSockets()) {
      if ((sock.deserializeAttachment() as Attachment | null)?.role === "tela") sock.send(j);
    }
  }

  // Jogos em tempo real (tickMs) e bots: intervalos que simulam e avisam; o resto só é avisado quando a fase muda.
  armar() {
    const g = this.s.game;
    const G = g ? JOGOS[g.id] : undefined;
    const ativo = this.s.phase === "jogo" && !!G && !g?.pausa && this.ctx.getWebSockets().length > 0;
    if (ativo && G?.tickMs) {
      if (!this.timer) this.timer = setInterval(() => void this.rodar().catch(() => {}), G.tickMs);
    } else if (this.timer) { clearInterval(this.timer); this.timer = undefined; }
    const temBots = this.s.players.some((p) => p.bot);
    if (ativo && temBots && G?.bot) {
      if (!this.timerBots) this.timerBots = setInterval(() => void this.rodarBots().catch(() => {}), BOT_MS);
    } else if (this.timerBots) { clearInterval(this.timerBots); this.timerBots = undefined; }
  }

  async rodar() {
    const g = this.s.game;
    if (!g || this.s.phase !== "jogo" || g.pausa || this.ctx.getWebSockets().length === 0) return this.armar();
    const c = this.gctx();
    if (c.now < (g.intro ?? 0)) return;
    const G = JOGOS[g.id];
    G.tick(g.st, c);
    const chave = G.chave(g.st); // compara com o último aviso: assim mudanças feitas por uma ação também chegam aos celulares
    const mudou = chave !== this.ultimaChave;
    this.ultimaChave = chave;
    if (mudou || ++this.nTick % 25 === 0) await this.save();
    if (mudou || !G.quieto?.(g.st) || this.nTick % 8 === 0) this.broadcastJogo(undefined, undefined, !mudou);
    if (G.celMs && !mudou && this.nTick % Math.max(1, Math.round(G.celMs / (G.tickMs ?? 100))) === 0) this.broadcastJogo(); // celulares também recebem de tempos em tempos
    if (mudou) await this.agendar();
  }

  // Cada bot decide o que fazer; as ações passam pelas mesmas regras das pessoas.
  async rodarBots() {
    const g = this.s.game;
    if (!g || this.s.phase !== "jogo" || g.pausa) return;
    const G = JOGOS[g.id];
    const c = this.gctx();
    if (!G.bot || c.now < (g.intro ?? 0)) return;
    const antes = G.chave(g.st), foto = JSON.stringify(g.st);
    for (const b of this.s.players.filter((p) => p.bot)) {
      const r = G.bot(g.st, c, b.id);
      if (!r) continue;
      for (const m of Array.isArray(r) ? r : [r]) {
        const p = G.relay?.(g.st, c, b.id, m);
        if (p) this.paraTela({ t: "fx", id: g.id, p });
        else G.act(g.st, c, b.id, m);
      }
    }
    if (G.tickMs) return; // tempo real: o intervalo do jogo avisa a tela
    G.tick(g.st, c);
    const mudou = G.chave(g.st) !== antes;
    if (!mudou && JSON.stringify(g.st) === foto) return;
    await this.save();
    this.broadcastJogo(undefined, undefined, !mudou);
    if (mudou) await this.agendar();
  }

  sendJogo(ws: WebSocket, pid: string | null) {
    const g = this.s.game;
    if (this.s.phase === "jogo" && g) this.send(ws, { t: "jogo", id: g.id, v: this.visao(this.gctx(), pid) });
  }

  // Um único alarme: o prazo do jogo (se houver) ou a limpeza da sala.
  async agendar() {
    const g = this.s.game;
    let d = this.s.phase === "jogo" && g && !g.pausa ? JOGOS[g.id].deadline(g.st) : null;
    if (g && this.s.phase === "jogo" && !g.pausa && g.intro && !g.introFeito) d = d === null ? g.intro : Math.min(d, g.intro);
    await this.ctx.storage.setAlarm(d !== null ? Math.max(d, Date.now() + 20) : Date.now() + ROOM_TTL_MS);
    this.armar();
  }

  // ---------- entrada na sala ----------
  async onTela(ws: WebSocket, msg: any) {
    const key = typeof msg.hostKey === "string" ? msg.hostKey.slice(0, 64) : "";
    if (!key) return;
    if (this.s.hostKey && this.s.hostKey !== key) {
      this.err(ws, "sala-ocupada", "Esse código já está em uso.");
      return ws.close(4003, "sala-ocupada");
    }
    if (!this.s.hostKey) {
      this.s.hostKey = key;
      if (typeof msg.jogo === "string" && JOGOS[msg.jogo]) this.s.escolhido = msg.jogo;
      if (TEMPOS.includes(msg.cfg?.tempo)) this.s.tempo = msg.cfg.tempo;
      for (const [jogo, v] of Object.entries(msg.cfg?.ajustes ?? {})) for (const [ch, val] of Object.entries(v as object)) this.ajustar(jogo, ch, val);
      if (Number.isInteger(msg.cfg?.bots) && msg.cfg.bots > 0) this.adicionarBots(Math.min(msg.cfg.bots, MAX_PLAYERS));
      await this.save();
    }
    ws.serializeAttachment({ role: "tela" } satisfies Attachment);
    await this.agendar();
    this.send(ws, this.lobbyMsg());
    this.sendJogo(ws, null);
  }

  // Quem ainda está digitando o apelido só "olha" a sala para saber quais bonecos já foram escolhidos.
  async onOlhar(ws: WebSocket) {
    if (!this.s.hostKey) return this.err(ws, "sala-inexistente", "Não achei essa sala. Confira o código na tela.");
    ws.serializeAttachment({ role: "visitante" } satisfies Attachment);
    this.send(ws, this.ocupadosMsg());
  }

  async onJoin(ws: WebSocket, msg: any) {
    if (!this.s.hostKey) {
      return this.err(ws, "sala-inexistente", "Não achei essa sala. Confira o código na tela.");
    }
    const token = typeof msg.token === "string" ? msg.token.slice(0, 64) : "";
    if (!token) return;

    let p = this.s.players.find((x) => x.token === token);
    if (!p) {
      if (this.s.phase !== "lobby") return this.err(ws, "em-andamento", "A partida já começou. Espere a próxima.");
      if (this.s.players.length >= MAX_PLAYERS) return this.err(ws, "sala-cheia", "A sala está cheia.");
      const name = this.cleanName(msg.name);
      if (!name) return this.err(ws, "nome", "Digite um apelido.");
      p = { id: crypto.randomUUID().slice(0, 8), token, name: this.uniqueName(name), color: this.avatarLivre(msg.avatar) };
      this.s.players.push(p);
      await this.save();
    }

    ws.serializeAttachment({ role: "controle", id: p.id } satisfies Attachment);
    await this.agendar();
    this.send(ws, { t: "you", id: p.id, avatar: p.color });
    this.broadcast();
    this.sendJogo(ws, p.id);
  }

  // ---------- jogadores e bots ----------
  async remove(id: string, closeCode: number) {
    this.s.players = this.s.players.filter((p) => p.id !== id);
    await this.save();
    for (const sock of this.ctx.getWebSockets()) {
      const a = sock.deserializeAttachment() as Attachment | null;
      if (a?.role === "controle" && a.id === id) {
        this.send(sock, { t: "out", motivo: closeCode === 4001 ? "removido" : "saiu" });
        sock.close(closeCode, "fora");
      }
    }
    this.broadcast();
    if (this.s.phase === "jogo") await this.avancar();
  }

  avatarLivre(pedido?: unknown): number {
    const usados = new Set(this.s.players.map((p) => p.color));
    if (Number.isInteger(pedido) && (pedido as number) >= 0 && (pedido as number) < N_AVATARES && !usados.has(pedido as number)) return pedido as number;
    const livres = Array.from({ length: N_AVATARES }, (_, i) => i).filter((i) => !usados.has(i));
    const lista = livres.length ? livres : Array.from({ length: N_AVATARES }, (_, i) => i);
    return lista[Math.floor(Math.random() * lista.length)];
  }

  adicionarBots(n: number) {
    for (let i = 0; i < n && this.s.players.length < MAX_PLAYERS; i++) {
      const usados = new Set(this.s.players.map((p) => p.name.toLowerCase()));
      const nomes = NOMES_BOT.filter((x) => !usados.has(x.toLowerCase()));
      const nome = nomes.length ? nomes[Math.floor(Math.random() * nomes.length)] : this.uniqueName("Bot");
      const id = "b" + crypto.randomUUID().slice(0, 7);
      this.s.players.push({ id, token: "bot:" + id, name: nome, color: this.avatarLivre(), bot: true });
    }
  }

  connectedIds(exclude?: WebSocket): Set<string> {
    const ids = new Set<string>(this.s.players.filter((p) => p.bot).map((p) => p.id)); // bots estão sempre "online"
    for (const sock of this.ctx.getWebSockets()) {
      if (sock === exclude) continue;
      const a = sock.deserializeAttachment() as Attachment | null;
      if (a?.role === "controle") ids.add(a.id);
    }
    return ids;
  }

  // O VIP é sempre uma pessoa (nunca um bot): a primeira que entrou e continua conectada.
  vipId(exclude?: WebSocket): string | undefined {
    const on = this.connectedIds(exclude);
    const humanos = this.s.players.filter((p) => !p.bot);
    return (humanos.find((p) => on.has(p.id)) ?? humanos[0])?.id;
  }

  lobbyMsg(exclude?: WebSocket) {
    const on = this.connectedIds(exclude);
    return {
      t: "lobby",
      phase: this.s.phase,
      max: MAX_PLAYERS,
      min: MIN_TO_START,
      vip: this.vipId(exclude),
      escolhido: this.s.escolhido,
      config: { tempo: this.s.tempo ?? 1 },
      tempos: TEMPOS,
      jogos: Object.values(JOGOS).map(({ id, nome, desc, min, ajustes }) => ({ id, nome, desc, min, ajustes: ajustes ?? [] })),
      ajustes: Object.fromEntries(Object.keys(JOGOS).map((id) => [id, this.ajustesDe(id)])),
      players: this.s.players.map((p) => ({ id: p.id, name: p.name, color: p.color, on: on.has(p.id), bot: !!p.bot })),
    };
  }

  ocupadosMsg() { return { t: "ocupados", avatares: this.s.players.map((p) => p.color) }; }

  broadcast(exclude?: WebSocket) {
    const m = JSON.stringify(this.lobbyMsg(exclude)), o = JSON.stringify(this.ocupadosMsg());
    for (const sock of this.ctx.getWebSockets()) {
      if (sock === exclude) continue;
      const a = sock.deserializeAttachment() as Attachment | null;
      if (!a) continue;
      sock.send(a.role === "visitante" ? o : m);
    }
  }

  async commit() { await this.save(); this.broadcast(); }
  async save() { await this.ctx.storage.put("s", this.s); }
  send(ws: WebSocket, m: unknown) { ws.send(JSON.stringify(m)); }
  err(ws: WebSocket, code: string, msg: string) { this.send(ws, { t: "err", code, msg }); }

  cleanName(v: unknown): string {
    if (typeof v !== "string") return "";
    return v.replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 14);
  }

  uniqueName(name: string): string {
    const taken = new Set(this.s.players.map((p) => p.name.toLowerCase()));
    let n = name, i = 2;
    while (taken.has(n.toLowerCase())) n = `${name.slice(0, 12)} ${i++}`;
    return n;
  }
}
