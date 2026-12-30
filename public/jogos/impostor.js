import { esc, cor, barra, fimTela, fimCel, cartas, cap } from "./util.js";

export function tela(root, v) {
  if (v.fase === "fim") { root.innerHTML = fimTela(v); return; }
  const topo = `<div class="jg-topo"><span>Rodada ${v.r} de ${v.total}</span><span>Categoria: ${esc(cap(v.cat))}</span></div>${barra(v)}`;
  let corpo = "";
  if (v.fase === "revelar") corpo = `<h2 class="frase">Olhem o celular</h2><p class="regras-tela">Cada um recebeu seu papel. A categoria é ${esc(cap(v.cat))}.</p>`;
  else if (v.fase === "dicas") corpo = `<h2 class="frase">Escrevam uma dica de uma palavra</h2><p class="regras-tela">${v.enviaram} de ${v.de} enviaram.</p>`;
  else if (v.fase === "debate") corpo = `<h2 class="frase">Conversem! Quem está fingindo?</h2>${cartas(v.dicas)}`;
  else if (v.fase === "votacao") corpo = `<h2 class="frase">Votem no celular</h2><p class="regras-tela">${v.votaram} de ${v.de} votaram.</p>${cartas(v.dicas)}`;
  else {
    const votos = v.votos.map((x) => `<li class="barrinha" style="--c:${cor(x.color)};--w:100%"><span>${esc(x.name)}</span><b>${x.n}</b></li>`).join("");
    corpo = `<h2 class="frase">${v.pegou ? "Pegaram o impostor!" : "O impostor escapou!"}</h2><p class="regras-tela">O impostor era <b>${esc(v.impostor.name)}</b>. A palavra era <b>${esc(cap(v.palavra))}</b>.</p><ul class="ranking">${votos}</ul>`;
  }
  root.innerHTML = `<div class="jg">${topo}${corpo}</div>`;
}

export function controle(root, v, api) {
  if (v.fase === "fim") { root.innerHTML = fimCel(v); return; }
  const papel = v.souImpostor
    ? `<div class="papel-box imp">Você é o impostor<span class="dica">Descubra a palavra sem se entregar.</span></div>`
    : `<div class="papel-box">A palavra é<b>${esc(cap(v.palavra ?? ""))}</b></div>`;
  const topo = `${barra(v)}<p class="dica">Rodada ${v.r} de ${v.total}. Categoria: ${esc(cap(v.cat))}</p>`;
  if (v.fase === "revelar") { root.innerHTML = `${topo}${papel}<p>Não mostre sua tela para ninguém.</p>`; return; }
  if (v.fase === "dicas") {
    if (v.enviou) { root.innerHTML = `${topo}${papel}<p class="grande">Sua dica: ${esc(v.enviou)}</p><p class="dica">Espere o resto da sala.</p>`; return; }
    root.innerHTML = `${topo}${papel}<form class="campo" id="f"><label class="campo">Dica de uma palavra<input id="dica" maxlength="16" autocomplete="off" required></label><button class="btn" type="submit">Enviar dica</button></form>`;
    root.querySelector("#f").onsubmit = (e) => { e.preventDefault(); api.enviar({ t: "acao", a: "dica", txt: root.querySelector("#dica").value }); };
    return;
  }
  if (v.fase === "debate") { root.innerHTML = `${topo}${papel}<p class="grande">Conversem!</p>${v.dicas.map((d) => `<p><b>${esc(d.name)}</b>: ${esc(d.dica)}</p>`).join("")}`; return; }
  if (v.fase === "votacao") {
    root.innerHTML = `${topo}${papel}<h2>Quem é o impostor?</h2><div class="opcoes">${v.opcoes.map((o) => `<button class="voto" style="--c:${cor(o.color)}" aria-pressed="${v.voto === o.id}" data-id="${o.id}">${esc(o.name)}</button>`).join("")}</div>`;
    root.querySelectorAll(".voto").forEach((b) => (b.onclick = () => api.enviar({ t: "acao", a: "votar", alvo: b.dataset.id })));
    return;
  }
  root.innerHTML = `${topo}<p class="grande">${v.pegou ? "Pegaram o impostor!" : "O impostor escapou!"}</p><p>Era ${esc(v.impostorNome)}. A palavra: <b>${esc(cap(v.palavra))}</b></p><p>${v.ganho ? `+${v.ganho} pontos. ` : ""}Você tem ${v.pontos}.</p>`;
}
