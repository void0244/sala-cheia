# Sala Cheia 🎉

![Tela inicial do Sala Cheia](public/og.png)

**Jogos de festa para a turma toda. O celular é o controle.**

Plataforma de jogos de festa para jogar com a galera: a tela da TV ou do computador mostra o jogo e um QR code, e cada pessoa entra pelo celular, que vira o controle. Sem instalar aplicativo, sem criar conta — funciona direto no navegador, de **3 a 20 pessoas**.

## Como joga

1. Abra o site no computador ou na TV e clique em **Criar sala**.
2. A tela mostra um código de 4 letras e um QR code.
3. Cada jogador escaneia o QR code com o celular (ou digita o código), escolhe apelido e um dos **20 bonecos**.
4. O líder (anfitrião na tela ou VIP no celular) escolhe o jogo e começa.
5. Com pouca gente, **bots completam a sala** — dá para adicionar e remover bots na tela ou no celular do VIP.

Também dá para escolher o jogo já na página inicial ("Criar sala com este jogo"), ajustar o tempo das rodadas (Turbo, Rápido, Normal, Calmo, Lento) e usar os controles do líder: pausar, continuar, pular etapa, +15 s e encerrar. Tem tela de "como jogar" antes de cada partida, sons, tela cheia, reconexão automática e o celular não apaga a tela durante o jogo.

## Jogos

| Jogo | Jogadores | Como é |
|---|---|---|
| Quem é mais provável | 3+ | Uma frase na tela, todo mundo vota em quem combina mais |
| Quiz relâmpago | 2+ | Conhecimentos gerais; quem acerta mais rápido ganha mais pontos |
| Impostor | 3+ | Todos sabem a palavra, menos um. Descubra quem está fingindo |
| Melhor resposta | 3+ | Complete a frase do jeito mais engraçado; a sala vota sem saber quem escreveu |
| Desenho e adivinha | 3+ | Desenhe no celular, o traço aparece na tela e os outros adivinham |
| Cabo de guerra | 4+ | Dois times, um botão: quem toca mais rápido puxa a corda |
| Lobisomem | 5+ | Papéis secretos (lobisomem, vidente, médico, aldeão), noite e dia |
| Minigolfe | 2+ | Acerte o buraco dentro do limite de tacadas, arrastando no celular |
| Futebol | 2+ | Dois times, joystick para correr e botões para chutar |
| Corrida de kart | 2+ | Pistas sorteadas, itens e voltas, com joystick e botões |
| Pega-pega contagioso | 4+ | O celular vira joystick; fuja dos pegadores por 60 segundos |

## Como o conteúdo é gerado

O conteúdo quase não repete porque boa parte é **gerada na hora, por combinação**:

- **Frases** montadas a partir de modelos combináveis (`src/jogos/dados/geradores.ts`);
- **Perguntas de quiz** geradas no momento da partida: contas, capitais, estados, química, números romanos e ortografia;
- **Palavras por categoria**: mais de mil, em `src/jogos/dados/palavras.ts` — é só acrescentar itens que o jogo passa a usá-los;
- **Ortografia**: as perguntas são geradas a partir do léxico e das frequências do projeto [fserb/pt-br](https://github.com/fserb/pt-br) (licença MIT), pelo script `scripts/gerar-ortografia.py`;
- **Imagem de compartilhamento** (`public/og.png`, a foto no topo deste README): gerada por script (`test/gerar-imagens.mjs`), que abre a própria página inicial num navegador headless e tira a captura em 1200×630.

## Tecnologias

- **Front-end:** HTML, CSS e JavaScript puro (sem framework), com fonte e ícones SVG hospedados junto do site — nada de CDN.
  - `/` página inicial, `/sala` tela do anfitrião (TV/computador), `/j/CODIGO` controle no celular.
- **Servidor de salas:** TypeScript em `src/` — um objeto `Room` por sala guarda o estado, controla o tempo e manda a cada celular **só o que ele pode ver** (papéis secretos não vazam).
- **Tempo real:** WebSocket entre tela, servidor e celulares.
- **Dois jeitos de rodar o mesmo código de salas:**
  - **Cloudflare Workers + Durable Objects** (uma sala por objeto), no plano grátis;
  - **Node.js puro** (`local/servidor.mjs`): o mesmo código TypeScript é empacotado com **esbuild** e roda com um shim da API da Cloudflare (`local/shim-cloudflare.mjs`) e o pacote `ws`. É esse modo que está hospedado no Render.
- **Sem banco de dados:** o estado da sala fica em memória e some depois da partida (sala parada expira em 3 h).

## Hospedagem (Render)

O site é publicado de graça no [Render](https://render.com) como Web Service Node, a partir deste repositório:

- **Build:** `npm install`
- **Start:** `node local/servidor.mjs` (o Render injeta a porta pela variável `PORT`)
- A configuração também está em `render.yaml`.

> ⚠️ No plano grátis, o serviço **dorme após 15 minutos sem uso** e demora cerca de 50 segundos para acordar na primeira entrada. Para a noite de jogos, abra o link um minuto antes.

## Rodar no seu computador

Jeito mais fácil: instale o [Node.js LTS](https://nodejs.org/pt), abra `COMECE-AQUI.html` e dê dois cliques em `INICIAR.bat` (Windows), `INICIAR.command` (Mac) ou `iniciar.sh` (Linux). Os celulares, no mesmo Wi-Fi, escaneiam o QR code da tela.

Pelo terminal:

```bash
npm install
npm start            # http://127.0.0.1:8787
```

Modo desenvolvedor (ambiente Cloudflare):

```bash
npm run dev          # http://127.0.0.1:8787
npm test             # testes de ponta a ponta
```

Para testar com o celular na mesma rede, abra a tela pelo IP do PC (ex.: `http://192.168.0.10:8787`), não por `localhost`, senão o QR code aponta para o lugar errado.

## Estrutura do projeto

```
public/         site estático: index.html (início), sala.html (TV), controle.html (celular), css/, jogos/
src/index.ts    rotas + Room (uma sala: estado, tempo, WebSockets)
src/jogos/      motor e regras de cada jogo no servidor (+ dados/ com palavras e geradores)
local/          servidor Node que roda o mesmo código das salas (usado no Render e no INICIAR)
test/           testes de ponta a ponta, carga, acessibilidade e geração de imagens
scripts/        geração dos dados de ortografia
render.yaml     configuração de hospedagem no Render
```

## Adicionar um jogo novo

1. `src/jogos/<id>.ts`: implemente a interface `Game` (start, act, tick, chave, deadline, view) e registre em `src/jogos/registro.ts`;
2. `public/jogos/<id>.js`: exporte `tela(root, v)` e `controle(root, v, api)`.

Nenhum outro arquivo precisa mudar: o menu do VIP e as rotas já enxergam o jogo novo.

## Créditos

- Léxico e frequências de português: [fserb/pt-br](https://github.com/fserb/pt-br) (MIT), base das perguntas de ortografia e conferência dos nomes de países e estados.
