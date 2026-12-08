---
title: Plotar em PDF
summary: Gere um PDF de uma folha em tamanho real, ou do modelo em uma escala ou ajustado ao papel, imprima-o pelo navegador ou pelo Studio, salve-o como PNG ou SVG, ou salve-o como uma página da web.
keywords: pagesetup, psetup, estilo de plotagem nomeado, stb, gerenciador de configuração de página, plotar, imprimir, impressora, cópias, png, svg, imagem, pdf, publicar, exportpdf, papel, escala, monocromático, tons de cinza, preto e branco, espessura de linha, caneta, configuração de página, janela de plotagem, estilo de plotagem, tabela de estilos de plotagem, ctb, dependente da cor, retícula, plotstyles, stylesmanager
from: 4a5c8389
---

## O que você vai fazer

Um PDF de uma folha em tamanho real, depois um PDF rápido do modelo em 1:100, e uma impressão.

O PDF é gerado dentro do seu navegador; nada é enviado. É um PDF vetorial: as linhas ficam nítidas em qualquer zoom, e o texto pode ser pesquisado.

## Plotar uma folha

1. Clique na guia da folha sob o desenho.
2. Pressione {{key:Mod+P}}, clique em {{ui:Plotar}}, ou digite `PLOT` e pressione {{key:Enter}}.

A caixa de diálogo {{ui:Plotar em PDF}} abre. Ela diz qual folha vai plotar e em que papel, "em tamanho real … como você vê". A prévia à direita mostra a folha.

