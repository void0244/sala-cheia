import { esc, cor, barra, placarHTML } from "./util.js";

export function tela(root, v) {
  if (v.fase === "fim") {
    root.innerHTML = `<div class="jg"><h2 class="frase">Fim de jogo</h2>${placarHTML(v.placar)}<p class="dica-tela">O VIP escolhe o próximo jogo no celular.</p></div>`;
    return;
  }
  const topo = `<div class="jg-topo"><span>Rodada ${v.i} de ${v.total}</span><span>${v.fase === "votando" ? `${v.votaram} de ${v.de} votaram` : "Resultado"}</span></div>${barra(v)}`;
  const frase = `<h2 class="frase">Quem é mais provável de ${esc(v.pergunta)}?</h2>`;
  if (v.fase === "votando") { root.innerHTML = `<div class="jg">${topo}${frase}</div>`; return; }
  const linhas = v.ranking.length
    ? v.ranking.map((r) => `<li class="barrinha" style="--c:${cor(r.color)};--w:${(r.votos / v.max) * 100}%"><span>${esc(r.name)}</span><b>${r.votos}</b></li>`).join("")
    : `<li class="barrinha" style="--w:0%"><span>Ninguém votou</span></li>`;
  root.innerHTML = `<div class="jg">${topo}${frase}<div class="quiz-corpo"><ul class="ranking">${linhas}</ul><div class="lado"><h3>Placar</h3>${placarHTML(v.placar)}</div></div></div>`;
}

export function controle(root, v, api) {
  if (v.fase === "fim") {
    root.innerHTML = `<h2>Fim de jogo</h2><p class="grande">Você ficou em ${v.pos}º de ${v.n}</p><p>${v.pontos} pontos</p>`;
    return;
  }
  const topo = `${barra(v)}<p class="dica">Rodada ${v.i} de ${v.total}</p><h2>Quem é mais provável de ${esc(v.pergunta)}?</h2>`;
  if (v.fase === "votando") {
    root.innerHTML = `${topo}<div class="opcoes">${v.opcoes.map((o) => `<button class="voto" style="--c:${cor(o.color)}" aria-pressed="${v.voto === o.id}" data-id="${o.id}">${esc(o.name)}</button>`).join("")}</div>`;
    root.querySelectorAll(".voto").forEach((b) => (b.onclick = () => api.enviar({ t: "acao", a: "votar", alvo: b.dataset.id })));
    return;
  }
  const quem = v.souLider ? "Você foi o mais votado!" : v.lideres.length ? `Mais votado: ${esc(v.lideres.join(", "))}` : "Ninguém votou.";
  root.innerHTML = `${topo}<p class="grande">${quem}</p><p>Você recebeu ${v.meus} voto${v.meus === 1 ? "" : "s"}.</p>`;
}
