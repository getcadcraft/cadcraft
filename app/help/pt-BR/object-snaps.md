---
title: Snap em pontos de objetos
summary: Use snaps de objeto, Orto e a grade para escolher com precisão extremidades, pontos médios, centros e interseções com o mouse.
keywords: snap de objeto, osnap, extremidade, ponto médio, centro, interseção, perpendicular, quadrante, mais próximo, nó, inserção, orto, grade, f3, f8, f7, rastreamento polar, polar, polarang, rastreamento de snap de objeto, otrack, rastreamento, f10, f11
from: 0f7319f0
---

## O que você vai fazer

Um retângulo com suas duas diagonais, um círculo centrado onde elas se cruzam, e uma linha do ponto médio de um lado até o círculo. Cada ponto é escolhido com o mouse, e cada ponto é exato.

## Como o snap funciona

Enquanto um comando pede um ponto, o CadCraft procura pontos de snap a cerca de 10 pixels da mira. Quando encontra um, aparecem um marcador e um rótulo ("Extremidade", "Interseção"), e um clique cai **exatamente** nesse ponto, e não onde está a mira.

Os snaps estão ligados quando {{ui:Snap}} na barra de status está pressionado. {{key:F3}} liga e desliga.

Os snaps que você pode usar são:

| Snap | Cai em |
|---|---|
| Extremidade | As extremidades de linhas, arcos e segmentos de polilinha |
| Ponto médio | O meio de linhas, arcos e segmentos de polilinha |
| Centro | O centro de círculos e arcos, e de segmentos de arco de polilinha |
| Quadrante | Os pontos de 0, 90, 180 e 270 graus de círculos e arcos |
| Interseção | Onde dois objetos se cruzam |
| Perpendicular | O ponto de um objeto em ângulo reto com o último ponto (precisa de um ponto base) |
| Tangente | O ponto de um círculo ou arco onde uma linha a partir do último ponto apenas o toca. Sem um último ponto ainda (o primeiro ponto de uma linha), o marcador diz "adiado": o ponto de toque é calculado quando o próximo ponto é conhecido, então uma linha de Tangente a Tangente toca os dois círculos |
| Mais próximo | O ponto mais próximo em qualquer objeto |
| Nó | Objetos de ponto |
| Inserção | O ponto de inserção de textos e referências de bloco |

Todos estão ligados por padrão, exceto Tangente e Mais próximo. Mais próximo tende a vencer quando você quer outra coisa; ligue Tangente quando precisar dela.

## Escolher seus snaps

1. Clique na pequena seta ao lado de {{ui:Snap}} na barra de status. A lista {{ui:Snaps de objeto}} abre.
2. Marque ou desmarque snaps. As alterações valem imediatamente.
3. Clique na seta de novo para fechar a lista.

O CadCraft lembra sua escolha, e as configurações de {{ui:Grade}}, {{ui:Orto}} e {{ui:Snap}}, neste navegador.

## Passos

1. Digite `REC` e pressione {{key:Enter}}.
2. Digite `0,0` e pressione {{key:Enter}}.
3. Digite `@4000,3000` e pressione {{key:Enter}}. Um retângulo aparece.
4. Clique em {{ui:Extensão}}.
5. Digite `L` e pressione {{key:Enter}}.
6. Mova a mira para o canto inferior esquerdo. O marcador mostra "Extremidade". Clique.
7. Mova até o canto superior direito até que "Extremidade" apareça. Clique.
8. Pressione {{key:Enter}} para terminar a linha.
9. Pressione {{key:Enter}} de novo para repetir {{cmd:LINE}}, e desenhe a outra diagonal do canto inferior direito até o canto superior esquerdo da mesma forma.
10. Digite `C` e pressione {{key:Enter}} para iniciar um círculo.
11. Mova a mira até onde as diagonais se cruzam. O marcador mostra "Interseção". Clique.
12. Digite `800` e pressione {{key:Enter}}.

Você deve ver um círculo centrado exatamente no cruzamento.

13. Digite `L` e pressione {{key:Enter}}.
14. Mova até o meio do lado esquerdo do retângulo, até que "Ponto médio" apareça. Clique.
15. Mova a mira sobre o círculo, no lado esquerdo dele. O marcador mostra "Perpendicular" ou "Quadrante"; aqui os dois são o mesmo ponto. Clique.
16. Pressione {{key:Enter}}.

A nova linha vai do meio do lado esquerdo e para exatamente no círculo.

## Pular um snap em um clique

Mantenha {{key:Shift}} pressionado enquanto clica. Os snaps de objeto são ignorados naquele clique, e o ponto cai exatamente onde está a mira (ou na direção do Orto, se o Orto estiver ligado).

## Orto

{{ui:Orto}} ({{key:F8}}) mantém o próximo ponto em linha reta, na horizontal ou na vertical, a partir do ponto base. Ele se aplica a cliques e à entrada de distância direta (um número simples digitado no prompt). Os snaps de objeto vencem o Orto: se um marcador de snap aparece, o clique vai para o snap.

## Rastreamento polar

{{ui:Polar}} ({{key:F10}}) é o Orto em mais ângulos. Enquanto um comando tem um ponto base (o último ponto de uma linha, o ponto base de um movimento), o ponteiro se alinha sempre que se aproxima de um raio a partir dele em um múltiplo do passo polar: uma linha pontilhada aparece, e um rótulo junto à mira mostra `Polar: 1200 < 30°`. Clique para usar esse ponto, ou digite uma distância: `1200` vai exatamente 1200 ao longo do raio.

