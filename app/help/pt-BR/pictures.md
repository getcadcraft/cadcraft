---
title: Imagens em um desenho
summary: Insira uma imagem PNG, JPEG, BMP, GIF ou TIFF, recorte-a em um retângulo ou polígono, mostre as imagens que um DWG usa e plote-as nítidas.
keywords: pastearea, parea, copiar área, área copiada, markupcraft, tamanho real, tamanho natural, sobreposição, ole, ole2frame, objeto incorporado, colar imagem, colar captura de tela, ctrl+v, imagem da área de transferência, captura de tela, imagem, imageattach, iat, imageclip, clip, png, jpeg, jpg, logotipo, foto, raster, imagedef, xref, plotar, pdf, resolução
from: 8563cc09
---

## O que você vai fazer

Um logotipo da empresa colocado em uma legenda, recortado na parte que você quer, e um PDF em que ele é impresso na própria resolução.

## Inserir uma imagem

1. Digite {{cmd:IMAGEATTACH}} (ou `IAT`) e pressione {{key:Enter}}. Escolha um arquivo PNG ou JPEG.
2. `Especifique o canto inferior esquerdo`: clique, ou digite um ponto.
3. `Especifique a largura`: a largura em unidades do desenho. {{key:Enter}} mantém a largura sugerida: uma unidade por pixel, ou a largura que você deu a este arquivo da última vez (o prompt informa qual).
4. `Especifique o ângulo de rotação`: {{key:Enter}} para nenhum.

A imagem é um único objeto: selecione-a pela moldura e mova, copie, gire, escale ou apague-a como qualquer bloco.

:::note
O arquivo da imagem permanece com o desenho enquanto ele estiver aberto. Um DWG salvo informa o nome do arquivo, como fazem outros programas; ele não guarda os pixels. Mantenha a imagem ao lado do desenho.
:::

## Colar uma captura de tela ou uma imagem copiada

1. Copie a imagem (uma captura de tela com {{pick:windows=Tecla Windows+Shift+S|mac=Cmd+Ctrl+Shift+4|linux=sua ferramenta de captura de tela}},
   ou Copiar imagem em outro programa ou em um navegador).
2. Aponte para o lugar do desenho em que ela deve ficar e pressione {{key:Mod+V}}.

O canto inferior esquerdo da imagem cai no ponteiro (ou no meio da vista), com 40 % da largura do que você vê; mova, escale e recorte-a como qualquer imagem. O nome dela é o do desenho com `-picture-1.png` (depois `-2`, …), e o histórico informa isso. {{ui:Editar}} › {{ui:Mais}} › {{ui:Colar uma imagem}} faz o mesmo pelo menu (o navegador pode perguntar antes).

Um DWG guarda apenas o nome do arquivo de uma imagem, então salvar o desenho também salva a imagem como arquivo próprio. Mantenha os dois na mesma pasta: o desenho mostra a imagem a partir dali. No navegador, isso é um segundo download, e o histórico informa. Com apenas objetos do CadCraft na área de transferência, {{key:Mod+V}} cola esses objetos, como antes.

## Colar uma área copiada no MarkupCraft

{{ui:Copiar área}} no MarkupCraft copia parte de uma folha como uma imagem que sabe o próprio tamanho. O CadCraft a cola nesse tamanho.

1. No MarkupCraft, copie a área (um retângulo, um círculo ou uma forma livre; {{ui:Copiar como sobreposição}} se quiser ver seu desenho através dela).
2. No CadCraft, pressione {{key:Mod+V}}, ou digite {{cmd:PASTEAREA}} (ou `PAREA`), ou escolha {{ui:Editar}} › {{ui:Mais}} › {{ui:Colar uma área copiada}}.
3. `Especifique o canto inferior esquerdo da área copiada`: clique, ou digite um ponto. Um quadro do tamanho da área acompanha o ponteiro.

Como ela fica ao ser colada:

- **A folha tinha escala de desenho:** em tamanho real, nas unidades do desenho (um detalhe 1:50 de uma escada de 2 m fica com 2 m de comprimento em um desenho em metros, 78.74 em um desenho em polegadas). Nada mais é perguntado.
- **A folha não tinha escala:** o CadCraft informa o tamanho dela no papel e pede uma escala: digite `100` para uma folha 1:100, pressione {{key:Enter}} para o tamanho do papel, ou digite `P`, clique em dois pontos sobre a imagem colada e digite a distância real entre eles (como faz {{cmd:SCANSCALE}}). O canto inferior esquerdo permanece onde você o colocou.

Um desenho sem unidades usa milímetros, como faz uma sobreposição de PDF. Uma sobreposição mantém seu papel transparente e começa com o mesmo esmaecimento que tinha ao ser copiada; fora de um círculo ou de uma forma livre, ela também é transparente. A área colada é uma imagem como qualquer outra: mova, gire, escale, recorte ou apague-a, e a colagem inteira é um passo de desfazer. Salva como DWG, ela é uma IMAGE com seu esmaecimento e sua transparência.

