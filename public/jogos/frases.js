import { esc, cor, barra, fimTela, fimCel, placarHTML } from "./util.js";

export function tela(root, v) {
  if (v.fase === "fim") { root.innerHTML = fimTela(v); return; }
  const topo = `<div class="jg-topo"><span>Rodada ${v.i} de ${v.total}</span><span>${v.fase === "escrever" ? `${v.enviaram} de ${v.de} escreveram` : v.fase === "votar" ? `${v.votaram} de ${v.de} votaram` : "Resultado"}</span></div>${barra(v)}`;
  const prompt = `<h2 class="frase pergunta">${esc(v.prompt)}</h2>`;
  let corpo = "";
  if (v.fase === "escrever") corpo = `<p class="regras-tela">Escrevam a resposta no celular.</p>`;
  else if (v.fase === "votar") corpo = `<div class="cartas">${v.respostas.map((r) => `<div class="carta"><small>${r.k + 1}</small>${esc(r.texto)}</div>`).join("")}</div>`;
  else {
    corpo = v.ranking.length
      ? `<div class="quiz-corpo"><ul class="ranking">${v.ranking.map((r) => `<li class="barrinha" style="--c:${cor(r.color)};--w:100%"><span>${esc(r.texto)} <small>por ${esc(r.name)}</small></span><b>${r.votos}</b></li>`).join("")}</ul><div class="lado"><h3>Placar</h3>${placarHTML(v.placar)}</div></div>`
      : `<p class="regras-tela">Poucas respostas dessa vez.</p>`;
  }
  root.innerHTML = `<div class="jg">${topo}${prompt}${corpo}</div>`;
}

export function controle(root, v, api) {
  if (v.fase === "fim") { root.innerHTML = fimCel(v); return; }
  const topo = `${barra(v)}<p class="dica">Rodada ${v.i} de ${v.total}</p><h2>${esc(v.prompt)}</h2>`;
  if (v.fase === "escrever") {
    if (v.enviou) { root.innerHTML = `${topo}<p class="grande">${esc(v.enviou)}</p><p class="dica">Resposta enviada. Espere o resto da sala.</p>`; return; }
    root.innerHTML = `${topo}<form id="f" class="campo"><textarea id="txt" maxlength="60" rows="3" required class="area" placeholder="Escreva sua resposta (até 60 letras)" enterkeyhint="send"></textarea><button class="btn" type="submit">Enviar</button></form>`;
    root.querySelector("#f").onsubmit = (e) => { e.preventDefault(); api.enviar({ t: "acao", a: "escrever", txt: root.querySelector("#txt").value }); };
    return;
  }
  if (v.fase === "votar") {
    root.innerHTML = `${topo}<p class="dica">Vote na melhor (não vale a sua).</p><div class="opcoes">${v.opcoes.map((o) => `<button class="voto" style="--c:var(--manteiga)" aria-pressed="${v.voto === o.k}" data-k="${o.k}">${esc(o.texto)}</button>`).join("")}</div>`;
    root.querySelectorAll(".voto").forEach((b) => (b.onclick = () => api.enviar({ t: "acao", a: "votar", k: Number(b.dataset.k) })));
    return;
  }
  root.innerHTML = `${topo}${v.meu ? `<p>Sua resposta: <b>${esc(v.meu.texto)}</b></p><p class="grande">${v.meu.votos} voto${v.meu.votos === 1 ? "" : "s"}${v.ganho ? ` (+${v.ganho})` : ""}</p>` : `<p class="grande">Você não respondeu.</p>`}<p>Você tem ${v.pontos} pontos e está em ${v.pos}º.</p>`;
}
