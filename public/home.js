import { CATALOGO } from "./jogos/catalogo.js";

const $ = (id) => document.getElementById(id);
const LETRAS = "BCDFGHJKLMNPQRSTVXZ";
const sorteio = () => Array.from({ length: 4 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]);

// Código de exemplo na "TV": as peças giram até assentar (um único momento animado).
const demo = $("demo-codigo");
const final = sorteio();
demo.innerHTML = final.map((l) => `<span class="letra">${l}</span>`).join("");
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const pecas = [...demo.children];
  let n = 0;
  const giro = setInterval(() => {
    pecas.forEach((p, i) => { if (n < 8 + i * 4) p.textContent = LETRAS[Math.floor(Math.random() * LETRAS.length)]; else p.textContent = final[i]; });
    if (++n > 8 + 4 * 4) clearInterval(giro);
  }, 60);
}

const qr = qrcode(0, "M");
qr.addData(location.origin + "/j/" + final.join(""));
qr.make();
$("demo-qr").innerHTML = qr.createSvgTag({ scalable: true, margin: 0 });

$("lista-jogos").innerHTML = Object.entries(CATALOGO).map(([id, j]) => `
  <li class="jogo-item">
    <span class="jogo-icone" style="--c:${j.cor}"><svg class="ico" aria-hidden="true"><use href="/icons.svg#${id}"></use></svg></span>
    <div><h3>${j.nome}</h3><p>${j.desc}</p><div class="jogo-acoes"><span class="chip">${j.min} ou mais jogadores</span><a class="btn mini" href="/sala?jogo=${id}">Criar sala com este jogo</a></div></div>
  </li>`).join("");

$("codigo").addEventListener("input", (e) => (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, "")));
$("f-codigo").addEventListener("submit", (e) => {
  e.preventDefault();
  const c = $("codigo").value;
  location.href = c.length === 4 ? `/j/${c}` : "/j";
});
