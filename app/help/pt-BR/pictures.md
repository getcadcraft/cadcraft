---
title: Imagens em um desenho
summary: Coloque uma imagem PNG, JPEG, BMP, GIF ou TIFF, recorte-a em um retângulo ou em um polígono, mostre as imagens que um DWG usa, e plote-as nítidas.
keywords: pastearea, parea, copiar área, área copiada, markupcraft, tamanho verdadeiro, tamanho real, sobreposição, ole, ole2frame, objeto incorporado, colar imagem, colar captura de tela, ctrl+v, imagem da área de transferência, captura de tela, imagem, imageattach, iat, imagem, imageclip, recortar, clip, png, jpeg, jpg, logotipo, foto, raster, imagedef, xref, plotar, pdf, resolução
from: d45e4b02
---

## O que você vai fazer

Um logotipo da empresa colocado em uma legenda, recortado na parte que você quer, e um PDF em que ele é impresso na sua própria resolução.

## Colocar uma imagem

1. Digite {{cmd:IMAGEATTACH}} (ou `IAT`) e pressione {{key:Enter}}. Escolha um arquivo PNG ou JPEG.
2. `Especifique o canto inferior esquerdo`: clique, ou digite um ponto.
3. `Especifique a largura`: a largura nas unidades do desenho. {{key:Enter}} mantém a largura oferecida: uma unidade por pixel, ou a largura que você deu a este arquivo da última vez (o prompt diz qual).
4. `Especifique o ângulo de rotação`: {{key:Enter}} para nenhum.

A imagem é um só objeto: selecione-a pelo seu quadro, e mova, copie, gire, escale ou apague-a como qualquer bloco.

:::note
O arquivo da imagem permanece com o desenho enquanto ele estiver aberto. Um DWG salvo nomeia o arquivo, como fazem outros programas; ele não guarda os pixels. Mantenha a imagem ao lado do desenho.
:::

## Colar uma captura de tela ou uma imagem copiada

1. Copie a imagem (uma captura de tela com {{pick:windows=tecla Windows+Shift+S|mac=Cmd+Ctrl+Shift+4|linux=sua ferramenta de captura de tela}},
   ou Copiar imagem em outro programa ou em um navegador).
2. Aponte para onde ela deve ir no desenho e pressione {{key:Mod+V}}.

O canto inferior esquerdo da imagem cai no ponteiro (ou no centro da vista), com 40 % da largura do que você vê; mova, escale e recorte-a como qualquer imagem. Seu nome é o do desenho com `-picture-1.png` (depois `-2`, …), e o histórico informa isso. {{ui:Editar}} › {{ui:Mais}} › {{ui:Colar uma imagem}} faz o mesmo pelo menu (o navegador pode perguntar antes).

Um DWG guarda apenas o nome do arquivo de uma imagem, então salvar o desenho também salva a imagem como arquivo próprio. Mantenha os dois na mesma pasta: o desenho mostra a imagem a partir dali. No navegador isso é um segundo download, e o histórico informa. Quando a área de transferência tem apenas objetos do CadCraft, {{key:Mod+V}} cola esses objetos, como antes.

## Colar uma área copiada no MarkupCraft

{{ui:Copiar área}} no MarkupCraft copia parte de uma folha como uma imagem que sabe o seu tamanho. O CadCraft a cola nesse tamanho.

1. No MarkupCraft, copie a área (um retângulo, um círculo ou uma forma livre; {{ui:Copiar como sobreposição}} se quiser ver o seu desenho através dela).
2. No CadCraft, pressione {{key:Mod+V}}, ou digite {{cmd:PASTEAREA}} (ou `PAREA`), ou escolha {{ui:Editar}} › {{ui:Mais}} › {{ui:Colar uma área copiada}}.
3. `Especifique o canto inferior esquerdo da área copiada`: clique, ou digite um ponto. Um quadro do tamanho da área segue o ponteiro.

Como ela cai:

