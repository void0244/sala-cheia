// Conexão WebSocket com reconexão automática (celular bloqueia a tela e derruba o socket).
export const CORES = ["#ffb3d9", "#ffe14d", "#4de1ff", "#c5f04a", "#ffd0a0", "#7cf5a8", "#b79bff", "#ff6ab8", "#ffa6a6", "#ff9a3d", "#6ee7d0", "#ff5c5c", "#8fb4ff", "#e6d6ff", "#5be3c6", "#f3a6ff", "#ffe9a8", "#a4f0ff", "#d7ff7a", "#ffd3e8"]; // cor de cada um dos 20 bonecos

export function conectar(path, { onAbrir, onMsg, onStatus }) {
  let ws, tentativas = 0, ping, parado = false;
  const url = () => (location.protocol === "https:" ? "wss://" : "ws://") + location.host + path;

  const enviar = (m) => ws && ws.readyState === 1 && ws.send(JSON.stringify(m));

  function abrir() {
    if (parado || (ws && ws.readyState <= 1)) return;
    ws = new WebSocket(url());
    ws.onopen = () => {
      tentativas = 0;
      onStatus?.("on");
      onAbrir?.(enviar);
      clearInterval(ping);
      ping = setInterval(() => ws.readyState === 1 && ws.send("ping"), 25000);
    };
    ws.onmessage = (e) => {
      if (e.data === "pong") return;
      try { onMsg(JSON.parse(e.data)); } catch {}
    };
    ws.onclose = (e) => {
      clearInterval(ping);
      if (parado || e.code >= 4000) { onStatus?.("fim", e.code); return; }
      onStatus?.("off");
      setTimeout(abrir, Math.min(500 * 2 ** tentativas++, 5000));
    };
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") abrir();
  });
  abrir();
  return { enviar, parar() { parado = true; ws && ws.close(); } };
}
