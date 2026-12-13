---
title: Mouse, trackpad e toque
summary: Como ampliar, deslocar, clicar com o botão direito e escolher no CadCraft com um mouse de roda, um trackpad de Mac ou PC, ou uma tela sensível ao toque, e o que muda entre navegadores.
keywords: trackpad, touchpad, magic mouse, toque, tablet, ipad, deslocar, zoom, pinça, clique com o botão direito, dois dedos, botão do meio, navegador, chrome, firefox, safari, edge
from: deb90d6e
---

O CadCraft é feito para um mouse com roda. Tudo também funciona com um trackpad, com alguns hábitos a aprender. Telas sensíveis ao toque funcionam para escolher, com limites.

## Mouse com roda

- **Zoom:** gire a roda. O desenho amplia ou reduz em torno da mira, então aponte para o que quer ver.
- **Deslocar:** segure a roda pressionada e arraste, ou arraste com o botão direito.
- **Zoom para tudo:** clique duas vezes na roda, ou clique em {{ui:Extensão}}.
- **Voltar à vista anterior:** clique em {{ui:Anterior}} no grupo Vista, ou digite `Z`, {{key:Enter}}, `P`, {{key:Enter}}. Uma sequência de passos da roda conta como uma vista, então um {{ui:Anterior}} desfaz tudo. Guarde as vistas para as quais você volta com {{cmd:NAMEDVIEW}} (`NV`).
- **Enter:** clique com o botão direito. Em **Configurações**, **Botão direito no desenho** faz ele abrir um menu de atalho, como o do AutoCAD: sempre (**Menu**) ou só quando o botão fica pressionado um quarto de segundo (**Rápido: Enter; segurando: menu**). O menu traz as opções do comando em andamento, as edições do que está selecionado (também as de um bloco ou de um texto), ou Desfazer, Zoom e Colar quando nada está. O [menu de marcação](topic:marking-menu) opcional não muda isso: ele abre com {{key:Alt+M}} ou com o comando {{cmd:MARKMENU}}.

### A roda desloca em vez de ampliar

Alguns mouses rolam de forma suave: a roda envia muitos passos pequenos, como dois dedos em um trackpad. Isso é comum em um Mac, com um mouse cujo próprio software tem uma configuração de rolagem suave, e com um mouse que tem uma superfície de toque no lugar da roda. O CadCraft não consegue distinguir essa roda de um trackpad, então a roda move o desenho para cima e para baixo e não amplia.

Para fazê-la ampliar:

1. Abra {{ui:Configurações}} ({{key:Mod+,}}).
2. Em {{ui:Global}}, abra {{ui:Dispositivos de entrada}}.
3. No cartão {{ui:Trackpad}}, defina {{ui:Rolagem com dois dedos}} como {{ui:Zoom}}.
4. Se a roda agora ampliar no sentido errado, marque {{ui:Inverter o sentido}} no mesmo cartão.

A configuração vale para todos os aplicativos. A rolagem com dois dedos de um trackpad então também amplia; uma pinça continua ampliando como antes. Você também pode desligar a rolagem suave no próprio software do mouse, e a roda volta a ampliar em passos.

Segurar a roda pressionada e arrastar desloca com qualquer uma das configurações. Se não deslocar, verifique no próprio software do mouse se o botão da roda está definido como clique do meio.

## Trackpad

:::mac
- **Deslocar:** mova dois dedos sobre o trackpad, em qualquer direção: o desenho acompanha os seus dedos. Você também pode arrastar com um clique de dois dedos mantido (um arrasto com o botão direito).
- **Zoom:** faça uma pinça com dois dedos. O zoom segue a mira.
- **Clique com o botão direito (Enter):** clique com dois dedos. Ative "Clique secundário" em **Ajustes do Sistema**, depois **Trackpad**, se não fizer nada. O Control-clique pode contar como um clique comum no CadCraft em vez de um clique com o botão direito, então use o clique de dois dedos.
- **Zoom para uma área:** clique em {{ui:Janela}} no grupo Vista e clique em dois cantos.
:::

