---
title: Plotar em PDF
summary: Gere um PDF de uma folha em tamanho real, ou do modelo em uma escala ou ajustado ao papel, imprima pelo navegador ou pelo Studio, ou salve como PNG ou SVG.
keywords: pagesetup, psetup, estilo nomeado, stb, gerenciador de configuração de página, plot, imprimir, impressora, cópias, png, svg, imagem, pdf, publicar, exportpdf, papel, escala, monocromático, escala de cinza, preto e branco, espessura de linha, caneta, configuração de página, janela de plotagem, estilo de plotagem, tabela de estilos de plotagem, ctb, cor dependente, retícula, plotstyles, stylesmanager
from: 8ced7bc5
---

## O que você vai fazer

Um PDF de uma folha em tamanho real, depois um PDF rápido do modelo em 1:100, e uma impressão.

O PDF é gerado dentro do seu navegador; nada é enviado. É um PDF vetorial: as linhas ficam nítidas em qualquer zoom, e o texto pode ser pesquisado.

## Plotar uma folha

1. Clique na guia da folha abaixo do desenho.
2. Pressione {{key:Mod+P}}, clique em {{ui:Plotar}}, ou digite `PLOT` e pressione {{key:Enter}}.

A caixa {{ui:Plotar em PDF}} abre. Ela informa qual folha será plotada e em qual papel, "em tamanho real … como você vê". A prévia à direita mostra a folha.