- **A folha tinha uma escala de desenho:** em tamanho real, nas unidades do desenho (um detalhe 1:50 de uma escada de 2 m tem 2 m de comprimento em um desenho em metros, 78,74 em um desenho em polegadas). Nada mais é pedido.
- **A folha não tinha escala:** o CadCraft informa o tamanho dela no papel e pede uma escala: digite `100` para uma folha 1:100, pressione {{key:Enter}} para o tamanho do papel, ou digite `P`, clique em dois pontos na imagem colada e digite a distância real entre eles (como faz {{cmd:SCANSCALE}}). O canto inferior esquerdo permanece onde você o colocou.

Um desenho sem unidades usa milímetros, como uma base PDF. Uma sobreposição mantém o papel transparente e começa tão esmaecida quanto estava ao ser copiada; fora de um círculo ou de uma forma livre ela também é transparente. A área colada é uma imagem como qualquer outra: mova, gire, escale, recorte ou apague-a, e a colagem inteira é um só passo de desfazer. Salva como DWG, é uma IMAGE com seu esmaecimento e transparência.

{{key:Mod+V}} cola a área quando a imagem da área de transferência é a dessa área, ou quando a área foi copiada depois de qualquer coisa que você copiou no CadCraft (e nas últimas 6 horas). Caso contrário, cola como antes. {{cmd:PASTEAREA}} cola a última área copiada a qualquer momento.

## Mostrar as imagens que um DWG usa

Um DWG guarda apenas onde estavam as suas imagens no computador que o criou, então o CadCraft mostra cada uma como um quadro com o nome do arquivo até ter o arquivo.

Quando você abre um desenho assim, o CadCraft lista os arquivos de imagem que faltam pelo nome e pede por eles: {{ui:Escolher arquivos}} (vários de uma vez) ou {{ui:Escolher pasta}} que os contém (o CadCraft procura pelo nome do arquivo, também nas pastas dentro dela). {{ui:Agora não}} deixa os quadros; você pode pedir de novo a qualquer momento:

1. Digite {{cmd:IMAGE}} (ou `IM`). A linha de comando lista cada arquivo de imagem e se ele aparece.
2. Escolha `Files` ou `Folder`, depois escolha os arquivos. Um arquivo cujo nome contém o que o desenho nomeia também conta, porque exportações costumam acrescentar um prefixo de projeto.

Uma imagem em JPEG 2000, PCX, TGA, MrSID ou outro formato que o CadCraft não lê continua sendo um quadro, e a lista informa isso: salve-a como PNG ou JPEG com o mesmo nome e forneça esse arquivo ao CadCraft. No Studio, um arquivo de imagem ao lado do desenho, em uma pasta que você já deu ao Studio, é encontrado sozinho.

Em um PDF, SVG ou PNG, as imagens são impressas no lugar que ocupam na tela. Se o arquivo de uma imagem não puder ser lido como imagem, o PDF informa isso depois de criado.

## Recortar uma imagem

1. Digite {{cmd:IMAGECLIP}} (ou `ICL`) e selecione a imagem.
2. Escolha `R` e clique em dois cantos, ou `P` e clique nos pontos de um polígono, depois {{key:Enter}}. `D` remove o recorte.

## Ajustar uma imagem

Selecione uma ou mais imagens e digite {{cmd:IMAGEADJUST}} (ou `IAD`). Escolha **Brilho**, **Contraste**, **Esmaecimento**, **Saturação** ou **Matiz**, digite um valor e pressione Enter; pressione Enter em uma linha vazia para terminar.

| Configuração | Faixa | Sem alteração |
|---|---|---|
| Brilho | 0 a 100 | 50 |
| Contraste | 0 a 100 | 50 |
| Esmaecimento | 0 a 100 | 0 |
| Saturação | 0 a 200 % | 100 |
| Matiz | -180 a 180 graus | 0 |

Um valor fora da sua faixa é recusado com uma linha que diz a faixa; nada muda. **Redefinir** devolve uma configuração, ou **Todas**, à imagem como ela veio. Várias imagens são ajustadas juntas. Cada alteração é um passo de desfazer.

Brilho e contraste seguem a curva própria do CadCraft: outro programa pode mostrar os mesmos números um pouco mais claros ou mais escuros. Um DWG mantém brilho, contraste e esmaecimento nos campos próprios da imagem; saturação e matiz são mantidos como dados próprios do CadCraft, que outros programas ignoram. Um desenho sem ajustes é salvo como antes.