3. Em {{ui:Estilo de plotagem}}, escolha {{ui:Monocromático (preto)}} para linhas pretas, {{ui:Cor (como desenhado)}} para manter as cores, {{ui:Tons de cinza}}, ou uma tabela sua (veja [Tabelas de estilos de plotagem](topic:plot-pdf#plot-style-tables)). A folha guarda essa escolha: ela é salva com o desenho.
4. Em {{ui:Espessura de linha}}, escolha uma largura de caneta de 0,13 mm a 0,70 mm. Linhas com a espessura padrão são impressas nessa largura; linhas com espessura própria (da camada ou do objeto, ou a caneta da cor na tabela) são impressas nessa.
5. Clique em {{ui:Baixar PDF}}.

O navegador baixa um PDF com o nome do desenho e da folha, por exemplo `Drawing1-A-101 Plan.pdf`. O histórico informa o tamanho em bytes e o tamanho do papel em milímetros.

Uma folha sempre é plotada em 1:1 no seu próprio papel. Para mudar o papel, altere-o na própria folha (veja [Configurar uma folha](topic:sheets-and-viewports)). Camadas configuradas para não plotar ficam de fora, e também os quadros das viewports.

## Todas as folhas em um PDF

Com duas ou mais folhas, a caixa de diálogo {{ui:Plotar em PDF}} tem {{ui:Todas as folhas em um PDF}}; ou digite {{cmd:PUBLISH}}. {{key:Enter}} pega todas as folhas; `S` (Algumas) pede os nomes delas, separados por vírgulas. Baixa-se um único PDF com uma página por folha, na ordem das guias, cada uma no seu próprio tamanho de papel, e um marcador por folha com o nome dela. Cada folha é plotada com a sua própria tabela de estilos de plotagem; uma folha sem nenhuma escolhida usa a que você escolheu por último na caixa de diálogo, e a espessura de caneta que você escolheu por último.

## O que o PDF contém

Um PDF plotado é mais do que linhas:

- **Texto é texto.** Cada texto é escrito como texto real, então você pode pesquisá-lo e copiá-lo. Quando um estilo de texto nomeia uma fonte que é um arquivo TrueType (por exemplo `arial.ttf`) e o computador consegue fornecê-lo, o texto é escrito nessa fonte, e o PDF carrega uma pequena cópia dela com apenas as letras usadas. O histórico informa quais fontes foram incorporadas. No navegador, na primeira vez que um estilo de texto nomeia uma fonte que o CadCraft não traz consigo, o navegador pode perguntar se o CadCraft pode ver as fontes do seu computador; se você disser não, esse texto é impresso na fonte padrão. No CadCraft Studio não há pergunta: ele lê as fontes TrueType instaladas no seu computador (as pastas de fontes do sistema e a pasta de fontes do usuário, e nada além disso), então um estilo de texto que nomeia Arial, Segoe UI ou qualquer outra fonte TrueType instalada é incorporado. Uma fonte que o computador não tem, uma fonte OpenType com contornos PostScript, e uma fonte cuja licença não permite incorporação não são incorporadas: esse texto é impresso na fonte padrão, e o histórico nomeia a fonte e o seu estilo de texto.
- **Camadas.** Quando a plotagem usa duas ou mais camadas do desenho, cada uma é uma camada no PDF (um desenho que usa uma só camada não tem o que alternar, então não recebe nenhuma). No painel de camadas de um leitor de PDF, desligue uma camada para ocultá-la e ligue-a para trazê-la de volta. Camadas configuradas para não plotar não estão no arquivo. O histórico informa quantas camadas o PDF tem.
- **Blocos repetidos são escritos uma vez.** Quando um bloco é colocado muitas vezes, o PDF guarda um desenho dele e o posiciona de novo a cada vez, então o arquivo é menor e abre mais rápido. Um bloco esticado de forma desigual, que contém formas preenchidas ou uma hachura, ou que contém texto e é espelhado, é desenhado por inteiro, como antes; o mesmo vale para os valores de atributos, que diferem de um bloco para outro. O histórico informa quantas inserções foram compartilhadas.

## Plotar o modelo

1. Clique na guia {{ui:Modelo}}.
2. Pressione {{key:Mod+P}}.

A caixa de diálogo diz que vai plotar o modelo em uma folha de papel, e mostra mais configurações:

3. Em {{ui:Área}}, escolha o que plotar:
   - {{ui:Tudo (extensão)}}: o desenho inteiro.
   - {{ui:O que está na tela}}: a área que você vê agora no desenho.
   - {{ui:Uma janela…}}: depois clique em {{ui:Escolher}}, clique em dois cantos no desenho, e a caixa de diálogo volta.
4. Em {{ui:Papel}}, escolha um tamanho: ISO A4 a A0, Carta, Ofício, Tabloide e ANSI C e D, ou ARCH C, D e E.
5. Em {{ui:Orientação}}, escolha {{ui:Paisagem}} ou {{ui:Retrato}}.
6. Em {{ui:Escala}}, escolha {{ui:Ajustar ao papel}} ou uma escala como `1:100`.

Abaixo das configurações, uma linha informa a escala e o tamanho que a área terá no papel. Se for maior que o papel, ela avisa: as bordas serão cortadas. Escolha uma escala menor, um papel maior, ou {{ui:Ajustar ao papel}}.

7. Clique em {{ui:Baixar PDF}}.

Uma plotagem do modelo deixa uma margem de 5 mm em volta da borda, porque a maioria das impressoras não imprime até a borda. {{ui:Ajustar ao papel}} gera uma escala estranha (o histórico e a linha de informação dizem "(ajustado)"); escolha uma escala padrão quando o desenho precisar ser medido de forma exata.

:::note
As escalas são lidas em unidades reais. Para que 1:100 esteja correto, defina {{ui:Unidades}} em {{ui:Configurações atuais}} como a unidade que um unidade do desenho representa. Um desenho sem unidades é tomado como estando em milímetros.
:::

### Desenhou em polegadas e a plotagem saiu minúscula

Um retângulo de 36 × 24 em papel ARCH D em 1:1 deveria preencher a folha, mas a caixa de diálogo diz "A área sai 36 × 24 mm". Os números do desenho não dizem se são milímetros ou polegadas: a configuração {{ui:Unidades}} do desenho diz, e um desenho com {{ui:Milímetros}} ou {{ui:Sem unidade}} é plotado em milímetros, qualquer que seja o papel escolhido. Mostrar os comprimentos como `3'-0"` (o formato de comprimento {{ui:Arquitetônico}}) só altera como são escritos; não altera as unidades.

1. Clique na guia {{ui:Modelo}} e pressione {{key:Esc}} para que nada fique selecionado.
2. Em {{ui:Configurações atuais}}, defina {{ui:Unidades}} como {{ui:Polegadas}} (ou {{ui:Pés}} se uma unidade for um pé).
3. Abra {{ui:Plotar em PDF}} de novo: com {{ui:Escala}} 1:1, a área agora sai com 914,4 × 609,6 mm (36 × 24 pol.) e preenche a folha ARCH D. A caixa de diálogo dá o tamanho em milímetros; 25,4 mm é 1 polegada.

Definir {{ui:Unidades}} não altera nenhuma geometria. A caixa de diálogo também informa isso quando a área é uma pequena parte do papel, e nomeia as unidades que está lendo.

## Tabelas de estilos de plotagem

Uma tabela de estilos de plotagem diz como cada uma das 255 cores padrão do desenho é impressa, da mesma forma que uma tabela de estilos de plotagem dependente da cor (CTB) faz em outros programas de CAD. Três são embutidas:

| Tabela | Imprime |
|---|---|
| {{ui:Cor (como desenhado)}} | Cada objeto na sua própria cor. |
| {{ui:Monocromático (preto)}} | Todas as cores em preto: a escolha usual para desenhos. |
| {{ui:Tons de cinza}} | Cada cor no seu tom de cinza, para que as cores continuem distintas em uma impressora preto e branco. |

Para criar a sua, por exemplo linhas vermelhas grossas e preto, o resto fino:

1. Na caixa de diálogo {{ui:Plotar em PDF}}, clique em {{ui:Editar tabelas…}} (ou digite {{cmd:PLOTSTYLES}}).
2. Clique em {{ui:Novo}}, e digite um nome como `escritorio` em {{ui:Nome}}. Para começar a partir de uma tabela embutida, escolha-a em {{ui:Tabela}} e clique em {{ui:Copiar}}.
3. Clique em uma cor na grade. {{key:Shift}}+clique seleciona um intervalo de cores, {{key:Mod}}+clique acrescenta mais uma, e {{ui:Selecionar todas as cores}} pega todas.
4. Defina como as cores selecionadas são impressas:
   - {{ui:Imprime em}}: {{ui:Cor própria}}, {{ui:Preto}} ou {{ui:Outra cor…}}.
   - {{ui:Como tom de cinza}}: a cor no seu tom de cinza.
   - {{ui:Tinta (%)}}: 100 é tinta total, 50 é meio caminho para o branco (retícula), para linhas de fundo.
   - {{ui:Espessura de linha}}: {{ui:Espessura própria}} mantém a espessura do objeto ou da camada; um valor imprime cada linha daquela cor nessa largura.
   - {{ui:Tipo de linha}}: imprime cada linha daquela cor com outro tipo de linha (por exemplo tudo vermelho tracejado); {{ui:Usar o tipo de linha do objeto}} as deixa como estão.
   - {{ui:Fim de linha}} e {{ui:Junção de linha}}: extremidades retas, quadradas ou arredondadas, e cantos em bisel, quadrados ou arredondados (arredondados, como antes, quando você não define nada).
   - {{ui:Estilo de preenchimento}}: um preenchimento sólido daquela cor é impresso como linhas de hachura (barras horizontais ou verticais, inclinações, hachura cruzada, losangos, pontos quadrados) em vez de tinta, para impressoras e plantas em que a tinta chapada é pesada demais.
   A própria tabela tem mais duas configurações: {{ui:Espessuras de linha}}, as larguras que ela conhece (uma linha impressa vai para a mais próxima delas), e {{ui:Escala do tipo de linha}}, um fator sobre os traços de todo tipo de linha que não é ISO.
5. Clique em {{ui:Concluir}}. A tabela é mantida no desenho, e a folha (ou o modelo) agora plota com ela. {{ui:Cancelar}} descarta as alterações.

Uma cor com caneta própria mostra um ponto no canto, e um ponto embaixo quando define uma espessura de linha. Um objeto com cor verdadeira (não uma das 255) usa a caneta da cor padrão mais próxima.

O desenho mantém as suas tabelas e a escolha de cada folha quando você salva como DWG (2000 a 2018) ou DXF (R12 ou 2000), e as abre de novo. Outros programas veem o nome em cada configuração de página da folha (`escritorio.ctb`), não a tabela em si. Um desenho de outro programa cuja configuração de página nomeia uma tabela como `monochrome.ctb` é plotado com a tabela embutida desse nome; para qualquer outro nome, a caixa de diálogo informa que o desenho não a tem, e plota as cores do desenho até você escolher uma tabela ou criar uma com esse nome.

### Estilos de plotagem nomeados

Uma tabela nomeada é uma lista de estilos com nomes, em vez de 255 cores: {{ui:Nova tabela nomeada}} em {{ui:Tabelas de estilos de plotagem}}. Digite um nome, clique em {{ui:Adicionar estilo}}, e defina como esse estilo é impresso (cor, tom de cinza, tinta, espessura de linha, tipo de linha). {{ui:Normal}} é o aspecto próprio do objeto e permanece. Depois:

- Em {{ui:Estilo de plotagem}}, escolha a tabela nomeada para a folha ou para o modelo.
- Na caixa de diálogo {{ui:Camadas}} aparece uma coluna {{ui:Estilo de plotagem}} enquanto uma tabela nomeada está em uso: escolha um estilo para cada camada.
- No painel direito, {{ui:Estilo de plotagem}} de um objeto oferece os estilos da tabela; {{ui:Pela camada}} usa o da sua camada.
- {{cmd:PLOT}} e {{cmd:PUBLISH}} imprimem cada objeto com o seu estilo. Fim de linha, junções e estilos de preenchimento pertencem às tabelas de cores.
- {{ui:Exportar arquivo de plotter}} grava um arquivo `.stb` (nomeado) ou `.ctb` (de cor); {{ui:Importar…}} lê um. Os arquivos DWG e DXF mantêm a tabela, os nomes de estilo das camadas e dos objetos, e informam que o desenho é plotado por estilos nomeados. Os arquivos seguem o formato dos de outro programa: um `.ctb` exportado do CadCraft foi aberto e plotado por esse programa, com as cores, o cinza, a retícula e as espessuras de linha que ele guarda.

### Apenas as cores em uso

Uma tabela lista 255 cores. Marque {{ui:Somente cores usadas neste desenho}} em {{ui:Tabelas de estilos de plotagem}} para mostrar apenas as cores em que os objetos, as camadas e os blocos colocados no desenho são plotados. As 255 continuam na tabela e no arquivo.

Para usar uma tabela em outro desenho, clique em {{ui:Exportar}} em {{ui:Tabelas de estilos de plotagem}} (ele salva `escritorio.plotstyle.json`), depois {{ui:Importar…}} no outro desenho. {{ui:Importar…}} também aceita um arquivo `.ctb` ou `.stb` de outro programa, como as tabelas monocromática, de tons de cinza e de retícula dele. A cor, os tons de cinza, a retícula, a espessura de linha e o fim e a junção de linha de cada cor são lidos; números de caneta, tipos de linha e estilos de preenchimento não são; e uma tabela nomeada (`.stb`) é lida como tabela nomeada. Compare a primeira plotagem com o que você espera, e envie-nos o arquivo se estiver errado.

## Configurações de página

Uma configuração de página é um conjunto nomeado das escolhas desta caixa de diálogo: papel, orientação, o que plotar, escala, deslocamento, tabela de estilos de plotagem e espessura de linha. Ela é mantida no desenho, e cada folha (e o modelo) tem a sua própria configuração atual.

1. Na caixa de diálogo {{ui:Plotar em PDF}}, defina o que quiser, digite um nome em {{ui:Salvar como}} e clique em {{ui:Salvar como nova}}. {{ui:Atualizar}} coloca as escolhas da caixa de diálogo de volta na configuração escolhida em {{ui:Configuração de página}}.
2. Na próxima vez, escolha a configuração em {{ui:Configuração de página}}: papel, orientação, área, escala, deslocamento e tabela de estilos de plotagem são preenchidos. A prévia à direita mostra o resultado conforme você altera qualquer coisa.
3. {{ui:Gerenciar…}} (ou {{cmd:PAGESETUP}}) abre o gerenciador para criar, alterar, excluir e copiar configurações, e para adicionar tamanhos de papel próprios com margens. Desmarcar {{ui:Centralizar a plotagem}} permite informar um deslocamento em milímetros a partir do centro da área imprimível.

Os arquivos DWG e DXF 2000 mantêm as configurações para que outros programas as leiam, como configurações de plotagem de cada folha e como configurações de página nomeadas. Veja {{cmd:PAGESETUP}}.

## Imprimir

**No navegador**, clique em {{ui:Imprimir…}}. O CadCraft gera o PDF e abre a caixa de impressão do próprio navegador para ele. Escolha "Tamanho real" ou 100% (não "Ajustar") ali para manter a escala. Se o navegador não imprimir a partir da página, o PDF abre em uma nova guia: imprima a partir dela com {{key:Mod+P}}.

Você também pode clicar em {{ui:Abrir para imprimir}}: o PDF abre em uma nova guia do navegador, e você o imprime a partir dali.

:::safari
No Safari, o PDF pode aparecer e aguardar que você use **Arquivo** e depois **Imprimir**.
:::

Se o seu navegador bloquear a nova guia, o CadCraft baixa o PDF no lugar e informa isso no histórico. Permita pop-ups para o site para abri-lo em uma guia da próxima vez.

**No CadCraft Studio**, a caixa de diálogo {{ui:Plotar em PDF}} lista as impressoras do computador. Escolha a {{ui:Impressora}}, o {{ui:Papel na impressora}} e o número de {{ui:Cópias}}, depois clique em {{ui:Imprimir…}}. {{ui:Igual à plotagem}} escolhe o papel da impressora que tem o tamanho da folha (A3 para uma folha A3); quando a impressora não tem nenhum, usa o seu próprio papel e ajusta a folha a ele. No Windows a folha é enviada como uma imagem de 300 dpi, porque o Windows não consegue imprimir um PDF sem um programa de PDF; no Linux e no macOS o próprio PDF vai para o serviço de impressão do sistema. Nada sai do computador.

## Arquivos de imagem e SVG

{{ui:Baixar PNG}} salva a folha plotada como uma imagem em 300 dpi (reduzida apenas quando uma folha muito grande ficaria maior do que o navegador consegue criar; o histórico informa isso). {{ui:Baixar SVG}} a salva como um desenho escalável em milímetros, com as linhas e o texto da plotagem. Ambos vêm da mesma plotagem do PDF, com o mesmo estilo de plotagem, espessura de linha e área. Imagens colocadas no desenho ficam apenas no PDF; o histórico informa quantas foram deixadas de fora.

## Salvar como página da web

{{ui:Baixar página da web}} (ou o comando `HTMLOUT`, que abre esta caixa de diálogo) salva a folha plotada como um único arquivo `.html`. Envie-o para alguém que não tem um programa CAD: ele abre em qualquer navegador, offline, e não busca nada da internet. O arquivo contém o desenho como uma imagem feita de linhas, o texto, um visualizador e o nome do arquivo do desenho; não contém nada sobre você nem sobre o seu computador.

Na página: arraste (ou um dedo) para deslocar, use a roda ou dois dedos para ampliar no ponteiro, e {{ui:Ajustar}} mostra a folha inteira outra vez. As linhas mantêm a sua largura na tela quando você amplia. A lista de camadas tem uma marca para cada uma, e {{ui:Todas}} e {{ui:Nenhuma}}. {{ui:Medir}} lê a distância entre dois cliques, com as duas partes na horizontal e na vertical, nas unidades do desenho; ele encaixa na extremidade, quina ou centro mais próximo dentro de 10 pixels, e Esc encerra. Teclas: `+` e `-` ampliam e reduzem, `0` ajusta, as setas deslocam. Uma linha no pé da página informa o nome do desenho, a data, as unidades e a escala.

- Vem da mesma plotagem do PDF, com o mesmo estilo de plotagem, espessura de linha e área. A partir de uma folha, as distâncias usam a escala da primeira viewport (a página informa quando as viewports são diferentes).
- Imagens colocadas no desenho são deixadas de fora; a página e o histórico informam quantas. O PDF as tem.
- A medição encaixa em no máximo 200.000 pontos; quando um desenho tem mais, a página e o histórico informam isso. Desenhos muito grandes geram um arquivo grande e uma página lenta.
- Não estão na página: 3D, edição, várias folhas em um arquivo.

## Imprimir em tamanho real em várias páginas

Uma peça maior que o seu papel ainda pode ser um gabarito em tamanho real. Escolha uma escala (por exemplo 1:1), e a caixa {{ui:Dividir em páginas}} aparece abaixo dela; ela não aparece para {{ui:Ajustar ao papel}} nem para uma folha (layout). A linha de informação então diz, por exemplo, "4 × 2 = 8 páginas de ISO A4", e a prévia desenha a grade de páginas sobre o desenho inteiro, com o nome de cada página (A1 é o canto superior esquerdo, A2 a próxima à direita, B1 a primeira abaixo).

1. Marque {{ui:Dividir em páginas}}. {{ui:Sobreposição (mm)}} é quanto as páginas vizinhas compartilham (10 por padrão). Marque {{ui:Omitir páginas vazias}} para pular páginas sem nada nelas (uma peça em L tem uma); elas são hachuradas na prévia.
2. {{ui:Baixar PDF}} grava um PDF com uma página para cada azulejo. Cada página tem linhas de corte tracejadas, uma cruz de registro em um pequeno círculo onde as linhas de corte se encontram (a mesma cruz é impressa nos dois vizinhos, dentro da sobreposição), seu nome e "página k de n" na margem. A página 1 também tem uma régua de 100 mm e um pequeno mapa das páginas.
3. **Imprima a 100 %, não ajustado à página.** Meça a régua na página 1: ela deve ter 100 mm. Se não tiver, a impressora reduziu ou ampliou a página.
4. Corte ao longo das linhas de corte, sobreponha as cruzes e cole as páginas umas às outras.

- As páginas têm uma margem de 10 mm em volta para as marcas e os rótulos. O número de páginas é limitado a 200: escolha um papel maior ou uma escala menor quando a janela avisar.
- Plotagens divididas são somente PDF: PNG, SVG e a página da web não são oferecidos enquanto a marca estiver ligada. {{ui:Dividir em páginas}}, a sobreposição e a escolha de páginas vazias são lembradas junto com as outras, e uma configuração de página as mantém com a sua escala.
- Imagens e nuvens de pontos não são divididas: uma página que contém uma nunca é considerada vazia.

## Imagens

As imagens são impressas na sua própria resolução, sob as linhas. {{ui:Imagens}} na caixa de diálogo as limita a 600, 300 ou 150 dpi para um arquivo menor. Linhas, textos e hachuras sempre continuam nítidos (vetoriais), e a transparência continua sendo transparência. Veja [Imagens em um desenho](topic:pictures).

## Configurações que são lembradas

A caixa de diálogo lembra o seu último papel, orientação, escala e espessura de linha neste navegador. A tabela de estilos de plotagem é mantida com cada folha no desenho; uma folha sem nenhuma escolhida começa com a que você escolheu por último. Uma janela escolhida é mantida até você recarregar a página; depois disso a caixa de diálogo começa em {{ui:Tudo (extensão)}}.

## Erros comuns

- **O PDF está em branco ou os botões estão cinza.** Não há nada para plotar (um modelo vazio), ou {{ui:Uma janela…}} está escolhido e nenhuma janela foi escolhida ainda ("Escolha a janela a plotar.").
- **O texto mostra "?" no PDF.** Texto em polonês, tcheco, cirílico, grego e as outras escritas da Europa é impresso como ele mesmo: o PDF então carrega as letras de que precisa (da fonte Liberation Sans, que tem as larguras da Helvetica), e o texto ainda pode ser selecionado e pesquisado. Texto em chinês, japonês e coreano também é impresso como ele mesmo: quando um desenho o contém, a plotagem busca uma fonte maior (cerca de 10 MB, uma vez), e o PDF carrega apenas os caracteres usados, então precisa de conexão na primeira vez (não em uma cópia offline salva antes). Hebraico é impresso a partir da mesma fonte incorporada do texto latino, e texto em árabe, persa e urdu faz a plotagem buscar mais uma fonte (menos de 1 MB, uma vez); linhas da direita para a esquerda são ordenadas e suas letras são unidas (veja [Texto](topic:text)). Ideogramas raros fora dessas fontes, e escritas que exigem formatação complexa, como o hindi, são impressos como "?", e o histórico os conta.
- **Todas as linhas têm a mesma espessura.** A espessura delas é a padrão: dê às camadas ou aos objetos uma {{ui:Espessura de linha}} no painel direito (veja [Espessuras e tipos de linha](topic:units-papers-scales#line-weights-and-linetypes)), ou defina espessuras por cor em uma [tabela de estilos de plotagem](topic:plot-pdf#plot-style-tables).
- **"(não está neste desenho)" ao lado do estilo de plotagem.** O desenho veio de outro programa e nomeia uma tabela que ele não inclui. Escolha uma das tabelas, ou crie uma com esse nome.
- **Linhas de construção foram impressas.** Defina a camada delas para não plotar: clique no botão de impressora dela no painel {{ui:Camadas}}.
- **A impressão saiu com o tamanho errado.** A impressora reduziu ou ampliou. Imprima em tamanho real.
- **{{key:Mod+P}} abriu a caixa de impressão do navegador.** O cursor estava em uma caixa do painel direito, ou outra caixa de diálogo estava aberta. Pressione {{key:Enter}} ou {{key:Esc}} para sair da caixa, depois tente de novo, ou clique em {{ui:Plotar}}.
- **{{key:Mod+P}} não fez nada.** Um comando está em execução. Pressione {{key:Esc}} primeiro.
