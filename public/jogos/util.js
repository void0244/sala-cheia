import { CORES } from "../net.js";

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const cor = (i) => CORES[i % CORES.length];

// Barra de tempo: o servidor manda o que falta (ms) e o total (dur); o relógio roda no navegador.
export const barra = (v) =>
  v.ms > 0 && v.dur > 0
    ? `<div class="barra" aria-hidden="true"><i style="--d:${v.ms}ms;--r:${Math.min(1, v.ms / v.dur).toFixed(3)}"></i></div>`
    : `<div class="barra" aria-hidden="true"></div>`;

export const placarHTML = (lista) =>
  `<ol class="placar">${lista.map((p, i) => `<li style="--c:${cor(p.color)}"><span class="pos">${i + 1}</span>${avatar(p.name, p.color)}<span class="nm">${esc(p.name)}</span><b>${p.pontos}</b></li>`).join("")}</ol>`;

export const intro = (v, grande) =>
  `<div class="intro"><p class="dica">Como jogar</p><h2 class="${grande ? "frase" : ""}">${esc(v.nome)}</h2><p class="${grande ? "regras-tela" : "regras"}">${esc(v.regras)}</p>${barra(v)}</div>`;

export const fimTela = (v) =>
  `<div class="jg"><h2 class="frase">Fim de jogo</h2>${placarHTML(v.placar)}<p class="dica-tela">O VIP escolhe o próximo jogo no celular.</p></div>`;
export const fimCel = (v) =>
  `<h2>Fim de jogo</h2><p class="grande">Você ficou em ${v.pos}º de ${v.n}</p><p>${v.pontos} pontos</p>`;
export const cartas = (lista) =>
  `<div class="cartas">${lista.map((d) => `<div class="carta" style="--c:${cor(d.color)}"><small>${esc(d.name)}</small>${esc(d.dica)}</div>`).join("")}</div>`;

export const ico = (id, cls = "") => `<svg class="ico ${cls}" aria-hidden="true"><use href="/icons.svg#${id}"></use></svg>`;
export const NOMES_AVATAR = ["Gato", "Cachorro", "Urso", "Coelho", "Raposa", "Panda", "Sapo", "Coruja", "Porco", "Macaco", "Tigre", "Leão", "Coala", "Pinguim", "Pintinho", "Unicórnio", "Polvo", "Robô", "Alienígena", "Fantasma"];
// O "color" que o servidor manda é o número do boneco (0 a 19).
export const avatar = (_nome, idx = 0) => `<span class="avatar" aria-hidden="true"><svg viewBox="0 0 64 64"><use href="/avatares.svg#a${Math.abs(idx) % 20}"></use></svg></span>`;
export const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// "_ _ _" vira casinhas separadas; hífen e espaço viram intervalos
export const letrasDica = (dica) =>
  `<span class="dica-letras" role="img" aria-label="Palavra com ${[...dica].filter((c) => c === "_").length} letras">${[...dica].map((c) => (c === "_" ? "<i></i>" : c === " " ? '<b class="esp"></b>' : `<span>${esc(c)}</span>`)).join("")}</span>`;

// Os bonecos como imagens, para desenhar dentro do canvas dos jogos.
let imagens = null;
export function bonecos() {
  if (imagens) return imagens;
  imagens = [];
  fetch("/avatares.svg").then((r) => r.text()).then((t) => {
    const doc = new DOMParser().parseFromString(t, "image/svg+xml"), ser = new XMLSerializer();
    doc.querySelectorAll("symbol").forEach((s, i) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">${[...s.childNodes].map((n) => ser.serializeToString(n)).join("")}</svg>`;
      const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); imagens[i] = img;
    });
  }).catch(() => {});
  return imagens;
}
export function desenharBoneco(g, i, x, y, r) {
  const img = bonecos()[i % 20];
  if (img?.complete && img.naturalWidth) g.drawImage(img, x - r, y - r, 2 * r, 2 * r);
  else { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = cor(i); g.fill(); }
}
// Guarda os últimos retratos do servidor e devolve os dois em volta do "agora" (movimento suave).
export function retratos() {
  const s = [];
  return {
    por(dado) { s.push({ t: performance.now(), d: dado }); if (s.length > 6) s.shift(); },
    entre(atraso = 100) {
      if (!s.length) return null;
      const alvo = performance.now() - atraso;
      let a = s[0], b = s[s.length - 1];
      for (let i = s.length - 1; i > 0; i--) if (s[i - 1].t <= alvo) { a = s[i - 1]; b = s[i]; break; }
      return { a: a.d, b: b.d, f: b.t === a.t ? 1 : Math.max(0, Math.min(1, (alvo - a.t) / (b.t - a.t))), novo: s[s.length - 1] };
    },
  };
}
export const relogio = (ms) => `${Math.floor(Math.ceil(ms / 1000) / 60)}:${String(Math.ceil(ms / 1000) % 60).padStart(2, "0")}`;
