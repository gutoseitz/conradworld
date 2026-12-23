# ConradWorld

Jogo 3D de sobrevivência e construção que roda no navegador e pode ser instalado no celular (PWA). Feito com JavaScript e Three.js, sem etapa de build.

**Jogar:** https://gutoseitz.github.io/conradworld/

![Boneco do jogo na rua principal da Ilha Conrad](docs/captura.jpg)

## O que tem no jogo

- Ilha com cidade, praia, lago, morros, moradores e bichos.
- Dois personagens para escolher: Carlo Acutis e Terezinha.
- Modo sobrevivência: 11 missões, vida, fome, dia e noite, e um chefe final.
- Modo livre, sem fome nem inimigos.
- Construção de casas prontas ou peça por peça, com interior, porta e escada.
- Coleta de madeira e pedra, fabricação de itens e pesca.
- 7 monstrinhos originais para capturar.
- Jipe para dirigir.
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
| Cortar, atacar, capturar, pescar | F |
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
| `js/life.js` | Moradores e comportamento dos bichos |
| `js/animals.js`, `js/monsters.js` | Modelos dos bichos e monstrinhos |
| `js/woodcutting.js`, `js/vehicles.js` | Corte de árvores e jipe |
| `js/kit.js` | Junta as peças 3D em poucas malhas |

O progresso fica salvo no próprio navegador.
