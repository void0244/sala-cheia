// Joystick + botões no celular (funciona com vários dedos ao mesmo tempo).
export function montarPad(el, { botoes, onMov, onBotao }) {
  el.innerHTML = `<div class="pad"><div class="stick" aria-label="Joystick" role="application"><div class="knob"></div></div>
    <div class="botoes">${botoes.map((b) => `<button type="button" class="bt ${b.classe ?? ""}" data-id="${b.id}" style="--c:${b.cor}">${b.rotulo}</button>`).join("")}</div></div>`;
  const st = el.querySelector(".stick"), kn = el.querySelector(".knob");
  let dedo = null, x = 0, y = 0, enviado = [0, 0];
  const mover = (e) => {
    const r = st.getBoundingClientRect(), R = r.width / 2;
    let dx = (e.clientX - (r.left + R)) / R, dy = (e.clientY - (r.top + R)) / R;
    const n = Math.hypot(dx, dy); if (n > 1) { dx /= n; dy /= n; }
    x = Math.hypot(dx, dy) < 0.12 ? 0 : dx; y = Math.hypot(dx, dy) < 0.12 ? 0 : dy;
    kn.style.transform = `translate(${dx * R * 0.55}px, ${dy * R * 0.55}px)`;
  };
  const solta = (e) => { if (e.pointerId !== dedo) return; dedo = null; x = y = 0; kn.style.transform = ""; };
  st.onpointerdown = (e) => { e.preventDefault(); dedo = e.pointerId; st.setPointerCapture(dedo); mover(e); };
  st.onpointermove = (e) => { if (e.pointerId === dedo) mover(e); };
  st.onpointerup = st.onpointercancel = solta;
  const loop = setInterval(() => {
    if (!st.isConnected) return clearInterval(loop);
    const qx = Math.round(x * 16) / 16, qy = Math.round(y * 16) / 16;
    if (qx !== enviado[0] || qy !== enviado[1]) { enviado = [qx, qy]; onMov(qx, qy); }
  }, 80); // no máximo ~12 mensagens por segundo, só quando muda
  el.querySelectorAll(".bt").forEach((b) => {
    let d = null;
    b.onpointerdown = (e) => { e.preventDefault(); d = e.pointerId; b.setPointerCapture(d); b.classList.add("on"); navigator.vibrate?.(10); onBotao(b.dataset.id, true); };
    b.onpointerup = b.onpointercancel = (e) => { if (e.pointerId !== d) return; d = null; b.classList.remove("on"); onBotao(b.dataset.id, false); };
    b.oncontextmenu = (e) => e.preventDefault();
  });
  return { botao: (id) => el.querySelector(`.bt[data-id="${id}"]`) };
}
