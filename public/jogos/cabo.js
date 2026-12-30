import { esc, barra, fimTela, fimCel } from "./util.js";

const NOME = ["Rosa", "Ciano"], COR = ["#ff6ab8", "#4de1ff"];

export function tela(root, v) {
  if (v.fase === "fim") {
    const q = v.venc === -1 ? "Empate!" : `Time ${NOME[v.venc]} venceu!`;
    root.innerHTML = `<div class="jg"><h2 class="frase">${q}</h2><p class="regras-tela">Rodadas: ${NOME[0]} ${v.vit[0]} x ${v.vit[1]} ${NOME[1]}</p>${fimTela(v)}</div>`;
    root.dataset.k = "";
    return;
  }
  const k = v.fase + v.i;
  if (root.dataset.k !== k || !root.querySelector(".corda")) {
    root.dataset.k = k;
    root.innerHTML = `<div class="jg"><div class="jg-topo"><span>Rodada ${v.i} de ${v.total}</span><span>${NOME[0]} ${v.vit[0]} x ${v.vit[1]} ${NOME[1]}</span></div>${barra(v)}
      <h2 class="frase" id="c-tit"></h2>
      <div class="corda"><span class="ponta e">${NOME[0]}</span><span class="ponta d">${NOME[1]}</span><div class="fio"></div><div class="meio"></div><div class="no" id="c-no"></div></div>
      <div class="times"><div class="time" style="--c:${COR[0]}"><h3>Time ${NOME[0]}</h3><p>${v.times[0].map(esc).join(", ")}</p></div><div class="time" style="--c:${COR[1]}"><h3>Time ${NOME[1]}</h3><p>${v.times[1].map(esc).join(", ")}</p></div></div></div>`;
  }
  root.querySelector("#c-no").style.setProperty("--p", v.corda.toFixed(3));
  root.querySelector("#c-tit").textContent = v.fase === "puxando" ? "Toquem o mais rápido que puderem!" : v.corda === 0 ? "Empate nessa rodada" : `Time ${NOME[v.corda > 0 ? 1 : 0]} levou a rodada`;
}

export function controle(root, v, api) {
  if (v.fase === "fim") {
    const q = v.venc === -1 ? "Empate!" : v.venc === v.souTime ? "Seu time venceu!" : "Seu time perdeu.";
    root.innerHTML = `<h2>${q}</h2><p>${NOME[0]} ${v.vit[0]} x ${v.vit[1]} ${NOME[1]}</p>${fimCel(v)}`;
    return;
  }
  if (v.fase === "resultado") {
    const ganhou = v.corda !== 0 && (v.corda > 0 ? 1 : 0) === v.souTime;
    root.innerHTML = `${barra(v)}<h2>${v.corda === 0 ? "Empate nessa rodada" : ganhou ? "Seu time levou a rodada!" : "Seu time perdeu a rodada."}</h2><p>Você tocou ${v.meus} vezes e tem ${v.pontos} pontos.</p>`;
    return;
  }
  let n = 0, ultimo = 0;
  root.innerHTML = `${barra(v)}<p class="dica">Rodada ${v.i} de ${v.total}. Você está no time ${NOME[v.souTime]}.</p>
    <button class="puxar" style="--c:${COR[v.souTime]}" id="p">PUXAR!</button><p class="grande" id="n">0</p>`;
  const b = root.querySelector("#p");
  b.onpointerdown = (e) => {
    e.preventDefault();
    const agora = performance.now();
    if (agora - ultimo < 60) return; // no máximo ~16 toques por segundo
    ultimo = agora; n++;
    root.querySelector("#n").textContent = n;
    navigator.vibrate?.(8);
    api.enviar({ t: "acao", a: "toque" });
  };
}