:::windows linux
- **Deslocar:** mova dois dedos sobre o touchpad, em qualquer direção: o desenho acompanha os seus dedos. Você também pode arrastar com o botão direito pressionado.
- **Zoom:** faça uma pinça com dois dedos. O zoom segue a mira.
- **Clique com o botão direito (Enter):** clique com dois dedos, ou clique no canto inferior direito do touchpad, conforme as configurações do seu touchpad.
- **Zoom para uma área:** clique em {{ui:Janela}} no grupo Vista e clique em dois cantos.
:::

Segurar {{key:Space}} e arrastar **não** desloca no CadCraft: {{key:Space}} é Enter.

Uma roda de mouse ainda amplia, um passo por vez. Um touchpad que envia sua rolagem em passos inteiros, como uma roda faz, amplia com uma rolagem de dois dedos em vez de deslocar: reduza, aponte para a área que você quer e amplie de novo. A guia 3D mantém os seus próprios movimentos de trackpad (veja [Modelar em 3D](topic:3d-solids#look-around)).

## Telas sensíveis ao toque e tablets

O CadCraft lê um dedo como um clique do mouse:

- Um toque escolhe um ponto ou um objeto, ou seleciona.
- Arrastar um dedo sobre um espaço vazio desenha um laço (movendo primeiro para a direita, uma janela; primeiro para a esquerda, um cruzamento; veja [Seleção por laço](topic:lasso-selection)).
- Em {{cmd:TRIM}} e {{cmd:EXTEND}}, arrastar um dedo por peças as apara ou estende todas.
- Arrastar o grip de um objeto selecionado move o grip (grips e a caixa de escolha são maiores para um dedo).
- **Pinça** com dois dedos para ampliar em torno do ponto entre eles; mover dois dedos juntos para **deslocar**. Um segundo dedo cancela o que o primeiro começou, então uma pinça nunca deixa marca.
- Um **toque longo** (manter parado por cerca de meio segundo) é um clique com o botão direito: {{key:Enter}}. Ele encerra um comando, finaliza uma seleção ou repete o último comando.

Abaixo da linha de comando aparece uma **linha de teclas**: {{ui:Esc}}, Desfazer, Refazer, os caracteres que um teclado de tablet esconde (`@` `,` `<` `'` `"` `-`), {{ui:Encaixe}}, {{ui:Orto}}, um botão de teclado e um grande {{ui:Enter}}. Toque no botão do teclado (ou na linha de comando) para digitar um comando ou um número.

Não existe passar o mouse por cima, então os marcadores de encaixe só aparecem onde o seu dedo está.

:::touch
Você está usando uma tela sensível ao toque. Para qualquer coisa além de uma olhada rápida, um teclado e um mouse ou trackpad conectados tornam o CadCraft muito mais fácil de usar.
:::

## Navegadores

O CadCraft funciona do mesmo jeito no Chrome, Edge, Firefox e Safari, em Mac, Windows e Linux. As diferenças são pequenas:

| Assunto | O que saber |
|---|---|
| Abrir um DWG | Desenhos grandes levam alguns segundos para ler em qualquer navegador; a linha de status mostra "Lendo …" enquanto isso |
| Downloads | Cada navegador decide para onde vão os downloads e se pergunta antes; veja [Navegadores e computadores](common:browsers) |
| Abrir para imprimir | Abre o PDF em uma nova guia. Se o navegador bloquear pop-ups, o CadCraft baixa o PDF no lugar |
| F7 | O Firefox pode oferecer a navegação com cursor; escolha Não |
| Sair com alterações não salvas | Todo navegador mostra a sua própria pergunta "Sair do site?", que o CadCraft não consegue alterar |

:::safari
No Safari, um PDF aberto com {{ui:Abrir para imprimir}} pode aparecer na guia sem imprimir: use **Arquivo** e depois **Imprimir**.
:::

:::firefox
O Firefox pode perguntar o que fazer com cada download. Escolha salvar o arquivo, ou altere isso uma vez nas configurações do Firefox, em Downloads.
:::
