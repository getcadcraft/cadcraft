---
title: Configurar uma folha com legenda e viewports
summary: Crie uma folha (layout) com moldura e legenda, defina a escala da viewport, adicione uma segunda viewport para um detalhe e preencha a legenda.
keywords: editfade, esmaecer o restante, ocultar o restante, esmaecer outras viewports, refedit esmaecer, copiar layout, mover layout, reordenar guias de layout, renomear layout, excluir layout, duplicar folha, -layout, layout, folha, espaço de papel, viewport, mview, vpview, makeviewport, mkvp, criar viewport, retângulo, clique com o botão direito, legenda, escala, tamanho do papel, moldura, vports, escala de plotagem, mspace, pspace, espaço do modelo, entrar na viewport, clicar duas vezes na viewport
from: ad305048
---

## O que você vai fazer

Uma folha A3 com legenda, a planta inteira em uma viewport em 1:100, e uma segunda viewport mostrando um canto em 1:20.

## Modelo e folhas

Você desenha o edifício na guia {{ui:Modelo}}, em tamanho real: uma parede de 6 m tem 6000 unidades de comprimento em milímetros. Uma **folha** (um layout) é um pedaço de papel, medido em milímetros ou polegadas. Uma **viewport** é uma janela recortada na folha que mostra o modelo em uma escala.

## Antes de começar

1. Abra ou desenhe uma planta na guia {{ui:Modelo}}.
2. Pressione {{key:Esc}} para que nada fique selecionado.
3. Em {{ui:Configurações atuais}}, defina {{ui:Unidades}} para a unidade em que você desenhou, por exemplo {{ui:Milímetros}}.

As unidades importam: uma escala de viewport como 1:100 significa que um milímetro no papel mostra 100 milímetros reais, então o CadCraft precisa saber o que é uma unidade do desenho. Um desenho deixado como {{ui:Sem unidade}} é tomado como estando na unidade do papel (milímetros em papel ISO, polegadas em papel dos EUA).

## Criar a folha

1. Clique no botão {{ui:+}} à direita das guias sob o desenho, ou digite `LAYOUT` e pressione {{key:Enter}}, ou clique em {{ui:Nova folha}}.

Uma nova guia, `Layout1`, abre. Você deve ver uma folha sobre uma mesa mais escura: uma moldura, uma legenda no canto inferior direito e uma viewport acima dela mostrando o modelo inteiro na maior escala padrão que cabe. O histórico nomeia o papel: ISO A3 para desenhos métricos e sem unidade, Tabloide (ANSI B) para desenhos em polegadas ou pés.

2. Clique em {{ui:Extensão}} para ajustar a folha à tela.

## Escolher o papel

1. Pressione {{key:Esc}} para que nada fique selecionado. O cabeçalho do painel direito diz "Folha: Layout1".
2. Em {{ui:Nome}}, digite `A-101 Planta` e pressione {{key:Enter}}. A guia é renomeada.
3. Em {{ui:Papel}}, escolha um tamanho.
4. Em {{ui:Orientação}}, escolha {{ui:Paisagem}} ou {{ui:Retrato}}.

:::warning
Mudar o papel não move nem redimensiona o que já está na folha. Depois de mudá-lo, confira se a moldura, a legenda e a viewport ainda cabem, e mova-as ou redimensione-as com os grips. Trocar entre papel em milímetros e papel em polegadas mantém os números, então tudo muda de tamanho: a barra de status avisa.
:::

## Definir a escala da viewport

1. Clique na moldura da viewport (a sua borda). O cabeçalho do painel diz "Viewport".
2. Em {{ui:Escala}}, escolha `1:100`.

