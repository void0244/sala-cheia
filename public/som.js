// Sons simples feitos no navegador (sem arquivos). O navegador exige um clique antes de tocar.
let ctx = null, ligado = false;
export const estaLigado = () => ligado;
export function alternar() {
  ligado = !ligado;
  if (ligado) { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); bip(660, 0.1); }
  return ligado;
}
export function bip(freq = 660, dur = 0.12, tipo = "sine", vol = 0.15) {
  if (!ligado || !ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.value = freq; g.gain.value = vol;
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
}
export const entrou = () => bip(520, 0.12, "triangle");
export const resultado = () => { bip(660, 0.1); setTimeout(() => bip(880, 0.18), 110); };
export const fim = () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => bip(f, 0.25, "triangle"), i * 140));
