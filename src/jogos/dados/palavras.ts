// Palavras por categoria. "D" = dá para desenhar (usadas também no Desenho e adivinha); "N" = só no Impostor.
// Países e estados vêm da lista do GitHub fserb/pt-br (MIT), filtrados pelos mais conhecidos.
const D: Record<string, string> = {
  "Animais da fazenda": "vaca,cavalo,porco,galinha,ovelha,cabra,pato,peru,burro,coelho,galo,boi,ganso,gato,cachorro",
  "Animais selvagens": "leão,tigre,elefante,girafa,zebra,macaco,urso,lobo,raposa,hipopótamo,rinoceronte,camelo,canguru,panda,gorila,jacaré,onça,tamanduá,tatu,preguiça",
  "Animais marinhos": "tubarão,baleia,golfinho,polvo,caranguejo,tartaruga,estrela-do-mar,água-viva,foca,lula,cavalo-marinho,arraia,pinguim,peixe,lagosta",
  "Aves": "papagaio,coruja,águia,pomba,tucano,pinguim,flamingo,beija-flor,avestruz,pavão,cisne,gaivota,urubu,arara,pardal",
  "Insetos e bichinhos": "formiga,abelha,borboleta,aranha,mosquito,joaninha,barata,grilo,minhoca,caracol,libélula,escorpião,lesma,vaga-lume,gafanhoto",
  "Frutas": "banana,maçã,laranja,uva,melancia,abacaxi,morango,manga,limão,pera,mamão,coco,caju,goiaba,abacate,cereja,kiwi,pêssego,melão,acerola",
  "Legumes e verduras": "cenoura,batata,tomate,cebola,alface,brócolis,milho,pepino,abóbora,beterraba,alho,pimentão,couve,berinjela,mandioca,repolho,ervilha,quiabo",
  "Comidas": "pizza,hambúrguer,macarrão,arroz,feijão,pão,queijo,ovo,sopa,churrasco,sushi,lasanha,pastel,coxinha,tapioca,pipoca,omelete,salada,sanduíche,feijoada",
  "Doces e sobremesas": "bolo,sorvete,chocolate,brigadeiro,pudim,pirulito,biscoito,rosquinha,torta,beijinho,paçoca,goiabada,algodão-doce,picolé,churros",
  "Bebidas": "café,leite,suco,refrigerante,água,chá,vitamina,limonada,milkshake,água de coco,chocolate quente,guaraná",
  "Objetos de casa": "sofá,geladeira,fogão,televisão,ventilador,tapete,cortina,espelho,relógio,vassoura,lâmpada,ferro de passar,quadro,aspirador,porta,janela,escada,tomada,controle remoto,abajur",
  "Cozinha": "panela,frigideira,garfo,faca,colher,prato,copo,xícara,liquidificador,batedeira,peneira,ralador,abridor de lata,tábua,garrafa,jarra,microondas,chaleira,concha,espátula",
  "Banheiro": "chuveiro,sabonete,toalha,escova de dentes,pasta de dente,pente,xampu,privada,pia,secador,banheira,papel higiênico,espelho,cortina de box,cotonete",
  "Quarto e móveis": "cama,travesseiro,cobertor,guarda-roupa,cômoda,criado-mudo,beliche,mesa,cadeira,estante,rede,colchão,berço,escrivaninha,poltrona",
  "Ferramentas": "martelo,chave de fenda,serra,alicate,furadeira,parafuso,prego,trena,pá,enxada,machado,escada,rolo de pintura,chave inglesa,lixa",
  "Material escolar": "lápis,caneta,borracha,caderno,mochila,régua,tesoura,cola,apontador,livro,giz,quadro negro,compasso,estojo,calculadora,mapa,globo,lousa,pincel,tinta",
  "Roupas e calçados": "camiseta,calça,vestido,saia,bermuda,casaco,meia,tênis,chinelo,bota,sandália,camisa,gravata,blusa,pijama,moletom,biquíni,sapato,jaqueta,cueca",
  "Acessórios": "óculos,chapéu,boné,relógio,anel,colar,brinco,pulseira,bolsa,cinto,guarda-chuva,lenço,luva,cachecol,mochila,carteira,coroa,tiara,laço,gorro",
  "Instrumentos musicais": "violão,piano,bateria,flauta,trompete,violino,guitarra,saxofone,tambor,pandeiro,sanfona,harpa,triângulo,microfone,cavaquinho,berimbau,tuba,xilofone,gaita,ukulele",
  "Esporte (equipamentos)": "bola,raquete,bicicleta,skate,patins,capacete,rede,taça,apito,luva de boxe,prancha,esqui,haltere,corda de pular,arco e flecha,medalha,trave,cesta,boia,bastão",
  "Veículos": "carro,ônibus,caminhão,moto,bicicleta,trem,avião,helicóptero,barco,navio,submarino,foguete,trator,ambulância,patinete,balão,jangada,metrô,carroça,canoa",
  "Natureza e clima": "sol,lua,estrela,nuvem,chuva,arco-íris,raio,montanha,vulcão,rio,cachoeira,praia,floresta,deserto,ilha,neve,vento,trovão,cometa,caverna",
  "Brinquedos": "boneca,bola,pipa,pião,carrinho,quebra-cabeça,ursinho de pelúcia,bambolê,peteca,balanço,escorregador,gangorra,robô,bloco de montar,dado,videogame,bolha de sabão,ioiô,castelo de areia",
  "Eletrônicos": "celular,computador,notebook,fone de ouvido,câmera,televisão,rádio,teclado,mouse,impressora,tablet,relógio digital,drone,carregador,caixa de som,lanterna,pilha,joystick,antena,satélite",
  "Partes do corpo": "mão,pé,olho,nariz,boca,orelha,cabelo,dente,língua,braço,perna,joelho,cotovelo,dedo,barriga,coração,cérebro,unha,pescoço,ombro",
  "Construções": "casa,castelo,igreja,escola,hospital,ponte,farol,moinho,torre,barraca,prédio,estádio,cabana,pirâmide,fábrica,mercado,posto de gasolina,cinema,biblioteca,museu",
  "Espaço": "planeta,foguete,astronauta,satélite,telescópio,meteoro,galáxia,nave espacial,estrela cadente,óvni,saturno,sol,lua,cometa,buraco negro",
  "Plantas e flores": "rosa,girassol,margarida,tulipa,cacto,bambu,palmeira,samambaia,orquídea,trevo,folha,semente,árvore,grama,bromélia,jasmim,lírio,violeta,coqueiro,jabuticabeira",
  "Hospital": "ambulância,estetoscópio,seringa,termômetro,maca,curativo,remédio,cadeira de rodas,raio-x,muleta,máscara,jaleco,gesso,balança,óculos de grau",
  "Festa e Natal": "balão,bolo de aniversário,vela,presente,confete,árvore de natal,papai noel,estrela,sino,meia de natal,guirlanda,fogos de artifício,chapéu de festa,piñata,lanterninha",
};
const N: Record<string, string> = {
  "Profissões": "médico,professor,bombeiro,cozinheiro,piloto,dentista,jardineiro,padeiro,policial,advogado,engenheiro,motorista,pedreiro,veterinário,cantor,eletricista,arquiteto,fotógrafo,garçom,astronauta,jornalista,mecânico,pescador,bailarino,carteiro",
  "Esportes": "futebol,natação,vôlei,basquete,tênis,surfe,boliche,judô,ginástica,atletismo,ciclismo,handebol,skate,boxe,xadrez,remo,golfe,esgrima,rugby,beisebol,capoeira,patinação,escalada,tiro com arco,polo aquático",
  "Folclore brasileiro": "saci,curupira,iara,boitatá,mula sem cabeça,lobisomem,boto cor-de-rosa,cuca,bumba meu boi,negrinho do pastoreio,caipora,corpo-seco,mapinguari,minhocão",
  "Pontos turísticos": "cristo redentor,pão de açúcar,torre eiffel,estátua da liberdade,pirâmides do egito,muralha da china,coliseu,big ben,machu picchu,taj mahal,cataratas do iguaçu,fernando de noronha,lençóis maranhenses,arcos da lapa,torre de pisa",
  "Matérias da escola": "matemática,português,história,geografia,ciências,educação física,artes,inglês,física,química,biologia,filosofia,sociologia,redação,música",
  "Sentimentos": "alegria,tristeza,raiva,medo,vergonha,ciúme,saudade,surpresa,nojo,orgulho,ansiedade,preguiça,esperança,paixão,curiosidade",
  "Festas e datas": "natal,páscoa,ano novo,são joão,dia das mães,dia dos pais,dia das crianças,aniversário,casamento,formatura,festa junina,independência",
  "Superpoderes": "voar,invisibilidade,super força,ler mentes,teletransporte,viajar no tempo,controlar o fogo,super velocidade,respirar debaixo d'água,congelar o tempo,falar com animais,atravessar paredes",
  "Contos de fadas": "cinderela,branca de neve,chapeuzinho vermelho,rapunzel,joão e maria,três porquinhos,bela adormecida,pinóquio,patinho feio,gato de botas,aladim,peter pan,alice no país das maravilhas,pequena sereia,rei leão",
  "Ritmos e estilos musicais": "samba,forró,rock,sertanejo,pagode,axé,mpb,rap,jazz,reggae,blues,pop,bossa nova,frevo,baião,música clássica,eletrônica,gospel,heavy metal",
  "Danças": "balé,tango,valsa,samba,forró,break,frevo,zumba,salsa,quadrilha,hip hop,flamenco,capoeira,maracatu,xote,ciranda,twist",
  "Cursos de faculdade": "engenharia,medicina,direito,psicologia,arquitetura,odontologia,enfermagem,administração,pedagogia,jornalismo,veterinária,nutrição,educação física,biologia,computação,design,farmácia,contabilidade,matemática,física",
  "Lugares da cidade": "praça,padaria,farmácia,shopping,cinema,rodoviária,aeroporto,biblioteca,banco,hospital,escola,estádio,mercado,igreja,parque,delegacia,correios,posto de gasolina,academia,feira",
  "Linguagens de programação": "python,java,javascript,c,php,ruby,go,rust,swift,kotlin,html,sql,scratch,pascal,typescript",
  "Cidades do mundo": "paris,londres,nova york,tóquio,roma,lisboa,madri,buenos aires,cairo,sydney,dubai,berlim,moscou,pequim,miami,veneza,amsterdã,barcelona,cidade do méxico,toronto",
  "Cidades do Brasil": "rio de janeiro,são paulo,salvador,recife,fortaleza,manaus,belém,brasília,curitiba,porto alegre,florianópolis,belo horizonte,natal,petrolina,juazeiro,gramado,foz do iguaçu,olinda,paraty,bonito",
  "Meios de transporte (ações)": "voar,dirigir,pedalar,navegar,remar,caminhar,correr,nadar,pegar carona,andar de patins,andar de elevador,pegar o ônibus",
};
// Países mais conhecidos (nomes conferidos com a lista do GitHub) e estados do Brasil.
const PAISES = "Alemanha,Argentina,Austrália,Bélgica,Bolívia,Brasil,Canadá,Chile,China,Colômbia,Coreia do Sul,Cuba,Dinamarca,Egito,Equador,Espanha,Estados Unidos,Finlândia,França,Grécia,Holanda,Índia,Indonésia,Irlanda,Islândia,Israel,Itália,Jamaica,Japão,México,Marrocos,Noruega,Nova Zelândia,Paraguai,Peru,Polônia,Portugal,Reino Unido,Rússia,Suécia,Suíça,Tailândia,Turquia,Ucrânia,Uruguai,Venezuela,Vietnã,Angola,Moçambique,África do Sul";
const ESTADOS = "Acre,Alagoas,Amapá,Amazonas,Bahia,Ceará,Espírito Santo,Goiás,Maranhão,Mato Grosso,Mato Grosso do Sul,Minas Gerais,Pará,Paraíba,Paraná,Pernambuco,Piauí,Rio de Janeiro,Rio Grande do Norte,Rio Grande do Sul,Rondônia,Roraima,Santa Catarina,São Paulo,Sergipe,Tocantins";
N["Países"] = PAISES.toLowerCase();
N["Estados do Brasil"] = ESTADOS.toLowerCase();

const partir = (m: Record<string, string>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.split(",")]));
export const CAT_DESENHAVEIS: Record<string, string[]> = partir(D);
export const CAT_TODAS: Record<string, string[]> = { ...partir(D), ...partir(N) };
