import type { Game } from "./tipos";
import { qmp } from "./qmp";
import { quiz } from "./quiz";
import { impostor } from "./impostor";
import { frases } from "./frases";
import { desenho } from "./desenho";
import { cabo } from "./cabo";
import { arena } from "./arena";
import { lobisomem } from "./lobisomem";
import { golfe } from "./golfe";
import { futebol } from "./futebol";
import { kart } from "./kart";

// Para adicionar um jogo: crie o módulo em src/jogos, registre aqui e crie public/jogos/<id>.js
export const JOGOS: Record<string, Game> = Object.fromEntries([qmp, quiz, impostor, frases, desenho, cabo, arena, lobisomem, golfe, futebol, kart].map((g) => [g.id, g]));