O passo é de 90° até você alterá-lo: digite {{cmd:POLARANG}}, pressione {{key:Enter}}, e digite `30` (ou 45, 22.5, 15 …). Polar e Orto se excluem: ligar um desliga o outro.

## Rastreamento de snap de objeto

{{ui:Rastr.}} ({{key:F11}}) alinha o ponteiro com pontos de snap sobre os quais você parou, para que você possa escolher um ponto no mesmo nível de um canto e acima de outro, sem desenhar linhas auxiliares.

1. Ligue {{ui:Snap}} e {{ui:Rastr.}}, e inicie um comando que pede um ponto (`L`).
2. Pare o ponteiro sobre um ponto de snap, como um canto, por meio segundo, sem clicar. Uma pequena cruz o marca: ele é adquirido. Pare sobre ele de novo para soltá-lo.
3. Mova o ponteiro diretamente para longe dele, na horizontal ou na vertical. Uma linha pontilhada acompanha o ponteiro e o rótulo mostra `Rastreamento: 600 < 90°`. Clique, ou digite uma distância.
4. Adquira um segundo ponto, e mova até onde a vertical de um encontra a horizontal do outro: o ponteiro se encaixa nesse cruzamento (`Rastreamento: onde duas linhas se encontram`).

Com {{ui:Polar}} ligado também, os pontos adquiridos rastreiam em todos os ângulos polares. Até sete pontos são guardados, até o comando terminar. {{key:Shift}} desliga o rastreamento para um clique, como faz com os snaps.

Uma distância digitada enquanto o ponteiro está sobre uma linha de rastreamento segue essa linha a partir do ponto adquirido, e não a partir do último ponto: em {{cmd:LINE}}, pare sobre um canto, mova para cima a partir dele e digite `25` para começar a linha 25 acima do canto. Funciona da mesma forma para o primeiro ponto de um comando (o centro de um círculo, o início de uma parede) e para todos os pontos seguintes.

## Um ponto a uma distância de outro ponto (De)

Digite `FROM` (ou `FRO`) em qualquer prompt que peça um ponto para colocar o ponto a uma distância definida de um ponto que você escolher, como o centro de um círculo a 300 ao longo de uma linha a partir de onde duas linhas se cruzam:

1. Inicie o comando, por exemplo `C` para um círculo, e digite `FROM` em `Especifique o ponto central`.
2. Em `Ponto base (FROM)`, clique no ponto a partir do qual medir. Snaps funcionam aqui, e também as palavras de snap como `INT` ou `END`.
3. Em `Deslocamento a partir do ponto base`, digite `@300,0` (ou `300,0`: o deslocamento sempre conta a partir da base), `@300<45`, ou aponte na direção que quiser e digite `300`. Ao longo de uma linha, com {{ui:Polar}} ou {{ui:Rastr.}} ligados, a distância segue essa linha.

O comando continua como se você tivesse clicado naquele ponto. {{key:Enter}} em qualquer um dos passos descarta o De e pede o ponto de novo.

## Grade

{{ui:Grade}} ({{key:F7}}) mostra uma grade de linhas atrás do desenho, com linhas mais fortes a cada cinco linhas; o espaçamento muda conforme você amplia. É apenas um guia até você ligar {{ui:Snap de grade}} ({{key:F9}}): então os cliques caem no ponto de grade mais próximo, a menos que um snap de objeto pegue o ponto antes.

## Teclas de função no seu computador

{{key:F9}} é Snap de grade, {{key:F10}} é Polar e {{key:F11}} é Rastreamento.

:::mac
Em um Mac, F3, F7, F8 e F9 geralmente controlam o Mission Control e os recursos de mídia. Mantenha **fn** pressionado com a tecla, ou ative as teclas de função padrão, como descrito em [Teclas, mouse e trackpads](common:keys). Os botões da barra de status sempre funcionam.
:::

:::firefox
No Firefox, F7 também é a tecla de navegação com cursor. Se o Firefox perguntar se deve ativar a navegação com cursor, escolha **Não**. Use o botão {{ui:Grade}} se a pergunta continuar aparecendo.
:::

:::touch
Em uma tela sensível ao toque não existe passagem do ponteiro, então o marcador de snap só aparece onde o dedo toca. Aproxime o zoom para alvos pequenos, ou digite as coordenadas.
:::

## Erros comuns

- **O clique foi para o ponto errado.** Olhe o rótulo do marcador antes de clicar: Extremidade vence Ponto médio quando ambos estão próximos. Amplie, ou desmarque os snaps de que não precisa.
- **Nenhum marcador aparece.** {{ui:Snap}} está desligado, ou o snap que você quer está desmarcado, ou o objeto está em uma camada desligada ou congelada.
- **Os snaps pegam a coisa errada em um desenho cheio.** Amplie. A distância do snap é medida em pixels da tela, então ampliar a torna menor no desenho.
- **Esperar que Shift dê uma linha reta.** No CadCraft, Shift desliga os snaps para um clique. Use {{ui:Orto}} para linhas retas.
- **Esperar que os pontos caiam em pontos da grade.** Ligue {{ui:Snap de grade}} ({{key:F9}}), ou digite as coordenadas para números redondos.
