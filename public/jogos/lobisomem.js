import { esc, cor, barra, avatar, cartas, ico, placarHTML } from "./util.js";

const PAPEL = { lobo: "Lobisomem", vidente: "Vidente", medico: "Médico", aldeao: "Aldeão" };
const DESC = {
  lobo: "Escolha uma vítima a cada noite. De dia, finja ser inocente.",
  vidente: "A cada noite, descubra se alguém é lobisomem. Use isso com cuidado.",
  medico: "A cada noite, proteja uma pessoa. Se os lobisomens escolherem essa pessoa, ela sobrevive.",
  aldeao: "Você não tem poderes. Observe, debata e vote para eliminar os lobisomens.",
};
const noite = (v) => document.body.classList.toggle("noite", v.fase === "noite");
const pessoas = (l) => l.map((p) => ({ name: p.name, color: p.color, dica: "" }));
const chips = (l) => `<ul class="chips">${l.map((p) => `<li>${avatar(p.name, p.color)}${esc(p.name)}</li>`).join("")}</ul>`;

// ---------- tela ----------
export function tela(root, v) {
  noite(v);
  if (v.fase === "fim" || v.fase === "entrepartida") {
    const meio = v.fase === "entrepartida";
    const ranking = v.ranking ? `<div class="lado"><h3>Vitórias</h3>${placarHTML(v.ranking)}</div>` : "";
    const lista = v.papeis.map((p) => `<li class="papel-linha ${p.papel}${p.vivo ? "" : " morto"}">${avatar(p.name, p.color)}<span class="nm">${esc(p.name)}</span><b>${PAPEL[p.papel]}</b></li>`).join("");
    root.innerHTML = `<div class="jg"><div class="jg-topo"><span>${v.total > 1 ? `Partida ${v.partida} de ${v.total}` : "Fim"}</span></div><h2 class="frase">${v.venceu === "vila" ? "A vila venceu!" : "Os lobisomens venceram!"}</h2><div class="quiz-corpo"><ul class="papeis">${lista}</ul>${ranking}</div>${meio ? `${barra(v)}<p class="dica-tela">A próxima partida começa com papéis novos.</p>` : `<p class="dica-tela">O VIP escolhe o próximo jogo no celular.</p>`}</div>`;
    return;
  }
  const topo = `<div class="jg-topo"><span>${v.fase === "noite" || v.fase === "revelar" ? "Noite" : "Dia"} ${v.dia}</span><span>${v.vivos ? `${v.vivos.length} vivos` : ""}</span></div>${barra(v)}`;
  let corpo = "";
  if (v.fase === "revelar") corpo = `<h2 class="frase">Olhem o celular</h2><p class="regras-tela">Cada um recebeu um papel secreto. Ninguém mostra a tela para ninguém.</p>`;
  else if (v.fase === "noite") corpo = `<div class="lua">${ico("lobisomem")}</div><h2 class="frase">A vila dorme</h2><p class="regras-tela">Todos de olhos fechados. Lobisomens, vidente e médico: façam suas escolhas no celular.</p>`;
  else if (v.fase === "amanhecer") corpo = `<h2 class="frase">O dia amanheceu</h2><p class="regras-tela">${v.morto ? `<b>${esc(v.morto.name)}</b> foi encontrado sem vida.` : "Ninguém morreu essa noite."}</p>`;
  else if (v.fase === "debate") corpo = `<h2 class="frase">Debatam: quem é o lobisomem?</h2>${chips(v.vivos)}${v.mortos.length ? `<p class="dica-tela">Eliminados: ${v.mortos.map((p) => esc(p.name)).join(", ")}</p>` : ""}`;
  else if (v.fase === "votacao") corpo = `<h2 class="frase">Votem em quem será eliminado</h2><p class="regras-tela">${v.votaram} de ${v.de} votaram.</p>${chips(v.vivos)}`;
  else {
    const votos = v.votos.map((x) => `<li class="barrinha" style="--c:${cor(x.color)};--w:100%"><span>${esc(x.name)}</span><b>${x.n}</b></li>`).join("");
    corpo = `<h2 class="frase">${v.eliminado ? `${esc(v.eliminado.name)} foi eliminado. Era ${PAPEL[v.eliminado.papel].toLowerCase()}.` : "Empate. Ninguém foi eliminado."}</h2><ul class="ranking">${votos}</ul>`;
  }
  root.innerHTML = `<div class="jg">${topo}${corpo}</div>`;
}