3. Em {{ui:Estilo de plotagem}}, escolha {{ui:Monocromático (preto)}} para linhas pretas, {{ui:Colorido (como desenhado)}} para manter as cores, {{ui:Escala de cinza}}, ou uma tabela sua (veja [Tabelas de estilos de plotagem](topic:plot-pdf#plot-style-tables)). A folha mantém essa escolha: ela é salva com o desenho.
4. Em {{ui:Espessura de linha}}, escolha uma largura de caneta de 0,13 mm a 0,70 mm. As linhas com a espessura padrão são impressas nessa largura; as linhas com espessura própria (da camada ou do objeto, ou a caneta da cor na tabela) são impressas nessa espessura.
5. Clique em {{ui:Baixar PDF}}.

O navegador baixa um PDF com o nome do desenho e da folha, por exemplo `Desenho1-A-101 Planta.pdf`. O histórico informa o tamanho em bytes e o tamanho do papel em milímetros.

Uma folha é sempre plotada em 1:1 no próprio papel. Para alterar o papel, altere-o na própria folha (veja [Configurar uma folha](topic:sheets-and-viewports)). Camadas configuradas para não plotar são deixadas de fora, e as molduras das viewports também.

## Todas as folhas em um PDF

Com duas ou mais folhas, a caixa {{ui:Plotar em PDF}} tem {{ui:Todas as folhas em um PDF}}; ou digite {{cmd:PUBLISH}}. {{key:Enter}} pega todas as folhas; `S` (Algumas) pede os nomes delas, separados por vírgulas. Um PDF é baixado com uma página por folha, na ordem das guias, cada uma no próprio tamanho de papel, e um marcador por folha com o nome dela. Cada folha é plotada com a própria tabela de estilos de plotagem; uma folha sem nenhuma escolhida usa a que você escolheu por último na caixa, e a espessura de caneta que você escolheu por último.

## O que o PDF carrega

Um PDF plotado é mais que linhas:

- **O texto é texto.** Cada texto é escrito como texto real, então você pode pesquisá-lo e copiá-lo. Quando um estilo de texto nomeia uma fonte que é um arquivo TrueType (por exemplo `arial.ttf`) e o computador consegue fornecê-lo, o texto é escrito nessa fonte e o PDF carrega uma pequena cópia dela, com apenas as letras usadas. O histórico informa quais fontes foram incorporadas. Em um navegador, na primeira vez que um estilo de texto nomeia uma fonte que o CadCraft não traz consigo, o navegador pode perguntar se o CadCraft pode ver as fontes do seu computador; se você disser não, esse texto é impresso na fonte padrão. No CadCraft Studio não há pergunta: ele lê as fontes TrueType instaladas no seu computador (as pastas de fontes do sistema e a sua pasta de fontes, e nada além delas), então um estilo de texto que nomeia Arial, Segoe UI ou qualquer outra fonte TrueType instalada é incorporado. Uma fonte que o computador não tem, uma fonte OpenType com contornos PostScript, e uma fonte cuja licença não permite incorporação não são incorporadas: esse texto é impresso na fonte padrão, e o histórico informa a fonte e o estilo de texto.
- **Camadas.** Quando a plotagem usa duas ou mais camadas do desenho, cada uma é uma camada no PDF (um desenho que usa uma única camada não tem o que alternar, então não recebe nenhuma). No painel de camadas de um leitor de PDF, desligue uma camada para ocultá-la e ligue-a para trazê-la de volta. Camadas configuradas para não plotar não estão no arquivo. O histórico informa quantas camadas o PDF tem.
- **Blocos repetidos são escritos uma vez.** Quando um bloco é colocado muitas vezes, o PDF guarda um único desenho dele e o coloca de novo cada vez, então o arquivo é menor e abre mais rápido. Um bloco que é esticado de forma desigual, contém preenchimentos ou hachuras, ou contém texto e é espelhado é desenhado por completo, como antes; o mesmo vale para os valores de atributo, que diferem de bloco para bloco. O histórico informa quantas inserções foram compartilhadas.

## Plotar o modelo

1. Clique na guia {{ui:Modelo}}.
2. Pressione {{key:Mod+P}}.

A caixa diz que plota o modelo em uma folha de papel, e mostra mais configurações:

3. Em {{ui:Área}}, escolha o que plotar:
   - {{ui:Tudo (extensão)}}: o desenho inteiro.
   - {{ui:O que está na tela}}: a área que você vê no desenho agora.
   - {{ui:Uma janela…}}: depois clique em {{ui:Selecionar}}, clique em dois cantos no desenho, e a caixa volta.
4. Em {{ui:Papel}}, escolha um tamanho: ISO A4 a A0, Letter, Legal, Tabloid e ANSI C e D, ou ARCH C, D e E.
5. Em {{ui:Orientação}}, escolha {{ui:Paisagem}} ou {{ui:Retrato}}.
6. Em {{ui:Escala}}, escolha {{ui:Ajustar ao papel}} ou uma escala como `1:100`.

Sob as configurações, uma linha informa a escala e o tamanho que a área ocupa no papel. Se ela for maior que o papel, o aviso diz isso: as bordas são cortadas. Escolha uma escala menor, um papel maior, ou {{ui:Ajustar ao papel}}.

7. Clique em {{ui:Baixar PDF}}.

Uma plotagem do modelo deixa uma margem de 5 mm em volta da borda, porque a maioria das impressoras não consegue imprimir até a borda. {{ui:Ajustar ao papel}} gera uma escala quebrada (o histórico e a linha de informação dizem "(ajustado)"); escolha uma escala padrão quando o desenho precisar medir de forma exata.

:::note
As escalas são lidas em unidades reais. Para que 1:100 esteja certo, defina {{ui:Unidades}} em {{ui:Configurações atuais}} como o que vale uma unidade do desenho. Um desenho sem unidade é considerado em milímetros.
:::

### Desenhou em polegadas e a plotagem saiu minúscula

Um retângulo de 36 × 24 em papel ARCH D em 1:1 deveria preencher a folha, mas a caixa diz "A área fica com 36 × 24 mm". Os números no desenho não dizem se são milímetros ou polegadas: quem diz é a configuração de {{ui:Unidades}} do desenho, e um desenho com {{ui:Milímetros}} ou {{ui:Sem unidade}} é plotado em milímetros, qualquer que seja o papel escolhido. Mostrar comprimentos como `3'-0"` (o formato de comprimento {{ui:Arquitetônico}}) altera apenas a forma como são escritos; não altera as unidades.

1. Clique na guia {{ui:Modelo}} e pressione {{key:Esc}} para que nada esteja selecionado.
2. Em {{ui:Configurações atuais}}, defina {{ui:Unidades}} como {{ui:Polegadas}} (ou {{ui:Pés}} se uma unidade for um pé).
3. Abra {{ui:Plotar em PDF}} de novo: com {{ui:Escala}} 1:1 a área agora fica com 914.4 × 609.6 mm (36 × 24 pol) e preenche a folha ARCH D. A caixa dá o tamanho em milímetros; 25.4 mm é 1 polegada.

Definir {{ui:Unidades}} não altera nenhuma geometria. A caixa também informa quando a área é uma pequena parte do papel, e nomeia as unidades que lê.

## Tabelas de estilos de plotagem

Uma tabela de estilos de plotagem diz como cada uma das 255 cores padrão de desenho é impressa, do mesmo modo que uma tabela de estilos de plotagem dependente de cor (CTB) faz em outros programas CAD. Três são internas:

| Tabela | Imprime |
|---|---|
| {{ui:Colorido (como desenhado)}} | Cada objeto na própria cor. |
| {{ui:Monocromático (preto)}} | Todas as cores em preto: a escolha usual para desenhos. |
| {{ui:Escala de cinza}} | Cada cor no seu cinza, para que as cores fiquem separadas em uma impressora preto e branco. |

Para criar a sua, por exemplo linhas vermelhas grossas e o restante preto e fino:

1. Na caixa {{ui:Plotar em PDF}}, clique em {{ui:Editar tabelas…}} (ou digite {{cmd:PLOTSTYLES}}).
2. Clique em {{ui:Nova}}, e digite um nome como `escritorio` em {{ui:Nome}}. Para começar de uma tabela interna, escolha-a em {{ui:Tabela}} e clique em {{ui:Copiar}}.
3. Clique em uma cor na grade. {{key:Shift}}+clique seleciona um intervalo de cores, {{key:Mod}}+clique acrescenta mais uma, e {{ui:Selecionar todas as cores}} pega todas.
4. Defina como as cores selecionadas são impressas:
   - {{ui:Imprime em}}: {{ui:Sua própria cor}}, {{ui:Preto}} ou {{ui:Outra cor…}}.
   - {{ui:Como cinza}}: a cor no seu cinza.
   - {{ui:Tinta (%)}}: 100 é tinta cheia, 50 é meio caminho até o branco (retícula), para linhas de fundo.
   - {{ui:Espessura de linha}}: {{ui:Sua própria espessura de linha}} mantém a espessura do objeto ou da camada; um valor imprime cada linha daquela cor nessa largura.
   - {{ui:Tipo de linha}}: imprime cada linha daquela cor com outro tipo de linha (por exemplo, tudo vermelho tracejado); {{ui:Usar o tipo de linha do objeto}} as deixa como estão.
   - {{ui:Terminação de linha}} e {{ui:Junção de linhas}}: extremidades retas, quadradas ou arredondadas, e cantos em meia-esquadria, chanfrados ou arredondados (arredondados, como antes, quando você não define nada).
   - {{ui:Estilo de preenchimento}}: um preenchimento sólido daquela cor é impresso como linhas de hachura (barras horizontais ou verticais, inclinações, hachura cruzada, losangos, pontos quadrados) em vez de tinta, para impressoras e plantas em que a tinta chapada fica pesada demais.
   A própria tabela tem mais duas configurações: {{ui:Espessuras de linha}}, as larguras que ela conhece (uma linha impressa vai para a mais próxima delas), e {{ui:Escala de tipo de linha}}, um fator sobre os tracejados de todo tipo de linha que não seja ISO.
5. Clique em {{ui:Concluir}}. A tabela fica guardada no desenho, e a folha (ou o modelo) agora plota com ela. {{ui:Cancelar}} descarta as alterações.

Uma cor com a própria caneta mostra um ponto no canto, e um ponto embaixo quando define uma espessura de linha. Um objeto com cor verdadeira (não uma das 255) usa a caneta da cor padrão mais próxima.

O desenho guarda suas tabelas e a escolha de cada folha quando você salva como DWG (2000 a 2018) ou DXF (R12 ou 2000), e as reabre com elas. Outros programas veem o nome em cada configuração de página da folha (`escritorio.ctb`), não a tabela em si. Um desenho de outro programa cuja configuração de página nomeia uma tabela como `monochrome.ctb` é plotado com a tabela interna desse nome; para qualquer outro nome, a caixa informa que o desenho não tem essa tabela, e plota as cores do desenho até você escolher uma tabela ou criar uma com esse nome.

### Estilos nomeados

Uma tabela nomeada é uma lista de estilos com nomes em vez de 255 cores: {{ui:Nova tabela nomeada}} em {{ui:Tabelas de estilos de plotagem}}. Digite um nome, clique em {{ui:Adicionar estilo}}, e defina o que esse estilo imprime (cor, cinza, tinta, espessura de linha, tipo de linha). {{ui:Normal}} é a aparência própria do objeto e permanece. Depois:

- Em {{ui:Estilo de plotagem}}, escolha a tabela nomeada para a folha ou o modelo.
- Na caixa de diálogo {{ui:Camadas}} aparece uma coluna {{ui:Estilo de plotagem}} enquanto uma tabela nomeada estiver em uso: escolha um estilo para cada camada.
- No painel da direita, {{ui:Estilo de plotagem}} de um objeto oferece os estilos da tabela; {{ui:Por camada}} usa o da sua camada.
- {{cmd:PLOT}} e {{cmd:PUBLISH}} imprimem cada objeto com o seu estilo. Terminações e junções de linha e estilos de preenchimento pertencem às tabelas de cor.
- {{ui:Exportar arquivo de plotter}} grava um arquivo `.stb` (nomeado) ou `.ctb` (de cor); {{ui:Importar…}} lê um. Arquivos DWG e DXF guardam a tabela, e os nomes de estilo das camadas e dos objetos, e dizem que o desenho é plotado por estilos nomeados. Os arquivos são feitos a partir da descrição publicada e **não foram verificados contra os do próprio programa**: experimente um e nos conte.

### Somente as cores em uso

Uma tabela lista 255 cores. Marque {{ui:Somente cores usadas neste desenho}} em {{ui:Tabelas de estilos de plotagem}} para mostrar apenas as cores que objetos, camadas e blocos colocados no desenho plotam. As 255 permanecem na tabela e no arquivo.

Para usar uma tabela em outro desenho, clique em {{ui:Exportar}} em {{ui:Tabelas de estilos de plotagem}} (ela salva `escritorio.plotstyle.json`), depois {{ui:Importar…}} no outro desenho. {{ui:Importar…}} também aceita um arquivo `.ctb` de outro programa: ele é lido a partir da descrição publicada do formato e **ainda não foi verificado contra um arquivo real**. A cor, a retícula e a espessura de cada cor são lidas; escala de cinza, números de caneta, tipos de linha, terminações e junções de linha e estilos de preenchimento não são; e uma tabela nomeada (`.stb`) é lida como tabela nomeada. Compare a primeira plotagem com o que você espera, e envie-nos o arquivo se estiver errado.

## Configurações de página

Uma configuração de página é um conjunto nomeado das escolhas desta caixa: papel, orientação, o que plotar, escala, deslocamento, tabela de estilos de plotagem e espessura de linha. Ela é mantida no desenho, e cada folha (e o modelo) tem a sua própria configuração atual.

1. Na caixa {{ui:Plotar em PDF}}, defina o que quiser, digite um nome em {{ui:Salvar como}} e clique em {{ui:Salvar como nova}}. {{ui:Atualizar}} devolve as escolhas da caixa para a configuração escolhida em {{ui:Configuração de página}}.
2. Da próxima vez, escolha a configuração em {{ui:Configuração de página}}: papel, orientação, área, escala, deslocamento e tabela de estilos de plotagem são preenchidos. A prévia à direita mostra o resultado enquanto você altera qualquer coisa.
3. {{ui:Gerenciar…}} (ou {{cmd:PAGESETUP}}) abre o gerenciador para criar, alterar, excluir e copiar configurações, e para adicionar tamanhos de papel próprios com margens. {{ui:Centralizar a plotagem}} desligado permite informar um deslocamento em milímetros a partir do centro da área imprimível.

Os arquivos DWG e DXF 2000 mantêm as configurações para outros programas lerem, como configurações de plotagem de cada folha e as configurações nomeadas como objetos de configuração de página. Veja {{cmd:PAGESETUP}}.

## Imprimir

**No navegador**, clique em {{ui:Imprimir…}}. O CadCraft gera o PDF e abre a caixa de impressão do próprio navegador para ele. Escolha "Tamanho real" ou 100% (não "Ajustar") ali para manter a escala. Se o navegador não conseguir imprimir a partir da página, o PDF abre em uma nova aba: imprima de lá com {{key:Mod+P}}.

Você também pode clicar em {{ui:Abrir para imprimir}}: o PDF abre em uma nova aba do navegador, e você o imprime de lá.

:::safari
O Safari pode mostrar o PDF e aguardar que você use **Arquivo** e depois **Imprimir**.
:::

Se o navegador bloquear a nova aba, o CadCraft baixa o PDF e informa isso no histórico. Permita pop-ups para o site para abri-lo em uma aba na próxima vez.

**No CadCraft Studio**, a caixa {{ui:Plotar em PDF}} lista as impressoras do computador. Escolha a {{ui:Impressora}}, o {{ui:Papel na impressora}} e o número de {{ui:Cópias}}, depois clique em {{ui:Imprimir…}}. {{ui:Mesmo da plotagem}} escolhe o papel da impressora que tem o tamanho da folha (A3 para uma folha A3); quando a impressora não tem nenhum, usa o papel próprio dela e ajusta a folha a ele. No Windows, a folha é enviada como uma imagem de 300 dpi, porque o Windows não consegue imprimir um PDF sem um programa de PDF; no Linux e no macOS, o próprio PDF vai para o serviço de impressão do sistema. Nada sai do computador.

## Arquivos de imagem e SVG

{{ui:Baixar PNG}} salva a folha plotada como uma imagem em 300 dpi (reduzida apenas quando uma folha muito grande ficaria maior do que o navegador consegue gerar; o histórico informa isso). {{ui:Baixar SVG}} a salva como um desenho escalável em milímetros, com as linhas e o texto da plotagem. Ambas vêm da mesma plotagem do PDF, com o mesmo estilo de plotagem, espessura de linha e área. Imagens colocadas no desenho aparecem apenas no PDF; o histórico informa quantas ficaram de fora.

## Imagens

As imagens são impressas na própria resolução, sob as linhas. {{ui:Imagens}} na caixa as limita a 600, 300 ou 150 dpi para um arquivo menor. Linhas, textos e hachuras sempre permanecem nítidos (vetoriais), e a transparência continua transparência. Veja [Imagens em um desenho](topic:pictures).

## Configurações que são lembradas

A caixa lembra seu último papel, orientação, escala e espessura de linha neste navegador. A tabela de estilos de plotagem fica guardada com cada folha no desenho; uma folha sem nenhuma escolhida começa com a que você escolheu por último. Uma janela escolhida é mantida até você recarregar a página; depois disso, a caixa começa em {{ui:Tudo (extensão)}}.

## Erros comuns

- **O PDF está em branco ou os botões estão cinza.** Não há nada para plotar (um modelo vazio), ou {{ui:Uma janela…}} está escolhido e nenhuma janela foi selecionada ainda ("Escolha a janela a plotar.").
- **O texto mostra "?" no PDF.** Texto em polonês, tcheco, cirílico, grego e as outras escritas da Europa é impresso como ele mesmo: o PDF então carrega as letras de que precisa (da fonte Liberation Sans, que tem as larguras da Helvetica), e o texto ainda pode ser selecionado e pesquisado. Texto chinês, japonês e coreano também é impresso como ele mesmo: quando um desenho o tem, a plotagem busca uma fonte maior (cerca de 10 MB, uma vez), e o PDF carrega apenas os caracteres usados, então ela precisa de uma conexão na primeira vez (não em uma cópia offline salva antes). Hebraico é impresso a partir da mesma fonte incorporada do texto latino, e texto árabe, persa e urdu faz a plotagem buscar mais uma fonte (menos de 1 MB, uma vez); as linhas da direita para a esquerda são ordenadas e as letras unidas (veja [Texto](topic:text)). Ideogramas raros fora dessas fontes, e escritas que precisam de formação complexa, como o hindi, são impressos como "?", e o histórico os conta.
- **Todas as linhas têm a mesma espessura.** A espessura delas é a padrão: dê às camadas ou aos objetos uma {{ui:Espessura de linha}} no painel da direita (veja [Espessuras e tipos de linha](topic:units-papers-scales#line-weights-and-linetypes)), ou defina espessuras por cor em uma [tabela de estilos de plotagem](topic:plot-pdf#plot-style-tables).
- **"(não está neste desenho)" ao lado do estilo de plotagem.** O desenho veio de outro programa e nomeia uma tabela que ele não inclui. Escolha uma das tabelas, ou crie uma com esse nome.
- **Linhas de construção foram impressas.** Configure a camada delas para não plotar: clique no botão da impressora dela no painel {{ui:Camadas}}.
- **A impressão saiu no tamanho errado.** A impressora fez a escala. Imprima em tamanho real.
- **{{key:Mod+P}} abriu a caixa de impressão do navegador.** O cursor estava em uma caixa do painel da direita, ou outra caixa de diálogo estava aberta. Pressione {{key:Enter}} ou {{key:Esc}} para sair da caixa, depois tente de novo, ou clique em {{ui:Plotar}}.
- **{{key:Mod+P}} não fez nada.** Um comando está em execução. Pressione {{key:Esc}} primeiro.