O modelo dentro da viewport é redesenhado em 1:100, centralizado onde estava. A lista oferece escalas métricas de 10:1 a 1:10000; desenhos em polegadas ou pés também recebem escalas arquitetônicas (1/4" = 1'-0" e similares) e escalas de engenharia (1" = 20' e similares). {{ui:Ajustar o modelo inteiro}} define uma escala exata e não padrão que cabe tudo.

3. Se a planta não estiver mais centralizada, altere {{ui:X}} e {{ui:Y}} em {{ui:Centro da vista (modelo)}} no painel direito: são o ponto do modelo mostrado no meio da viewport.

## Mostrar parte do modelo em uma viewport

1. Com a viewport selecionada, clique em {{ui:Escolher uma janela no modelo…}} no painel direito (ou digite `VPVIEW` e pressione {{key:Enter}}).
2. O CadCraft muda para a guia {{ui:Modelo}}. Clique em um canto da área a mostrar.
3. Clique no canto oposto.

Você volta à folha, e a viewport mostra essa área na maior escala padrão que cabe; o histórico diz qual. {{ui:Mostrar o modelo inteiro}} volta à planta inteira em uma escala padrão.

## Criar uma viewport a partir de um retângulo no modelo

Quando você sabe o que quer mostrar, comece pelo modelo.

1. Na guia {{ui:Modelo}}, desenhe um retângulo em volta da parte a mostrar (`REC`).
2. Clique com o botão direito no retângulo e escolha {{ui:Criar viewport}}, ou selecione-o e digite `MAKEVIEWPORT` (`MKVP`). Sem nada selecionado, o comando pede dois cantos em vez disso, ou `O` para escolher um objeto.
3. Digite o nome ou o número da folha, ou `New` para uma nova folha. Uma nova folha vem com a sua moldura e legenda e apenas esta viewport.
4. Digite a escala, por exemplo `1:50`. {{key:Enter}} escolhe a maior escala padrão em que o retângulo cabe na folha.
5. Em uma folha existente, clique onde deve ficar o centro da viewport, ou pressione {{key:Enter}} para centralizá-la. A viewport de uma nova folha é centralizada; mova-a com o seu grip.

A viewport tem exatamente o tamanho do retângulo nessa escala e mostra exatamente essa janela, então nada fora do retângulo aparece. Se ela for maior que a área de desenho da folha, o histórico informa isso: aumente a moldura ou escolha uma escala menor. Um desfazer remove a viewport (e uma nova folha). {{cmd:VPVIEW}} faz o inverso: aponta uma viewport que já está em uma folha.

## Adicionar uma segunda viewport para um detalhe

1. Abra espaço na folha: selecione a primeira viewport e arraste um grip de canto para torná-la menor.
2. Digite `MV` e pressione {{key:Enter}}, ou clique em {{ui:Viewport}} no grupo Folhas.
3. Clique em um canto da nova viewport na folha.
4. Clique no canto oposto.

A nova viewport mostra o modelo inteiro. O histórico diz a sua escala.

5. Clique na moldura da nova viewport.
6. Clique em {{ui:Escolher uma janela no modelo…}} e escolha uma pequena área em volta de um canto da planta.
7. Em {{ui:Escala}}, escolha `1:20`.

As molduras das viewports ficam na camada `Viewports`, que está configurada para não plotar, então as molduras aparecem na tela mas não no PDF.

## Preencher a legenda

A legenda é feita de linhas e textos comuns na camada `Legenda`. Ela começa com o nome do desenho, a escala da primeira viewport, a data de hoje e o número da folha.

1. Clique duas vezes no grande texto do título. Abre-se uma caixa de edição sobre ele.
2. Digite o título da folha.
3. Clique em {{ui:OK}}, ou pressione {{key:Mod+Enter}}.

Faça o mesmo para os outros campos. Use {{cmd:TEXT}} para escrever na célula vazia "DESENHADO POR". O texto ESCALA não se atualiza sozinho quando você altera a escala de uma viewport: edite-o à mão.

## Desenhar na folha

Qualquer coisa que você desenhe em uma guia de folha fica no papel, em unidades de papel: um texto de altura 3,5 tem 3,5 mm de altura em uma folha ISO. Notas, setas do norte e bordas de folha pertencem aqui.

Para alterar a própria planta, vá à guia {{ui:Modelo}}, ou trabalhe por uma viewport (próxima seção); toda viewport mostra a alteração.

## Trabalhar no modelo por meio de uma viewport

1. Clique duas vezes dentro de uma viewport, longe da sua moldura. Ou digite `MS` e pressione {{key:Enter}}: com uma só viewport na folha, ele entra direto; com várias, clique dentro da que quiser.

A moldura é desenhada mais grossa, o histórico diz que você está dentro, e a guia da folha permanece selecionada. Tudo o que você desenha ou altera agora está no modelo, em unidades do modelo, como na guia {{ui:Modelo}}: uma linha desenhada dentro de uma viewport em 1:100 está em milímetros reais. Camadas congeladas nesta viewport não podem ser escolhidas aqui.

2. Gire a roda ou arraste com o botão do meio para ampliar e deslocar o que a viewport mostra. A folha permanece onde está.
3. Clique duas vezes em qualquer lugar fora da moldura, ou digite `PS` e pressione {{key:Enter}}.

Você volta à folha. A viewport mantém a vista em que você a deixou; {{key:Mod+Z}} devolve a vista antiga em um passo. Clicar em qualquer guia sob o desenho também sai da viewport.

:::note
Uma viewport cuja exibição está bloqueada ({{ui:Exibição bloqueada}} em Propriedades) mantém a sua vista: dentro dela, deslocar e ampliar movem a folha inteira. Uma viewport desligada não pode ser aberta.
:::

### Esmaecer ou ocultar o restante da folha

Enquanto você está dentro de uma viewport, a legenda, as notas e as outras viewports podem ficar pálidas ou desaparecer, para que você veja apenas o que está trabalhando. A barra no topo diz que você está trabalhando dentro e tem três botões: {{ui:Mostrar}} (como sempre foi), {{ui:Esmaecer}} e {{ui:Ocultar}}. Use as setas para se mover entre eles. Sua própria viewport e o papel permanecem.

Digite {{cmd:EDITFADE}} para ver o estado, ou {{cmd:EDITFADE}} `80` para esmaecer o restante em 80 por cento (5 a 90). Configurações › CadCraft › {{ui:O restante enquanto se trabalha dentro}} define a mesma escolha e a quantidade, e {{ui:Redefinir}} devolve os padrões. A escolha é mantida para você, não salva no desenho.

A mesma escolha vale quando você edita um bloco onde ele está ({{cmd:REFEDIT}}). Com {{ui:Ocultar}}, objetos fora do bloco não são desenhados e não podem ser encaixados. Plotagens, exportações de PDF e de imagem e miniaturas nunca são esmaecidas ou ocultadas.

## Rotular uma vista com o seu nome

Um título de vista sob uma viewport pode mostrar o nome da vista da viewport e acompanhá-lo:

1. Dê um nome à vista: selecione a moldura da viewport e preencha {{ui:Nome da vista}} em Propriedades — ou salve a vista na guia {{ui:Modelo}} com {{cmd:NAMEDVIEW}} e, com a viewport selecionada, digite `VPVIEW`, `V` e o nome da vista: a viewport mostra essa vista e adota o seu nome.
2. Digite `VIEWLABEL` (`VL`) e pressione {{key:Enter}}, depois clique onde o rótulo deve ficar ({{key:Enter}} o coloca sob o canto inferior esquerdo da viewport).

Quando o nome da vista muda, o rótulo muda com ele, no mesmo passo de desfazer.

## Congelar uma camada em uma viewport

Para ocultar uma camada em uma viewport mas não nas outras (mobiliário em um detalhe, por exemplo):

1. Selecione a moldura da viewport, ou trabalhe dentro dela (clique duplo).

O painel {{ui:Camadas}} ganha mais um botão em cada linha, e uma linha acima da lista diz isso.

2. Clique nesse botão na linha da camada.

A camada desaparece apenas daquela viewport. Clique de novo para descongelá-la; {{key:Mod+Z}} desfaz qualquer uma das duas. Para várias camadas ou viewports de uma vez, digite `VPLAYER`: `F` (Congelar) ou `T` (Descongelar), os nomes das camadas (`A-*` pega toda camada que começa com A-), depois `C` (Atual), `A` (Todas) ou `S` (Selecionar). `VPLAYER` `V` (Vpvisdflt) escolhe as camadas com que novas viewports começam congeladas.

## Mais folhas

Cada {{ui:+}} adiciona outra folha (`Layout2`, `Layout3` …) com o próximo número de folha.

## Copiar, renomear, excluir ou mover uma folha

Clique com o botão direito na guia de uma folha sob o desenho. O menu tem:

- {{ui:Copiar esta folha}}: uma duplicata com a sua legenda, viewports (escala, vista e camadas congeladas), notas e papel, colocada logo após a original e aberta. Ela se chama `Nome (2)`; renomeie-a em seguida.
- {{ui:Renomear}}: a guia vira uma caixa. Digite o novo nome e pressione {{key:Enter}} ({{key:Esc}} mantém o antigo). Um nome não pode ser vazio, `Modelo`, nem o de outra folha.
- {{ui:Excluir esta folha}}: ela vai embora sem perguntar; {{key:Mod+Z}} a traz de volta.
- {{ui:Mover para o início}}, {{ui:Mover para a esquerda}}, {{ui:Mover para a direita}}, {{ui:Mover para o fim}}: alteram a ordem das guias.

Você também pode arrastar uma guia para um novo lugar: uma barra mostra de que lado da outra guia ela vai cair. A ordem das guias é a ordem em que {{cmd:PUBLISH}} coloca as folhas no PDF.

Pela linha de comando, digite `-LAYOUT` e pressione {{key:Enter}}, depois escolha uma opção: `New`, `Copy`, `Delete`, `Rename`, `Move` (para um número de posição, ou `Start` ou `End`), `Set` (abre uma folha pelo nome) ou `?` (lista as folhas). `LAYOUT` sozinho ainda apenas cria uma nova folha. Você também pode renomear a folha aberta, ou excluí-la, no painel direito depois de pressionar {{key:Esc}}: {{ui:Nome}} e {{ui:Excluir esta folha}}.

Plote uma folha com {{ui:Plotar esta folha}} ou {{key:Mod+P}}; veja [Plotar em PDF](topic:plot-pdf).

## Erros comuns

- **A viewport não mostra nada.** O modelo está vazio, ou a vista está apontada para outro lugar. Selecione a moldura e clique em {{ui:Mostrar o modelo inteiro}}.
- **A lista de escalas mostra apenas razões e nenhuma escala em pés e polegadas.** Defina {{ui:Unidades}} como {{ui:Polegadas}} ou {{ui:Pés}} na guia {{ui:Modelo}}.
- **1:100 parece dez vezes maior ou menor.** As unidades do desenho estão erradas. Defina {{ui:Unidades}} para o que uma unidade realmente é.
- **Clicar na planta dentro da viewport não seleciona nada.** Em uma folha você seleciona os objetos da própria folha. Clique duas vezes dentro da viewport primeiro para trabalhar na planta por meio dela.
- **Cliques fora da viewport não fazem nada.** Você está dentro de uma viewport: clique duas vezes fora dela, ou digite `PS`, para trabalhar na folha de novo.
- **"As viewports ficam em um layout. Abra uma guia de layout (ou crie uma com LAYOUT) primeiro."** {{cmd:MVIEW}} só funciona em uma guia de folha.
