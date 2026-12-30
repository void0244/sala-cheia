import { esc, barra, placarHTML } from "./util.js";

const LETRAS = "ABCD";

export function tela(root, v) {
  if (v.fase === "fim") {
    root.innerHTML = `<div class="jg"><h2 class="frase">Fim de jogo</h2>${placarHTML(v.placar)}<p class="dica-tela">O VIP escolhe o próximo jogo no celular.</p></div>`;
    return;
  }
  const topo = `<div class="jg-topo"><span>Pergunta ${v.i} de ${v.total}</span><span>${v.fase === "pergunta" ? `${v.resp} de ${v.de} responderam` : "Resposta"}</span></div>${barra(v)}`;
  const alts = v.alts.map((a, k) => {
    const estado = v.fase === "resultado" ? (k === v.certa ? " certa" : " errada") : "";
    const n = v.fase === "resultado" ? `<b class="n">${v.dist[k]}</b>` : "";
    return `<div class="alt alt-${k}${estado}"><span class="letra-alt">${LETRAS[k]}</span><span class="txt">${esc(a)}</span>${n}</div>`;
  }).join("");
  const lado = v.fase === "resultado" ? `<div class="lado"><h3>Placar</h3>${placarHTML(v.placar)}</div>` : "";
  root.innerHTML = `<div class="jg">${topo}<h2 class="frase pergunta">${esc(v.q)}</h2><div class="quiz-corpo"><div class="alts">${alts}</div>${lado}</div></div>`;
}

export function controle(root, v, api) {
  if (v.fase === "fim") {
    root.innerHTML = `<h2>Fim de jogo</h2><p class="grande">Você ficou em ${v.pos}º de ${v.n}</p><p>${v.pontos} pontos</p>`;
    return;
  }
  const topo = `${barra(v)}<p class="dica">Pergunta ${v.i} de ${v.total}</p><h2>${esc(v.q)}</h2>`;
  if (v.fase === "pergunta") {
    const travado = v.escolha !== null;
    root.innerHTML = `${topo}<div class="opcoes">${v.alts.map((a, k) => `<button class="altb alt-${k}" aria-pressed="${v.escolha === k}" data-k="${k}" ${travado ? "disabled" : ""}><span class="letra-alt">${LETRAS[k]}</span>${esc(a)}</button>`).join("")}</div>${travado ? `<p class="dica">Resposta enviada. Espere o resto da sala.</p>` : ""}`;
    root.querySelectorAll(".altb").forEach((b) => (b.onclick = () => api.enviar({ t: "acao", a: "responder", alt: Number(b.dataset.k) })));
    return;
  }
  const msg = v.acertou === null ? "Sem resposta dessa vez." : v.acertou ? `Acertou! +${v.ganho} pontos` : "Errou.";
  root.innerHTML = `${topo}<p class="grande">${msg}</p><p>A certa era: <b>${esc(v.alts[v.certa])}</b></p><p>Você tem ${v.pontos} pontos e está em ${v.pos}º lugar.</p>`;
}
