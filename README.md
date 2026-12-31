# ConradWorld

Jogo 3D de sobrevivência e construção que roda no navegador e pode ser instalado no celular (PWA). Feito com JavaScript e Three.js, sem etapa de build.

**Jogar:** https://gutoseitz.github.io/conradworld/

![Boneco do jogo na rua principal da Ilha Conrad](docs/captura.jpg)

## O que tem no jogo

- Ilha com cidade, praia, dois lagos, morros, vulcão, campo elétrico, disco voador, capela, moradores e bichos.
- 16 casas e um hospital onde dá para entrar. No hospital, a enfermeira e o bicho dela curam o time todo.
- 21 missões dadas pelos moradores, com recompensas.
- Quatro personagens para escolher, cada um com um poder: Carlo Acutis, Terezinha, ET Bilu e São Miguel.
- Modo sobrevivência: 12 missões, vida, MP, fome, dia e noite, e um chefe final.
- Modo livre, sem fome nem inimigos.
- Construção de casas prontas ou peça por peça, com interior, porta e escada.
- Coleta de madeira e pedra, fabricação de itens e pesca.
- Lutas com bichos selvagens: é preciso vencer antes de capturar. O jogador e os bichos sobem até o nível 20.
- 7 monstros gigantes, que só lutam se forem desafiados. Um deles só aparece à noite.
- 5 bichos que surgem ao escurecer e somem ao amanhecer.
- Pesca animada no píer e nos lagos.
- O tamanho de cada bicho acompanha o nível dele.
- 20 monstrinhos originais, com vida, fome, nível e quatro habilidades cada, duas delas aprendidas nos níveis 6 e 12: dragõezinhos, bichos da água, de choque e outros.
- Mochila com limite de espaço, banco para guardar o que sobra e mercado para comprar e vender com moedas.
- Equipamentos com nível e benefícios em 7 lugares do corpo, achados em baús, missões e lutas.
- Atalhos na tela para chamar os 5 bichos da bolsa e usar itens, além de uma barra com as ações de batalha.
- Bolsa com até 5 bichos e tela de troca, com animação da cápsula. Os outros ficam no hospital.
- Jipe para dirigir.
- Gráficos em três níveis (Leve, Médio e Alto), escolhidos no Menu.
- Controles por teclado e mouse ou por toque.

## Como rodar

Com o Node.js instalado:

```
node servidor.js
```

Depois abra http://localhost:5600. A Three.js é baixada na primeira vez e fica em cache.

Para jogar no celular pelo mesmo Wi-Fi, rode `node servidor.js celular` e abra no aparelho o endereço que aparecer.

## Controles

| Ação | Teclado |
| --- | --- |
| Andar e dirigir | W A S D ou setas |
| Correr | Shift |
| Pular / frear | Espaço |
| Cortar, atacar, capturar, pescar, conversar, dormir | F |
| Chamar um bicho da bolsa | 1 a 5 |
| Usar maçã, peixe, suco ou cápsula | 6 a 9 |
| Habilidades do bicho | Z, X, C e V |
| Poder do personagem | B |
| Tela de troca de bichos | T |
| Equipamentos | G |
| Comer | Q |
| Entrar e sair do jipe | E |
| Olhar em volta | Arrastar o mouse |

No celular, use o joystick e os botões da tela, com o aparelho deitado.

## Organização

| Arquivo | Conteúdo |
| --- | --- |
| `js/main.js` | Inicialização, telas e laço principal |
| `js/world.js` | Ilha, cidade, natureza e colisão |
| `js/character.js` | Boneco articulado e animações |
| `js/chooser.js` | Tela de escolha de personagem |
| `js/player.js` | Movimento e câmera |
| `js/building.js` | Construção de casas |
| `js/survival.js` | Missões, itens, dia e noite, inimigos |
| `js/squad.js` | Vida, cuidados e nível dos bichos capturados |
| `js/team.js` | Tela de troca de bichos |
| `js/gear.js` | Equipamentos do personagem |
| `js/doll.js` | Peças no corpo e boneco da tela de equipamentos |
| `js/bag.js` | Espaço da mochila, cofre do banco e moedas |
| `js/store.js` | Telas do mercado e do banco |
| `js/shortcuts.js` | Atalhos de itens |
| `js/capsule.js` | Animação da cápsula |
| `js/skills.js` | Habilidades, poderes e efeitos visuais |
| `js/advanced.js` | Habilidades aprendidas por nível |
| `js/homes.js` | Casas dos moradores e hospital, por dentro e por fora |
| `js/quests.js` | Conversas e missões dos moradores |
| `js/items.js` | Itens da mochila |
| `js/wild.js` | Lutas e níveis dos bichos selvagens |
| `js/life.js` | Moradores e comportamento dos bichos |
| `js/animals.js`, `js/monsters.js` | Modelos dos bichos e monstrinhos |
| `js/giants.js` | Modelos e dados dos monstros gigantes |
| `js/night.js` | Modelos e dados dos monstros da noite |
| `js/fishing.js` | Animação da pesca |
| `js/woodcutting.js`, `js/vehicles.js` | Corte de árvores e jipe |
| `js/meadow.js` | Grama em 3D em volta do jogador |
| `js/graphics.js` | Texturas, reflexos e níveis de gráficos |
| `js/kit.js` | Junta as peças 3D em poucas malhas |

O progresso fica salvo no próprio navegador.