// ---------- celular ----------
export function controle(root, v, api) {
  noite(v);
  if (v.fase === "entrepartida") { root.innerHTML = `${barra(v)}<h2>${v.venceu === "vila" ? "A vila venceu!" : "Os lobisomens venceram!"}</h2><p class="grande">${v.ganhou ? "Ponto para você!" : "Não foi dessa vez."}</p><p>Você era ${PAPEL[v.papel].toLowerCase()}. Vitórias: ${v.vitorias}.</p>`; return; }
  if (v.fase === "fim") {
    root.innerHTML = `<h2>${v.venceu === "vila" ? "A vila venceu!" : "Os lobisomens venceram!"}</h2><p class="grande">${v.ganhou ? "Seu time ganhou." : "Seu time perdeu."}</p><p>Você era ${PAPEL[v.papel].toLowerCase()}.</p>`;
    return;
  }
  const topo = `${barra(v)}<p class="dica">${v.fase === "noite" || v.fase === "revelar" ? "Noite" : "Dia"} ${v.dia}</p>`;
  const meu = `<div class="papel-box ${v.papel === "lobo" ? "imp" : ""}">Seu papel<b>${PAPEL[v.papel]}</b></div>`;
  if (!v.vivo) { root.innerHTML = `${topo}<h2>Você foi eliminado</h2><p>Agora é só assistir. Não vale falar nem fazer sinais.</p>`; return; }
  const aliados = v.aliados?.length ? `<p class="dica">Seus aliados: ${v.aliados.map((a) => `${esc(a.name)}${a.vivo ? "" : " (eliminado)"}`).join(", ")}</p>` : "";
  const visoes = v.visoes?.length ? `<p class="dica">Suas descobertas: ${v.visoes.map((x) => `${esc(x.name)} ${x.lobo ? "é lobisomem" : "não é lobisomem"}`).join("; ")}</p>` : "";

  if (v.fase === "revelar") { root.innerHTML = `${topo}${meu}<p>${DESC[v.papel]}</p>${aliados}`; return; }
  if (v.fase === "noite") {
    if (!v.opcoes.length) { root.innerHTML = `${topo}${meu}<h2>A vila dorme</h2><p>Fique de olhos fechados e em silêncio até amanhecer.</p>`; return; }
    const titulo = { lobo: "Quem será a vítima?", vidente: "Quem você quer investigar?", medico: "Quem você quer proteger?" }[v.papel];
    root.innerHTML = `${topo}${meu}${aliados}<h2>${titulo}</h2><div class="opcoes">${v.opcoes.map((o) => `<button class="voto" style="--c:${cor(o.color)}" aria-pressed="${v.escolha === o.id}" data-id="${o.id}">${esc(o.name)}</button>`).join("")}</div>`;
    root.querySelectorAll(".voto").forEach((b) => (b.onclick = () => api.enviar({ t: "acao", a: "alvo", alvo: b.dataset.id })));
    return;
  }
  if (v.fase === "amanhecer") { root.innerHTML = `${topo}<h2>${v.morto ? `${esc(v.morto.name)} morreu` : "Ninguém morreu"}</h2>${visoes}`; return; }
  if (v.fase === "debate") { root.innerHTML = `${topo}${meu}<p class="grande">Debatam!</p>${visoes}${aliados}`; return; }
  if (v.fase === "votacao") {
    root.innerHTML = `${topo}<h2>Quem será eliminado?</h2><div class="opcoes">${v.opcoes.map((o) => `<button class="voto" style="--c:${cor(o.color)}" aria-pressed="${v.voto === o.id}" data-id="${o.id}">${esc(o.name)}</button>`).join("")}</div>`;
    root.querySelectorAll(".voto").forEach((b) => (b.onclick = () => api.enviar({ t: "acao", a: "votar", alvo: b.dataset.id })));
    return;
  }
  root.innerHTML = `${topo}<h2>${v.eliminado ? `${esc(v.eliminado.name)} foi eliminado` : "Empate: ninguém foi eliminado"}</h2>${v.eliminado ? `<p>Era ${PAPEL[v.eliminado.papel].toLowerCase()}.</p>` : ""}`;
}