{{key:Mod+V}} cola a área quando a imagem na área de transferência é a da área, ou quando a área foi copiada depois de qualquer coisa que você copiou no CadCraft (e nas últimas 6 horas). Caso contrário, cola como antes. {{cmd:PASTEAREA}} cola a última área copiada a qualquer momento.

## Mostrar as imagens que um DWG usa

Um DWG guarda apenas onde suas imagens estavam no computador que o criou, então o CadCraft mostra cada uma como um quadro com o nome do arquivo até ter o arquivo.

Quando você abre um desenho assim, o CadCraft lista pelo nome os arquivos de imagem ausentes e pede por eles: {{ui:Escolher arquivos}} (vários de uma vez) ou {{ui:Escolher pasta}} que os contenha (o CadCraft procura pelo nome do arquivo, também nas pastas dentro dela). {{ui:Agora não}} deixa os quadros; você pode pedir de novo a qualquer momento:

1. Digite {{cmd:IMAGE}} (ou `IM`). A linha de comando lista cada arquivo de imagem e se ele está sendo exibido.
2. Escolha `Arquivos` ou `Pasta`, e então escolha-os. Um arquivo cujo nome contém o que o desenho informa também conta, porque exportações costumam acrescentar um prefixo de projeto.

Uma imagem em JPEG 2000, PCX, TGA, MrSID ou outro formato que o CadCraft não lê continua como quadro, e a lista informa isso: salve-a como PNG ou JPEG com o mesmo nome e dê ao CadCraft esse arquivo. No Studio, um arquivo de imagem ao lado do desenho, em uma pasta que você já deu ao Studio, é encontrado sozinho.

Em um PDF, SVG ou PNG, as imagens são impressas no lugar que têm na tela. Se o arquivo de uma imagem não puder ser lido como imagem, o PDF informa isso depois de criado.

## Recortar uma imagem

1. Digite {{cmd:IMAGECLIP}} (ou `ICL`) e selecione a imagem.
2. Escolha `R` e clique em dois cantos, ou `P` e clique nos pontos de um polígono, depois {{key:Enter}}. `D` remove o recorte.

## Plotar imagens

As imagens entram no PDF como imagens, na própria resolução, sob as linhas. Na caixa {{ui:Plotar}}, {{ui:Imagens}} pode limitá-las a 600, 300 ou 150 dpi para deixar o arquivo menor. Um JPEG entra como está.

## O que é salvo onde

| Formato | Imagens |
|---|---|
| DWG (todas as versões) | Como imagens (IMAGE), com seu recorte |
| DXF | Como os quadros com o nome do arquivo; o salvamento informa isso |

## Objetos de outros programas (OLE)

Um desenho pode conter objetos feitos por outro programa, como uma imagem de um programa de pintura ou um intervalo de uma planilha (objetos OLE). O CadCraft não executa nem edita esses objetos, e não consegue inserir novos. O que ele faz:

- **Em um DXF**, um objeto OLE abre como um quadro. Se o objeto guardou uma imagem de si mesmo e essa imagem for um bitmap, a imagem é desenhada dentro do quadro; caso contrário, o quadro traz um rótulo com o tipo do objeto, como "Planilha do Microsoft Excel (OLE)". Você pode mover, copiar e apagar o quadro como um bloco. {{cmd:SAVEAS}} para DXF 2000 o grava de novo como objeto OLE, com seus dados inalterados.
- **Em um DWG**, os objetos são mantidos e gravados de volta quando você salva como DWG, byte por byte, mas **não são mostrados**: um DWG guarda a posição de um objeto dentro dos próprios dados, e o CadCraft ainda não os lê. O histórico informa quantos foram mantidos. Digite {{cmd:OLELIST}} para ver quais são (tipo, tamanho, se cada um guardou uma imagem) e colocar uma cópia de uma imagem onde você escolher: **Colocar** pede o número, o canto inferior esquerdo e a largura, e desenha um quadro com a imagem dentro. Essa cópia é um quadro que você pode mover ou apagar; o objeto em si permanece no desenho e continua sendo gravado de volta quando você salva.
- Um objeto que veio de um DXF é salvo em um DWG apenas como quadro e rótulo; o histórico informa isso. Salve como DXF 2000 para manter o próprio objeto.
- Imagens que são metarquivos (o que muitos programas salvam) não são desenhadas: o quadro e o rótulo aparecem no lugar.

## Erros comuns

| Você vê | Por quê | Solução |
|---|---|---|
| Um quadro com um nome de arquivo | O CadCraft não tem o arquivo | {{cmd:IMAGE}}, depois escolha o arquivo |
| "Isso não é uma imagem" | O objeto escolhido não é uma imagem | Escolha o quadro da imagem |