Com uma ou mais imagens selecionadas, o painel {{ui:Propriedades}} tem uma parte **Ajustar imagem**: cinco linhas, cada uma com um controle deslizante, um valor digitado e o seu próprio **Redefinir**, e **Redefinir tudo**. A imagem acompanha o controle deslizante enquanto você arrasta, e o arrasto inteiro é um passo de desfazer. Quando as imagens têm valores diferentes, a linha mostra **Misto** até você definir.

Uma imagem com ajuste é plotada em PDF como você a vê na tela (ela é armazenada de novo com as cores alteradas); uma imagem sem ajuste é plotada exatamente como antes. Uma imagem com ajuste mantém o ajuste quando é recortada, deixada transparente ou colada.

Não mantido em DXF: um DXF salva uma imagem apenas como seu quadro, com ou sem ajustes. Ainda não construído: ajustar o que uma viewport de folha mostra, curvas e níveis, nitidez. As bases PDF mantêm o seu próprio Esmaecimento e Contraste.

## Plotar imagens

As imagens entram no PDF como imagens, na sua própria resolução e sob as linhas. Na caixa de diálogo {{ui:Plotar}}, {{ui:Imagens}} pode limitá-las a 600, 300 ou 150 dpi para deixar o arquivo menor. Um JPEG entra como está.

## O que é salvo onde

| Formato | Imagens |
|---|---|
| DWG (todas as versões) | Como imagens (IMAGE), com o seu recorte |
| DXF | Como seus quadros, com o nome do arquivo; o salvamento informa isso |

## Objetos de outros programas (OLE)

Um desenho pode conter objetos que outro programa criou, como uma imagem de um programa de pintura ou um intervalo de uma planilha (objetos OLE). O CadCraft não os executa nem edita, e não consegue inserir novos. O que ele faz:

- **Na tela e no PDF**, um objeto OLE abre como um quadro no lugar que os seus dados indicam, em um DXF e em um DWG (também dentro de um bloco; arquivos do AutoCAD 2018 também). Se o objeto guardou uma imagem de si mesmo, essa imagem é desenhada dentro do quadro. Se a imagem for um metarquivo do Windows que desenha (o que objetos do Word, Excel e Visio costumam guardar), o CadCraft a desenha por conta própria: linhas, formas, preenchimentos, textos e os mapas de bits dentro dela, na tela, no PDF e no SVG. Recursos que ele não consegue desenhar (recorte, gradientes, pincéis com padrão) ficam de fora, e o histórico informa quantos. Um objeto sem imagem mostra um rótulo com o seu tipo, como "Planilha do Microsoft Excel (OLE)". Você pode mover, copiar e apagar o quadro como um bloco.
- **Salvar** com {{cmd:SAVEAS}} em um DWG ou DXF 2000 grava cada objeto de volta como objeto OLE com seus dados inalterados (o novo lugar do quadro é escrito nele). Um objeto cujos dados não dizem onde ele fica é mantido como está e não é mostrado. Digite {{cmd:OLELIST}} para ver quais são os objetos (tipo, tamanho, se cada um guardou uma imagem) e para colocar uma cópia de uma imagem onde você escolher: **Colocar** pede o número, o canto inferior esquerdo e a largura, e desenha um quadro com a imagem dentro. Essa cópia é um quadro que você pode mover ou apagar; o objeto em si permanece no desenho e ainda é gravado de volta quando você salva.
- Um objeto que veio de um DXF é salvo em um DWG apenas como seu quadro e rótulo; o histórico informa isso. Salve como DXF 2000 para manter o próprio objeto.
- Um metarquivo que contém apenas um mapa de bits mostra esse mapa de bits. Um metarquivo que não pode ser lido de modo algum, ou que não desenha nada que o CadCraft consiga mostrar, mantém o quadro e o rótulo.

## Erros comuns

| O que você vê | Por quê | Solução |
|---|---|---|
| Um quadro com um nome de arquivo | O CadCraft não tem o arquivo | {{cmd:IMAGE}}, depois escolha o arquivo |
| "Isto não é uma imagem" | O objeto escolhido não é uma imagem | Escolha o quadro da imagem |
