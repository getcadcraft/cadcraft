---
title: Mapa de comandos: o que digitar
summary: Cada comando do CadCraft com seus nomes curtos, de A a Z, gerado a partir do próprio programa, e os hábitos de outros programas de desenho que diferem.
keywords: mapa de comandos, comandos, aliases, nomes curtos, vindo de, lista de comandos, o que digitar, apagar, aparar, equivalente, diferenças
from: 3d72114f
---

O CadCraft adota os nomes de comando e os nomes curtos que as pessoas conhecem de outros programas de desenho: digite `L` para uma linha, `TR` para aparar, `E` para apagar. Assim, não há uma tabela de tradução para aprender na maioria dos casos: o nome que você conhece é o nome aqui. A lista abaixo contém todos os comandos do CadCraft, gerada a partir do próprio programa. {{key:Enter}} repete o último, e `HELP` na linha de comando imprime a mesma lista.

Os poucos que não são iguais, ou ainda não estão construídos:

- **Salvar** baixa uma cópia no navegador ({{cmd:SAVE}}, {{cmd:SAVEAS}}); no CadCraft Studio grava o arquivo. Veja [Vindo de outro software de desenho](topic:coming-from).
- **PLOT** gera um PDF (também PNG e SVG), com uma tabela de estilos de plotagem; não há gerenciador de configuração de página.
- **DIMSTYLE** e **PEDIT** estão construídos; **PEDIT** não tem a opção Editar vértice (os grips fazem isso).
- **TABLE** não está construído; {{cmd:XREF}}, {{cmd:SPLINE}} e {{cmd:WBLOCK}} estão.
- Os comandos próprios de uma rotina (AutoLISP `C:NAME`) aparecem depois que você a carrega com {{cmd:APPLOAD}}; eles não são listados aqui.

## Todos os comandos (457)

| Comando | Nomes curtos | O que faz |
|---|---|---|
| `3DORBIT` | `3DO`, `ORBIT` | Orbitar a vista 3D com o botão esquerdo |
| `ACCESS` | `AX` | Ativar ou desativar o desenho sem visão: resultados falados pelo seu leitor de tela, um cursor de teclado no desenho, sons de snap e comandos falados |
| `ALIASEDIT` |  | Editar aliases de comandos em um único arquivo de texto (o formato familiar L, *LINE) |
| `ALIGN` | `AL` | Mover e girar objetos para que pontos de origem caiam sobre pontos de destino (um, dois ou três pares), e escalá-los se quiser |
| `ALIGNPANEL` | `ALP` | Abrir o painel Alinhar e distribuir |
| `ALIGNTO` |  | Alinhar as bordas esquerda, centro, direita, topo, meio ou base dos objetos selecionados, sobre a seleção, o primeiro ou último objeto escolhido, ou um ponto |
| `ANNOALLVISIBLE` | `ANNOALL` | Mostrar objetos anotativos em todas as escalas, ou apenas onde a escala da viewport (ou do desenho) está na lista deles |
| `ANNOSCALE` | `CANNOSCALE` | Definir a escala de anotação do desenho: textos e cotas anotativos são redimensionados para imprimir no mesmo tamanho |
| `APPLOAD` | `AP` | Carregar aplicativos: rotinas LISP (.lsp) e seus arquivos de diálogo (.dcl); a Suíte de Inicialização (AP) |
| `ARC` | `A` | Arco: 3 pontos, Início/Centro/Fim, Início/Centro/Ângulo, Início/Centro/Comprimento, Início/Fim/Ângulo, Início/Fim/Direção, Início/Fim/Raio, Centro/Início/Fim, Centro/Início/Ângulo, Centro/Início/Comprimento, Continuar |
| `AREA` | `AA` | Área e perímetro por pontos ou de um objeto; Adicionar e Subtrair mantêm um total acumulado (AA) |
| `ARRAY` | `AR` | Cópias em linhas e colunas, ou em torno de um centro (AR) |
| `ARRAYASSOCIATIVITY` |  | Define se os comandos ARRAY criam matrizes que continuam editáveis (1) ou cópias simples (0) |
| `ARRAYCLOSE` |  | Encerra a edição dos objetos de origem de uma matriz |
| `ARRAYEDIT` |  | Altera uma matriz criada com a opção Associativa: quantidades, espaçamento, objetos de origem, um item |
| `ARRAYPATH` |  | Cópias de objetos ao longo de uma linha, arco, polilinha ou outra curva |
| `ARRAYPOLAR` |  | Cópias em torno de um ponto central |
| `ARRAYRECT` |  | Cópias em linhas e colunas |
| `ASBUILT` | `ASB` | ASBUILT lê os pontos como construídos que uma equipe mediu (CSV / TXT, como o EXPORTPOINTS grava) e os compara com os pontos do desenho: dentro ou fora da tolerância, não medidos, extras. Marca-os na camada AS-BUILT e baixa um relatório CSV. |
| `ATTDEF` | `ATT`, `DDATTDEF`, `-ATTDEF` | Definir um atributo (uma etiqueta para a qual um bloco pede um valor) para colocar em um bloco (ATT) |
| `ATTEDIT` | `ATE`, `-ATTEDIT` | Editar os valores de atributo de uma referência de bloco na linha de comando, um após o outro (Enter mantém um valor) |
| `ATTSYNC` |  | Pôr as referências de um bloco em linha com as definições de atributo dele: novas adicionadas com seus padrões, removidas descartadas, posições e textos redefinidos; valores mantidos |
| `AUDIT` |  | Verifica o desenho aberto quanto a danos: números não finitos, objetos sem tamanho, camadas, blocos, estilos e tipos de linha ausentes, blocos que contêm a si mesmos, ids compartilhados, cotas e hachuras quebradas. Lista o que encontra por tipo e pergunta antes de corrigir; a correção é um passo de desfazer. |
| `AUNITS` | `ANGUNITS` | Como os ângulos são mostrados e digitados: graus decimais, graus-minutos-segundos ou rumos como N45°23'30"E (ANGUNITS) |
| `AUTOCOMPLETE` | `AUTOC` | Completar automaticamente o desenho ligado ou desligado, ou listar o que os padrões do desenho sugerem agora. |
| `AUTOCONSTRAIN` |  | Adicionar restrições de coincidência, horizontal e vertical onde a geometria já está próxima |
| `AUTODIM` | `ADIM` | Cotar por regras: dimensão total, cadeias ao longo dos lados, vãos, diâmetros de furos e espaçamento de grade, sem repetir o que já está cotado. |
| `AUTOSHEET` | `ASH` | Organiza as folhas sozinho: escolhe o papel e as escalas padrão e posiciona cada vista com uma legenda e um título. |
| `BATTMAN` |  | Gerenciador de atributos de bloco: ordem, etiquetas, prompts, padrões e modos dos atributos de um bloco, depois as referências atualizadas |
| `BCLOSE` |  | Fechar o editor de blocos: salvar o bloco ou descartar as alterações |
| `BCONSTRUCTION` | `BCONS` | Editor de blocos: marcar objetos como geometria de construção, ou torná-los comuns de novo (BCONS) |
| `BCONVERT` |  | BCONVERT encontra geometria que se repete e a transforma em referências de bloco. Selecione os objetos que se repetem: cada outro conjunto de objetos no espaço aberto com a mesma geometria, movido e girado em qualquer ângulo, é encontrado; com Espelhado e Escalado ativados, também encontra imagens espelhadas e cópias em outro tamanho. Dê ao novo bloco um nome e um ponto-base; a seleção e cada cópia tornam-se referências a ele, cada uma com sua rotação e escala. Ou escolha Bloco e nomeie um bloco existente para encontrar cópias soltas dos objetos dele. Uma cópia deve ter a mesma camada, cor, tipo de linha e espessura de linha, a menos que Propriedades esteja em Ignorar. Objetos em camadas bloqueadas são deixados em paz. Um passo de desfazer. |
| `BEDIT` | `BE` | Editor de blocos: editar os objetos e atributos de um bloco; BCLOSE salva (BE) |
| `BLEND` |  | BLEND: uma spline entre as extremidades de duas curvas abertas, escolhidas perto das extremidades para unir. CONtinuity: Tangente segue as duas direções, Suave também segue como elas se curvam. |
| `BLOCK` | `B`, `BMAKE` | Criar um bloco a partir de objetos (eles se tornam uma única referência) |
| `BLOCKREPLACE` |  | BLOCKREPLACE: cada referência a um bloco torna-se uma referência a outro, no mesmo lugar com a mesma escala e rotação. Os valores de atributos que ambos os blocos têm são mantidos. |
| `BLOCKSPALETTE` | `BLOCKSPAL` | BLOCKSPALETTE mostra o painel Blocos com o cursor no filtro. O painel mostra uma imagem de cada bloco (os colocados mais recentemente primeiro), como lista ou grade; clique em uma imagem ou arraste-a para o desenho para posicionar o bloco com INSERT. Em Bibliotecas, adicione um arquivo DWG ou DXF seu: os blocos dele são listados com imagens e são copiados para este desenho quando você posiciona um. No CadCraft Studio também pode ser adicionada uma pasta de desenhos, e arquivos e pastas são lembrados. |
| `BOMEDIT` | `BOMCOLUMNS` | As colunas, agrupamento, ordenação, título, totais e observações de uma tabela de lista de materiais |
| `BOMEXPORT` |  | Salvar uma tabela de lista de materiais como arquivo .csv |
| `BOMTABLE` | `BOM` | Uma tabela de lista de materiais ao vivo de uma zona, ou de todo o desenho |
| `BOMUPDATE` |  | Atualizar agora todas as tabelas de lista de materiais, inclusive as congeladas |
| `BOMZONE` | `BZONE` | Uma área nomeada do desenho para uma lista de materiais: dois cantos, um polígono, ou o contorno de um objeto fechado |
| `BOUNDARY` | `BO`, `BPOLY` | BOUNDARY (BO): escolha um ponto dentro de uma área fechada e obtenha uma polilinha fechada ao redor dela. Arcos continuam arcos. Ilhas contorna também as áreas dentro dela. |
| `BOX` |  | Uma caixa: dois cantos e uma altura (3D) |
| `BPARAMETER` | `BPARAM` | Ainda não construído: adicionar um parâmetro (como Visibilidade) a um bloco. |
| `BPARAMS` | `BPM`, `BLOCKPARAMS` | Parâmetros de bloco: parâmetros nomeados com fórmulas, e vários parâmetros de visibilidade em um só bloco. Funciona no editor de blocos (atribui os objetos selecionados a um estado) e em uma referência selecionada (seus próprios valores e estados). |
| `BREAK` | `BR` | Quebrar uma linha, arco, círculo ou polilinha entre dois pontos (BR) |
| `BREAKATPOINT` |  | Dividir uma linha, arco ou polilinha em duas partes em um ponto |
| `BREAKLINE` |  | Desenhar uma linha com um símbolo de quebra; seu tamanho e a extensão além das extremidades são lembrados. |
| `BREPLACE` |  | BREPLACE troca um bloco por outro. Selecionados: escolha referências de bloco e nomeie o bloco a usar no lugar. Todos: nomeie um bloco e o seu substituto, e cada referência em cada espaço e dentro de outros blocos muda. Uma referência mantém seu lugar, escala, rotação e camada, e os valores de atributos que ambos os blocos têm; valores que o novo bloco não tem onde colocar são descartados e informados. |
| `BSEARCH` |  | BSEARCH encontra blocos. Nome: parte de um nome de bloco, ou um padrão com * e ?. Atributo: um valor (ou TAG=valor) mantido pelos atributos de uma referência. Geometria: selecione objetos ou uma referência de bloco, e os blocos cuja forma é pelo menos 85% semelhante são listados, o melhor primeiro; tamanho, rotação e espelhamento não contam. As referências encontradas no espaço aberto são selecionadas, prontas para o próximo comando. |
| `BURST` |  | Explodir referências de bloco e manter o que seus atributos dizem: cada valor vira texto na camada do atributo. |
| `BVHIDE` | `BVH` | No editor de blocos: ocultar objetos no estado de visibilidade atual. |
| `BVSHOW` | `BVSH` | No editor de blocos: mostrar objetos que o estado de visibilidade atual oculta (aparecem esmaecidos para serem escolhidos). |
| `BVSTATE` | `BVS` | No editor de blocos, em um bloco com estados de visibilidade: trocar para um estado, ou adicionar, renomear ou apagar um. |
| `CAL` |  | Calcular um comprimento ou número: + − * / e colchetes, como você os digita em qualquer lugar |
| `CENTERLINE` | `CL` | Linha de centro entre duas linhas: a meio caminho entre elas, ou ao longo da bissetriz quando se encontram (CL) |
| `CENTERMARK` | `CM`, `DIMCENTER`, `DCE` | Marca de centro: uma cruz no centro de um círculo ou arco, com linhas de centro até um pouco além dele (CM) |
| `CHAMFER` | `CHA` | Chanfrar o canto entre duas linhas (D duas distâncias, A comprimento e ângulo, P cada canto de uma polilinha) |
| `CHSPACE` |  | CHSPACE: mover objetos entre uma folha e o modelo por meio de uma viewport. Eles são escalados e girados para parecerem iguais do outro lado. Em uma folha vão para o modelo; enquanto você trabalha por meio de uma viewport (MSPACE), vêm para a folha. |
| `CIRCLE` | `C` | Centro e raio, diâmetro, 2 ou 3 pontos |
| `CLASS` |  | Colocar os objetos selecionados em uma classe, ou, sem seleção, definir a classe ativa (? lista-as) |
| `CLASSES` | `CLS` | O painel Classes: classes organizam objetos entre camadas; mostre, oculte e estilize-as, e substitua-as por viewport (CLS) |
| `CLEANUP` |  | Encontra extremidades quase coincidentes e linhas quase niveladas, aprumadas, paralelas ou em esquadro; mostra cada uma e corrige as que você escolher. |
| `CLOSE` |  | Fechar o desenho aberto (pergunta sobre alterações não salvas) |
| `COMMANDLINE` | `CMDLINE` | Encaixar ou flutuar a linha de comando, deixá-la em uma linha, definir suas linhas de histórico, ou abrir o histórico (F2) |
| `COMPARESETTINGS` | `CMPSET` | Comparar estilos de cota, estilos de texto, camadas, folhas ou unidades: dois neste desenho, ou este desenho contra outro aberto, e copiar um valor de um para o outro. |
| `CONIC` | `CON` | Desenhar um arco cônico exato (um pedaço de elipse, parábola ou hipérbole) como um único objeto: início, fim, vértice, depois rho ou um ponto da curva. É salvo como spline em DWG e DXF. |
| `CONSTRAINTBAR` | `CBAR` | Mostrar ou ocultar as barras de restrição (Mostrar tudo / Ocultar tudo, ou por objeto) |
| `COPY` | `CO`, `CP` | Copiar objetos, quantas vezes você clicar |
| `COPYBASE` |  | Copiar objetos para a área de transferência com um ponto-base que você escolhe |
| `COPYCLIP` |  | Copiar objetos para a área de transferência (Ctrl+C); PASTECLIP os posiciona |
| `COUNT` | `BCOUNT` | Contar referências de bloco: escolha uma para selecionar e contar cada referência do bloco dela |
| `COUNTTABLE` |  | Colocar uma tabela de contagens de blocos |
| `CREDITS` |  | Coloca os créditos da Biblioteca no desenho como uma tabela. Execute de novo para atualizar a tabela a partir dos itens do desenho agora. |
| `CURSORSIZE` |  | O tamanho da mira: 100 a faz percorrer o desenho de borda a borda (Configurações › Cursor › Tela cheia) |
| `CUTCLIP` |  | Recortar objetos para a área de transferência (Ctrl+X): copiar, depois apagar |
| `CYLINDER` | `CYL` | Um cilindro: centro, raio e altura (3D) |
| `DATAEXTRACTION` | `EATTEXT`, `DX` | Listar blocos, seus atributos e propriedades de objeto como tabela no desenho ou em um arquivo CSV |
| `DATALINK` | `DL` | Uma tabela de um arquivo CSV que lembra o arquivo, para ser lida de novo |
| `DATALINKUPDATE` | `DLU` | Ler de novo o arquivo de um link de dados e preencher suas tabelas |
| `DCALIGNED` | `DCALI` | Restrição dimensional: distância verdadeira entre pontos, um ponto e uma linha, ou duas linhas |
| `DCANGULAR` | `DCANG` | Restrição dimensional: ângulo entre duas linhas, ou de um arco |
| `DCCONVERT` |  | Transforma cotas desenhadas sobre geometria restringível em restrições dimensionais |
| `DCDIAMETER` | `DCDIA` | Restrição dimensional: diâmetro de um círculo ou arco |
| `DCDISPLAY` |  | Mostrar ou ocultar restrições dimensionais no desenho |
| `DCHORIZONTAL` | `DCHOR` | Restrição dimensional: distância horizontal |
| `DCLINEAR` | `DCLIN` | Restrição dimensional: distância horizontal ou vertical, a partir de onde você a posiciona |
| `DCRADIUS` | `DCRAD` | Restrição dimensional: raio de um círculo ou arco |
| `DCVERTICAL` | `DCVER` | Restrição dimensional: distância vertical |
| `DELBLOCKS` |  | Apagar blocos: cada referência (aninhadas também, em cada folha) e as definições |
| `DELCONSTRAINT` | `DELCON` | Remover toda restrição (geométrica e dimensional) dos objetos que você seleciona |
| `DELOPENING` |  | Tirar uma porta ou janela de uma parede. |
| `DESCRIBE` | `DESC` | Dizer o que o desenho contém: quantos objetos, de que tipo, de que tamanho, o que está selecionado. |
| `DESELECT` | `AI_DESELECT`, `SELECTNONE` | Limpar a seleção (Esc) |
| `DETAILS` | `DET` | Os detalhes próprios do seu escritório, encontrados para o que você desenha: buscar, adicionar um bloco, listar, remover, ligar ou desligar as sugestões. |
| `DIAGRAM` | `TEXTDIAGRAM`, `T2D` | Desenhar um diagrama a partir de texto: um fluxograma Mermaid, um diagrama de componentes PlantUML, D2, uma lista de-para ou XML do draw.io, como blocos e conectores que você pode editar |
| `DIMALIGNED` | `DAL`, `DIMALI` | Distância verdadeira entre dois pontos |
| `DIMANGULAR` | `DAN`, `DIMANG` | Ângulo entre duas linhas, de um arco, ou por três pontos |
| `DIMARC` | `DAR` | Cota de comprimento de arco: a distância ao longo de um arco, com o símbolo de arco (DAR) |
| `DIMASZ` |  | Configuração de cota: tamanho da seta |
| `DIMBASELINE` | `DBA`, `DIMBASE` | Cotas empilhadas a partir de uma linha de base |
| `DIMBREAK` | `DBREAK` | Quebrar linhas de cota e de extensão onde cruzam outros objetos (Auto), entre dois pontos (Manual), ou remover as quebras |
| `DIMCONSTRAINT` | `DCON` | Restrições dimensionais: linear, alinhada, angular, raio, diâmetro, converter |
| `DIMCONTINUE` | `DCO`, `DIMCONT` | Uma cadeia de cotas, cada uma a partir do fim da anterior |
| `DIMDEC` |  | Configuração de cota: casas decimais |
| `DIMDIAMETER` | `DDI`, `DIMDIA` | Diâmetro de um arco ou círculo |
| `DIMDISASSOCIATE` | `DDA`, `DIMDISASSOC` | Libera cotas dos objetos aos quais estão presas (DDA) |
| `DIMEDIT` | `DED`, `DIMED` | Alterar o texto da cota (Início, Novo texto, Girar) ou inclinar as linhas de extensão (Oblíqua) |
| `DIMEXE` |  | Configuração de cota: extensão além da linha de cota |
| `DIMEXO` |  | Configuração de cota: deslocamento a partir da origem |
| `DIMFXL` |  | Configuração de cota: comprimento das linhas de extensão de comprimento fixo |
| `DIMFXLON` |  | Configuração de cota: linhas de extensão de comprimento fixo (0 desligado, 1 ligado) |
| `DIMGAP` |  | Configuração de cota: folga ao redor do texto |
| `DIMINSPECT` |  | Cota de inspeção: uma moldura ao redor do valor com um rótulo e a frequência com que a peça é verificada |
| `DIMJOGGED` | `DJO`, `JOG` | Cota de raio com quebra: um raio desenhado a partir de um ponto mais próximo quando o centro está longe (DJO) |
| `DIMJOGLINE` | `DJL` | Adicionar um símbolo de quebra a uma linha de cota linear ou alinhada, para mostrar que a distância não está em escala (DJL) |
| `DIMLINEAR` | `DLI`, `DIMLIN` | Distância horizontal ou vertical (R para qualquer ângulo) |
| `DIMLUNIT` |  | Configuração de cota: formato de comprimento (1 científico, 2 decimal, 3 engenharia, 4 arquitetônico, 5 fracionário) |
| `DIMORDINATE` | `DOR`, `DIMORD` | Cota de ordenada: a distância X ou Y de um ponto a partir da origem do UCS, em uma linha de chamada (DOR) |
| `DIMOVERRIDE` | `DOV`, `DIMOVER` | Substituir variáveis de cota nas cotas selecionadas sem alterar o estilo delas; Limpar devolve o estilo (DOV) |
| `DIMRADIUS` | `DRA`, `DIMRAD` | Raio de um arco ou círculo |
| `DIMREASSOCIATE` | `DRE`, `DIMREASSOC` | Prender os pontos de uma cota a objetos, para que ela os siga e volte a medir quando se moverem (DRE) |
| `DIMSCALE` |  | Configuração de cota: escala geral (tamanhos × este) |
| `DIMSPACE` |  | Espaçamento uniforme entre cotas paralelas, medido a partir de uma cota de base (0 as alinha, Auto é o dobro da altura do texto) |
| `DIMSTYLE` | `DST`, `DDIM`, `D` | Criar, alterar, definir como atual, apagar, aplicar e comparar estilos de cota nomeados (a caixa de diálogo; -DIMSTYLE na linha de comando) |
| `DIMTEDIT` | `DIMTED` | Mover o texto da cota para a esquerda, direita ou centro da linha de cota, ou girá-lo |
| `DIMTEXTUNIT` | `DTU` | Texto da cota em mm, cm, m ou km, ou nas unidades próprias do desenho: as cotas selecionadas, senão as novas (DTU) |
| `DIMTXT` |  | Configuração de cota: altura do texto |
| `DIST` | `DI` | Distância e ângulo entre dois pontos |
| `DISTRIBUTE` |  | Espaçar os objetos selecionados igualmente, lado a lado ou de cima para baixo: passos iguais entre centros, ou folgas iguais; os dois externos permanecem |
| `DIVIDE` | `DIV` | DIVIDE (DIV): marcas que cortam uma linha, arco, círculo, polilinha, spline ou elipse em partes iguais. Pontos, ou com Bloco, um bloco em cada marca. |
| `DOCUMENTS` | `DOCS` | Abrir o painel Documentos: retirar e devolver desenhos, revisões, estados de liberação e aprovação para uma pasta de projeto |
| `DOOR` | `DR` | Colocar uma porta em uma parede. O lado em que você clica é o lado para onde ela abre. |
| `DRAWORDER` |  | Alterar a ordem de desenho: trazer objetos para a frente, enviá-los para trás, ou colocá-los acima ou abaixo de outros objetos. |
| `DUPLICATE` | `DUP` | Uma cópia que se move com o ponteiro: clique para depositá-la (Ctrl+D) |
| `DWGPROPS` | `DRAWINGPROPS` | As propriedades do desenho: título, autor e o restante, e seus próprios pares de nome e valor |
| `DXFOUT` |  | Baixar o desenho como DXF R12 (Salvar mantém seu próprio formato) |
| `EATTEDIT` | `DDATTE` | Editar os atributos de uma referência de bloco: valores, texto e propriedades, um atributo de cada vez |
| `EDITFADE` |  | Mostrar, esmaecer ou ocultar o restante do desenho enquanto você trabalha dentro de uma viewport de folha ou edita um bloco no local. |
| `ELLIPSE` | `EL` | Extremidades do eixo e o outro semieixo |
| `ERASE` | `E`, `DELETE` | Remover objetos |
| `ETRANSMIT` | `ARCHIVE`, `ETR` | ETRANSMIT: empacotar o desenho com o que ele usa em um único zip. |
| `EXPLODE` | `X` | Quebrar polilinhas, blocos e cotas em suas partes |
| `EXPORT` | `EXP` | Salvar uma cópia do desenho em um tipo de arquivo que um complemento grava |
| `EXPORT3D` | `3DEXPORT` | Exportar o modelo 3D: GLB, OBJ ou STL |
| `EXPORTPOINTS` | `EXPPTS` | Gravar pontos, e os pontos de inserção de blocos com um atributo como descrição, em um arquivo CSV ou TXT (PNEZD, PENZD ou XYZ) para programas de BIM e topografia |
| `EXTEND` | `EX` | Alongar objetos para encontrar outros: clique perto de uma extremidade, arraste por vários, ou Shift+clique para aparar |
| `EXTRIM` |  | EXTRIM: escolha uma aresta de corte, depois um lado. Tudo o que cruza a aresta é aparado naquele lado. As peças que seriam removidas aparecem enquanto você move o ponteiro. |
| `EXTRUDE` | `EXT` | Extrudar objetos 2D fechados em sólidos (3D) |
| `FIELD` |  | Colocar um campo em um texto, uma célula de tabela ou um atributo: uma data, o nome do arquivo, o número da folha, uma propriedade do desenho, a área ou comprimento de um objeto, ou uma fórmula |
| `FILL` |  | FILL liga ou desliga os preenchimentos do desenho inteiro. Desligados, hachuras sólidas e de gradiente, polilinhas largas, sólidos e traços aparecem como contornos. |
| `FILLET` | `F` | Arredondar ou esquadrejar o canto entre dois objetos (R raio, P cada canto de uma polilinha, M vários) |
| `FILLMODE` |  | FILLMODE é a configuração de preenchimento como número: 1 liga o preenchimento, 0 o desliga. O mesmo que FILL. |
| `FIND` |  | Localizar e substituir palavras em textos, valores de atributos e textos de cota |
| `FLATTEN` |  | Definir a altura (Z) e a espessura dos objetos selecionados como 0, também nos blocos que eles usam. |
| `FLOOR` |  | Escolher o pavimento onde desenhar, adicionar um, ou mover ou copiar a seleção para um deles. |
| `FLOORLAYERS` |  | Transformar pavimentos em camadas chamadas Floor-Layer, para um arquivo que vai para alguém sem pavimentos. |
| `FLOORS` | `FLR` | Abrir o painel Pavimentos: empilhar pavimentos em um mesmo espaço modelo. |
| `GCCOINCIDENT` |  | Restrição: dois pontos se encontram, ou um ponto permanece sobre um objeto |
| `GCCOLLINEAR` |  | Restrição: duas linhas permanecem sobre uma mesma reta |
| `GCCONCENTRIC` |  | Restrição: dois círculos ou arcos compartilham um centro |
| `GCEQUAL` |  | Restrição: duas linhas permanecem do mesmo comprimento, ou dois círculos/arcos do mesmo raio |
| `GCFIX` |  | Restrição: um ponto ou um objeto inteiro permanece onde está |
| `GCHORIZONTAL` |  | Restrição: uma linha (ou dois pontos) permanece horizontal |
| `GCPARALLEL` |  | Restrição: duas linhas permanecem paralelas |
| `GCPERPENDICULAR` |  | Restrição: duas linhas permanecem em ângulo reto |
| `GCSYMMETRIC` |  | Restrição: dois pontos, linhas ou círculos se espelham em uma linha |
| `GCTANGENT` |  | Restrição: uma linha e um círculo ou arco (ou dois deles) permanecem tangentes |
| `GCVERTICAL` |  | Restrição: uma linha (ou dois pontos) permanece vertical |
| `GDSIN` | `GDS` | Ver um layout de CI (um arquivo de fluxo GDSII): cada camada e tipo de dado como camada de desenho, plano, em unidades do usuário; apenas para ver e medir (protótipo de laboratório) |
| `GEOMCONSTRAINT` | `GCON` | Restrições geométricas: horizontal, vertical, paralela, tangente, coincidente… |
| `GISIMPORT` | `GIS`, `SHPIN` | GISIMPORT: trazer um arquivo shapefile ou GeoJSON para o desenho. |
| `GLBOUT` |  | Exportar o modelo 3D como GLB (glTF) |
| `GRADIENT` | `GD` | Preenche uma área com um gradiente de uma ou duas cores |
| `GRID` |  | Definir a grade: a distância entre as linhas, cada enésima linha como linha principal, LIGADA ou DESLIGADA, ou Auto para seguir o zoom de novo |
| `GRIDMOVE` | `GM` | Mover uma linha de grade e levar o que nela está pendurado: paredes se alongam, pilares, bolhas e etiquetas se movem, cotas acompanham. |
| `GROUP` | `G` | GROUP (G): dar aos objetos selecionados um nome comum. Um clique em um deles seleciona então todos. Enter no nome cria um grupo sem nome. |
| `GROUPEDIT` |  | GROUPEDIT: alterar um grupo. Escolha um dos seus objetos ou informe o Nome, depois Adicionar ou Remover objetos, REName para renomeá-lo, altere sua Descrição, ou diga se um clique o seleciona inteiro. |
| `HATCH` | `H`, `BH`, `BHATCH`, `-HATCH` | Preencher uma área com um preenchimento sólido ou um padrão: clique dentro dela, ou selecione objetos fechados (H) |
| `HATCHEDIT` | `HE` | Alterar uma hachura: padrão, escala, ângulo, origem, e sua ligação a um limite. |
| `HATCHGENERATEBOUNDARY` | `HGB` | Refaz as polilinhas de limite a partir de uma hachura, ligadas a ela ou não |
| `HATCHLIB` | `HPAL`, `HATCHPALETTE` | HATCHLIB abre a biblioteca de hachuras: uma prévia de cada padrão (embutidos, tijolo e madeira em tamanho real, arquivos .pat, os seus próprios e os que este desenho traz). Escolha um para novas hachuras ou para as hachuras selecionadas, carregue ou exporte arquivos .pat, ou edite uma cópia no editor de padrões com uma prévia ao vivo. |
| `HATCHTOBACK` |  | Envia todas as hachuras para trás de tudo o mais. |
| `HELP` | `?` | Esta lista |
| `HIDEOBJECTS` |  | Oculta os objetos selecionados até UNISOLATEOBJECTS. Não é salvo com o desenho. |
| `HISTORY` | `HIST` | HISTORY (HIST): as versões deste desenho — cópias guardadas neste computador quando o Studio o salva, e as versões da nuvem — para abrir, restaurar e comparar com o que mudou, mostrado em cor. |
| `HTMLOUT` | `WEBPAGE` | Salvar o desenho plotado como uma única página da web que abre offline |
| `ID` |  | Coordenadas de um ponto |
| `IMAGE` | `IM` | Informar ao CadCraft os arquivos de imagem que um desenho usa (um DWG guarda apenas onde eles estavam). |
| `IMAGEADJUST` | `IAD` | IMAGEADJUST (IAD): brilho, contraste, esmaecimento, saturação e matiz das imagens selecionadas; Redefinir devolve um valor, ou todos, à imagem como ela veio. |
| `IMAGEATTACH` | `IAT`, `IMAGEATT` | Colocar uma imagem (PNG, JPEG, BMP, GIF ou TIFF) de um arquivo. |
| `IMAGECLIP` | `ICL` | Recortar uma imagem em um retângulo ou polígono, ou remover seu recorte. |
| `IMPORT` | `IMP` | Importar um arquivo de um tipo que um complemento lê, para este desenho |
| `INSERT` | `I`, `DDINSERT` | Colocar um bloco (S escala, R girar); F de um arquivo DWG/DXF, L da biblioteca |
| `INTERSECT` | `IN` | Manter apenas o que os sólidos têm em comum (3D), ou a área que as regiões 2D compartilham |
| `ISODRAFT` |  | ISODRAFT: desenho isométrico ligado ou desligado, ou direto sobre os planos Esquerdo, Superior ou Direito. Enquanto estiver ligado, Orto e rastreamento polar seguem os dois eixos do plano, a grade é desenhada em isométrico, e ELLIPSE tem Isocírculo. |
| `ISOLATEOBJECTS` | `ISOLATE` | Mostra apenas os objetos selecionados; todo o resto deste espaço fica oculto até UNISOLATEOBJECTS. Não é salvo com o desenho. |
| `ISOPLANE` |  | ISOPLANE: escolha o plano isométrico para desenhar: Esquerdo, Superior ou Direito. Enter vai para o próximo, como F5 faz enquanto o desenho isométrico estiver ligado. |
| `JOIN` | `J` | Unir linhas, arcos e polilinhas que se encontram ponta a ponta em uma única polilinha; linhas sobre uma mesma reta em uma única linha (J) |
| `KINDLAYER` | `LAYERBYKIND` | Escolha a camada onde ficam as novas cotas, hachuras, tabelas e outros tipos de objeto (KINDLAYER) |
| `LASER` | `LASERCUT` | Abrir o painel Laser: enviar camadas para uma cortadora ou gravadora a laser (G-code GRBL) |
| `LASSOMODE` |  | Pressionar e arrastar desenha um laço (1) ou um retângulo (0) |
| `LAYDEL` |  | Apagar uma camada e cada objeto nela (no modelo, nas folhas e nos blocos) |
| `LAYER` | `LA`, `DDLMODES`, `LAYERPALETTE`, `CLASSICLAYER` | Abrir o gerenciador de Camadas: cada camada em uma única tabela |
| `LAYERPANEL` |  | Mostrar o painel de camadas |
| `LAYERSTATE` | `LAS` | Estados de camada: salve como cada camada está configurada sob um nome e a restaure depois. LAYERSTATE abre a caixa de diálogo; -LAYERSTATE pergunta na linha de comando. |
| `LAYFRZ` |  | Congela a camada de cada objeto que você escolher |
| `LAYGROUP` | `LG` | Agrupa camadas em pastas no painel Camadas. |
| `LAYISO` |  | Isola as camadas dos objetos selecionados (todas as outras camadas desligadas) |
| `LAYLOCKFADE` |  | Define o quanto os objetos em camadas bloqueadas esmaecem, e se um clique pode selecioná-los. |
| `LAYMCUR` |  | Torna a camada do objeto escolhido a atual |
| `LAYMRG` |  | Mesclar camadas: os objetos delas vão para uma camada de destino, e as camadas mescladas desaparecem |
| `LAYOFF` |  | Desliga a camada de cada objeto que você escolher |
| `LAYON` |  | Liga todas as camadas |
| `LAYOUT` | `LO`, `NEWLAYOUT` | Uma nova folha com legenda e uma viewport |
| `LAYTHW` |  | Descongela todas as camadas |
| `LAYUNISO` |  | Liga de novo as camadas que LAYISO desligou |
| `LAYWALK` |  | Percorre as camadas do desenho, uma de cada vez, em uma pequena janela; o desenho não muda a menos que você peça |
| `LEGACYTEXT` | `TEXTTOUNICODE`, `VNTEXT` | Converte texto digitado com fontes vietnamitas antigas para Unicode. Esse texto já é mostrado como se lê; isto o reescreve de vez, com uma contagem e um passo de desfazer. |
| `LENGTHEN` | `LEN` | Alonga ou encurta linhas, arcos e polilinhas: por uma quantidade, uma porcentagem, até um total, ou arrastando (LEN) |
| `LIBRARY` | `LIB` | O painel da biblioteca: colocar itens, verificar atualizações, créditos |
| `LIMITS` |  | Definir os limites do desenho: ON, OFF, ou os cantos inferior esquerdo e superior direito. Com os limites LIGADOS, pontos fora deles são recusados |
| `LINE` | `L` | Segmentos retos, cada um um objeto próprio |
| `LINETYPE` | `LT`, `CELTYPE` | O tipo de linha que os novos objetos recebem (por camada, por bloco, ou um nomeado) |
| `LINKVIEWS` | `SYNCVIEWS` | Desloca e dá zoom em todos os painéis juntos (divisão de tela), para comparar dois desenhos ou revisões |
| `LISPEDIT` | `VLIDE` | LISPEDIT (ou VLIDE) abre o editor LISP: uma janela para escrever, carregar e testar uma rotina. Carregar no desenho lê cada forma, como carregar o arquivo com APPLOAD faz, e cria seus comandos. Executar seleção avalia as formas selecionadas, ou a forma em que está o cursor. O console mostra o que a rotina imprimiu e cada erro com sua linha. O parêntese correspondente é marcado enquanto você digita, e Enter recua a nova linha. Novo, Abrir e Salvar trabalham com um arquivo .lsp. As listas ao lado do texto mostram as funções que a rotina define, as que ela chama e que este LISP ainda não tem, e todas as que ele tem. A janela não bloqueia o desenho, então uma rotina pode pedir pontos; Parar ou Esc encerra uma rotina em execução. |
| `LIST` | `LI`, `LS` | Descrever objetos no histórico |
| `LTSCALE` | `LTS` | A escala de tipo de linha do desenho (cada traço e espaço é multiplicado por ela) |
| `LWDISPLAY` | `LWT` | Mostrar ou ocultar espessuras de linha na tela (o botão LWT na barra de status) |
| `LWEIGHT` | `LW`, `LINEWEIGHT` | A espessura de linha que os novos objetos recebem (por camada, por bloco, padrão, ou mm) |
| `MAKEVIEWPORT` | `MKVP` | Criar uma viewport a partir de um retângulo no espaço modelo: escolha ou desenhe o retângulo, escolha a folha (ou Nova) e a escala, e a viewport mostra exatamente aquela janela nessa escala. Você também pode clicar com o botão direito em um retângulo e escolher Criar viewport. |
| `MAPLAYERS` | `ML`, `GEOMAP` | camadas de mapa sob o espaço modelo: o sistema de coordenadas do desenho, blocos, WMS, WMTS, ArcGIS, imagens |
| `MARKMENU` |  | Abre o menu de marcação, um anel de comandos no ponteiro (também Alt+M); ativado em Configurações |
| `MASSPROP` |  | MASSPROP: propriedades de seção de regiões e objetos fechados: área, perímetro, centroide, momentos e produto de inércia, raios de giração e os eixos principais. Exato para linhas e arcos. Pode gravar o relatório em um arquivo de texto. |
| `MATCHPROP` | `MA`, `PAINTER` | Corresponder propriedades: copiar camada, cor e mais de um objeto para outros (MA) |
| `MEASURE` | `ME` | MEASURE (ME): uma marca a cada comprimento dado ao longo de uma linha, arco, círculo, polilinha, spline ou elipse, a partir da extremidade mais próxima do seu clique. Pontos, ou com Bloco, um bloco em cada marca. |
| `MEASUREGEOM` | `MEA` | Medir uma distância, um raio, um ângulo ou uma área (MEA) |
| `MINSERT` |  | MINSERT: colocar um bloco em linhas e colunas de uma só vez. Cada um é uma referência própria, então você pode mover ou apagar qualquer um deles. |
| `MIRROR` | `MI` | Espelhar objetos em uma linha |
| `MLEADER` | `MLD`, `MLEAD` | Multichamada: uma seta, uma linha de chamada e uma nota, como um único objeto (MLD) |
| `MLEADERALIGN` | `MLA` | Alinha multichamadas com uma delas em uma direção, a espaçamento igual, ou distribuídas entre dois pontos (MLA) |
| `MLEADERCOLLECT` | `MLC` | Reúne várias multichamadas em uma: seus blocos em uma linha ou coluna, ou suas notas uma sob a outra (MLC) |
| `MLEADEREDIT` | `MLE` | Adicionar linhas de chamada a uma multichamada ou removê-las; alternar seu conteúdo entre texto e um bloco (MLE) |
| `MLINE` |  | Desenhar linhas paralelas juntas, unidas nos cantos. |
| `MODELBG` | `MBG` | MODELBG define a cor da área de desenho no espaço modelo: seguir o tema, branco, cinza, preto ou uma cor própria. A mira, as cores de seleção e as marcas de snap mudam para continuar visíveis sobre ela. As folhas mantêm o tema. A escolha fica neste navegador, não no desenho. |
| `MOVE` | `M` | Mover objetos por um ponto-base e um segundo ponto |
| `MSPACE` | `MS` | Trabalhar no modelo por meio de uma viewport da folha aberta (ou clicar duas vezes dentro da viewport). |
| `MTEXT` | `MT`, `T` | Texto de parágrafo: arraste sua largura, depois digite no local; Enter inicia um novo parágrafo (T) |
| `MVIEW` | `MV` | Uma viewport sobre o modelo, em uma folha |
| `NAMEDVIEW` | `NV`, `VIEWS` | Vistas nomeadas: salvar a vista na tela (ou uma janela) sob um nome e voltar a ela (NV) |
| `NCOPY` |  | Copiar objetos de uma referência de bloco ou de um desenho vinculado para o desenho, sem explodi-lo. |
| `NEARBY` |  | Dizer o que está perto do cursor, o mais próximo primeiro, com a distância e o lado. |
| `NEW` |  | Iniciar um novo desenho |
| `OBJECTSCALE` | `OBJSCALE` | Escalas de anotação de textos e cotas anotativos: adicionar uma escala, apagar uma, adicionar a escala atual, ou listá-las (cada viewport os mostra no tamanho para a própria escala) |
| `OBJOUT` |  | Exportar o modelo 3D como OBJ |
| `OFFICESTANDARD` | `OFFSTD` | O padrão do escritório: alturas de texto no papel, camadas, campos de legenda e modelos em um único registro. Mostra o que está em vigor e de onde vem; Importar um registro .json para este desenho, adicionar as camadas do escritório que o desenho não tem, listar os campos da legenda. |
| `OFFSET` | `O` | Cópias paralelas a uma distância |
| `OFFSETGAPTYPE` |  | OFFSETGAPTYPE: como OFFSET fecha as folgas nos cantos externos de uma polilinha. 0 estende os segmentos, 1 adiciona um arco, 2 adiciona um corte reto. Mantido nesta sessão. |
| `OLELIST` | `OLES` | Listar os objetos OLE que um desenho contém e colocar uma cópia da imagem de um deles onde você escolher |
| `OPEN` |  | Abrir um DWG ou DXF deste computador |
| `OPENIN3D` |  | Abrir este desenho no aplicativo de modelagem 3D, em uma nova guia (nada é enviado) |
| `OPENING` |  | Escolher uma porta ou janela de uma parede: a parede e essa abertura são selecionadas, e Propriedades mostra a abertura em sua própria página. Clicar em uma abertura faz o mesmo. |
| `OPENINGMODE` |  | Escolher o que as portas e janelas de uma parede fazem quando você a estica: seguir seu início, ou permanecer onde estão a menos que sejam escolhidas com a parede. |
| `OPTIONKEYS` | `OPTKEYS` | Dar aos comandos letras de opções próprias (ARRAY.PO, P), em um único arquivo de texto |
| `ORIGINMARK` | `OMK` | ORIGINMARK mostra ou oculta um pequeno marcador na origem do desenho, o ponto 0,0 do sistema de coordenadas do mundo. Vem desligado por padrão. A escolha fica neste navegador. |
| `OSNAP` | `DDOSNAP`, `OSNAPSETTINGS`, `SHORTCUTMENU` | Abrir o menu de snap de objeto: escolha quais snaps estão ativos. Também um clique com o botão direito em Snap na barra de status. |
| `OVERKILL` |  | Apagar objetos duplicados e mesclar linhas e arcos sobrepostos ou ponta a ponta, dentro de uma tolerância. |
| `PAGESETUP` | `PSETUP` | Configurações de página: ajustes de plotagem nomeados (papel, o que plotar, escala, deslocamento, tabela de estilos de plotagem, caneta) mantidos no desenho. Criar, alterar, apagar, definir uma como atual para uma folha, copiá-las de outro desenho e adicionar tamanhos de papel com margens |
| `PARAMETERS` | `PAR`, `PARAMETERSMANAGER`, `PARAM` | O painel Parâmetros: parâmetros de usuário e restrições dimensionais em uma só tabela |
| `PARTSLIST` | `PLIST` | Uma tabela de lista de peças com cada peça padrão e perfil de aço colocado a partir da Biblioteca |
| `PASTEAREA` | `PAREA` | Colar uma área copiada no MarkupCraft (Copiar área) em seu tamanho verdadeiro, como imagem. |
| `PASTEBLOCK` |  | PASTEBLOCK: colar o que você copiou como um único bloco. O bloco recebe um nome próprio; RENAME dá o seu. |
| `PASTECLIP` |  | Colar a área de transferência: ela segue o cursor; clique onde deve ir (Ctrl+V) |
| `PASTEORIG` |  | Colar a área de transferência nas coordenadas de onde foi copiada (Ctrl+Shift+V) |
| `PBEXPORT` | `PBX` | PBEXPORT: salvar um bloco e seus parâmetros como arquivo de item da Biblioteca. |
| `PBLOCK` | `PARAMBLOCK`, `PBK` | PBLOCK: dizer o que os parâmetros de um bloco fazem. Adicionar ações (esticar, mover, girar, escalar, espelhar, matriz, matriz polar), grips, tabelas de tamanhos e os valores que um parâmetro assume. Crie os parâmetros antes com BPARAMS. |
| `PDF` |  | Informar ao CadCraft os arquivos PDF que os subjacentes do desenho usam |
| `PDFADJUST` |  | Esmaecer, ajustar contraste, monocromático ou desligar um subjacente PDF |
| `PDFATTACH` | `PDFATT` | Anexar uma página PDF como subjacente (PDFATTACH) |
| `PDFCLIP` |  | Recortar um subjacente PDF em um retângulo ou polígono |
| `PDFIMPORT` | `PDFIM` | Transformar as linhas, preenchimentos e textos de uma página PDF em objetos do desenho (PDFIMPORT) |
| `PDFLAYERS` |  | Ligar ou desligar as camadas de um subjacente PDF |
| `PEDIT` | `PE` | Editar uma polilinha: fechar, abrir, unir, largura, ajustar curva, curva spline, descurvar, geração de tipo de linha, inverter; linhas, arcos e splines podem virar polilinhas |
| `PENPRESSURE` |  | Se a pressão de um traço de caneta define a espessura de linha do que SKETCHFIX e SKETCHLIVE fazem (ligada por padrão). Mantido neste navegador. |
| `PHOTOSKETCH` | `PSK` | Transforma uma foto de um esboço à mão em papel em linhas e arcos em uma escala, endireitando a perspectiva e dando a cada cor de caneta a sua própria camada. |
| `PICKSTYLE` |  | PICKSTYLE: se selecionar um objeto de um grupo seleciona o grupo inteiro (1, a configuração inicial) ou apenas aquele objeto (0). Mantido nesta sessão. |
| `PLAN` |  | Gira a vista para que o eixo X do UCS (UCS atual, um Ucs salvo, ou o Mundo) fique nivelado na tela. Nada no desenho se move. |
| `PLINE` | `PL` | Uma polilinha de segmentos de linha e arco |
| `PLINECONVERTMODE` |  | Como uma spline vira polilinha em SPLINEDIT e PEDIT: 0 segmentos de linha curtos (você informa os segmentos por vão), 1 arcos (você informa uma tolerância; muito menos segmentos) |
| `PLINECONVERTTOL` |  | A maior distância entre uma spline e os arcos que a substituem quando PLINECONVERTMODE é 1 |
| `PLOT` | `PRINT`, `PUBLISH`, `EXPORTPDF` | Plotar em PDF: uma folha, ou o modelo em uma escala |
| `PLOTSTYLES` | `STYLESMANAGER`, `PSTABLES` | Tabelas de estilos de plotagem: definir como cada cor imprime (cor, preto, cinza, tinta, espessura de linha); mantidas com o desenho (STYLESMANAGER) |
| `POINT` | `PO` | Objetos de ponto |
| `POINTCLOUD` | `PC` | a nuvem de pontos anexada: fatiar, altura, espessura, cor, tamanho, visível, zoom, desanexar |
| `POINTCLOUDATTACH` | `PCATTACH`, `POINTCLOUDATT` | anexar uma nuvem de pontos (LAS, LAZ, XYZ, PTS) sob o desenho |
| `POLARANG` |  | O passo de rastreamento polar em graus (90, 45, 30, 22.5, 15 …) |
| `POLYGON` | `POL` | Um polígono regular |
| `PRESSPULL` |  | Empurrar ou puxar uma face de um sólido (3D) |
| `PREVIEWFILE` | `PVF` | PREVIEWFILE: ver as imagens de prévia salvas em arquivos DWG e DXF, depois abrir uma. |
| `PROPERTIES` | `PR`, `PROPS`, `CH`, `MO`, `DDMODIFY` | Abrir o painel Propriedades (também Ctrl+1, ou clicar duas vezes em um objeto) |
| `PROPERTIESCLOSE` | `PRCLOSE` | Recolher o painel Propriedades até a borda da janela |
| `PSPACE` | `PS` | Sair da viewport em que você trabalha e voltar à folha (ou clicar duas vezes fora dela). |
| `PUBLISH` | `-PUBLISH` | Plotar várias ou todas as folhas em um único PDF (uma página e um marcador por folha) |
| `PURGE` | `PU` | Remover definições de bloco que nada usa |
| `QDIM` |  | Cota rápida: cotar vários objetos de uma vez (contínua, de base, escalonada, ordenada, raio ou diâmetro) |
| `QPMODE` | `QP` | Propriedades rápidas pelo cursor, ligadas ou desligadas |
| `QRCODE` |  | Colocar um código QR para um texto ou um link como geometria comum que plota, exporta e grava. Selecione um código e execute QRCODE de novo para alterar seu texto. |
| `QSELECT` | `QS` | Seleção rápida: cada objeto de um tipo cuja camada, cor, tamanho ou nome coincide (QS) |
| `RASTERSNAP` |  | Ligar ou desligar o snap nas linhas de folhas digitalizadas. |
| `RAY` |  | Semirreta: uma linha de construção a partir de um ponto, sem fim em um sentido. |
| `RECOVER` |  | Abre um DXF ou DWG danificado: pula o que não pode ser lido em vez de recusar o arquivo, informa o que foi pulado, depois verifica e corrige o desenho como AUDIT faz. |
| `RECTANG` | `REC`, `RECTANGLE` | Uma polilinha fechada a partir de dois cantos |
| `REDLINE` | `RDL` | Marcação para revisão: ler um pacote de marcações do MarkupCraft, aceitar ou rejeitar cada alteração, marcar as aceitas com uma nuvem de revisão e um registro de revisões, e salvar o arquivo de respostas (RDL) |
| `REDO` |  | Refazer o que foi desfeito |
| `REFCLOSE` |  | Concluir a edição de um bloco no local: salvá-lo, ou descartar as alterações |
| `REFEDIT` |  | Editar um bloco no local, onde está uma referência dele, com o restante do desenho esmaecido, mostrado ou oculto como você escolher; REFCLOSE salva |
| `REGAPP` |  | Registrar um nome de aplicativo para que dados estendidos possam ser anexados sob ele. Enter sozinho lista os nomes registrados. |
| `REGEN` | `RE` | Reconstruir o que está desenhado nesta guia a partir do desenho |
| `REGENALL` | `REA` | Reconstruir o que está desenhado em cada guia, painel e desenho aberto |
| `REGION` | `REG` | REGION (REG): criar regiões planas a partir de objetos fechados, ou de linhas, arcos e polilinhas que fecham um laço ponta a ponta. UNION, SUBTRACT e INTERSECT então combinam regiões, e MASSPROP dá suas propriedades de seção. |
| `REGISTERSCANS` | `REGSCAN`, `SCANREG` | Registrar várias varreduras: posicioná-las em um quadro por pares de pontos escolhidos ou coordenadas de alvos, refinar com ICP, salvar o registro como um pequeno arquivo de projeto e gravar a nuvem registrada como um único arquivo LAS ou E57 |
| `REINIT` |  | Recarregar seu arquivo de aliases |
| `RENAME` | `-RENAME`, `REN` | Renomear uma camada ou um bloco (cada objeto ou referência acompanha) |
| `REVCLOUD` | `RC` | Nuvem de revisão: arredondar um retângulo, um polígono, um caminho à mão livre ou um objeto (RC) |
| `REVOLVE` | `REV` | Girar objetos 2D fechados em torno de um eixo, transformando-os em sólidos (3D) |
| `ROTATE` | `RO` | Girar objetos em torno de um ponto-base |
| `SAMPLES` | `SAMPLE` | Abrir um dos desenhos de exemplo do CadCraft (um conjunto arquitetônico, um como construído) para aprender com ele |
| `SAVE` | `QSAVE` | Baixar o desenho em seu formato (DWG ou DXF) |
| `SAVEAS` |  | Baixar o desenho como DWG ou DXF: escolha qual |
| `SAYSEL` |  | Diz o que está selecionado, uma frase por objeto. |
| `SCALE` | `SC` | Escalar objetos em torno de um ponto-base |
| `SCALELISTEDIT` | `SCALELIST` | Adicionar, editar e apagar as escalas próprias do desenho; aparecem nas listas de escalas de viewport e de plotagem e são salvas no arquivo (SCALELIST) |
| `SCANALIGN` | `SCL` | Alinhar uma folha digitalizada a dois pontos: mover, girar e, se escolher, escalar. |
| `SCANATTACH` | `SCA`, `SCANIMAGE` | Inserir um desenho digitalizado: um PNG, JPEG ou TIFF (uma página ou todas as páginas de um arquivo de várias páginas) ou uma página PDF que seja uma imagem. |
| `SCANCLEAN` | `SCC` | Tornar uma folha digitalizada em preto e branco e remover manchas. |
| `SCANCROP` | `SCR` | Recortar uma folha digitalizada em uma janela. |
| `SCANDESKEW` | `SCD` | Encontrar o ângulo em que as linhas longas de uma folha digitalizada estão e girar a folha em esquadro quando você aceitar o ângulo. |
| `SCANERASE` | `SCE` | Apagar uma área de uma folha digitalizada: um retângulo, um polígono ou um laço. |
| `SCANINFO` | `SCI` | Mostrar o arquivo original de uma folha digitalizada e os passos tomados desde então. |
| `SCANSCALE` | `SCS` | Escalar uma folha digitalizada: escolha dois pontos nela e digite a distância verdadeira entre eles. |
| `SCANTRACE` | `SCT` | Transformar uma folha digitalizada em linhas e arcos em uma nova camada, com a tolerância que você definir. Texto e hachuras ficam como raster. |
| `SELALL` |  | SELALL adiciona cada objeto que você pode editar. |
| `SELARC` |  | SELARC adiciona cada arco. |
| `SELBLOCK` | `SELINSERT` | SELBLOCK adiciona cada referência de bloco. |
| `SELCIRCLE` |  | SELCIRCLE adiciona cada círculo. |
| `SELCOLOR` | `SELCOLOUR` | SELCOLOR adiciona cada objeto desenhado em uma cor que você digita ou escolhe de um objeto. |
| `SELCRV` | `SELCURVE` | SELCRV adiciona cada arco, círculo, elipse, polilinha e spline. |
| `SELDIM` |  | SELDIM adiciona cada cota. |
| `SELDUP` | `SELDUPLICATES` | SELDUP adiciona as cópias extras de objetos desenhados duas ou mais vezes (as que OVERKILL apagaria); a primeira de cada um fica de fora. |
| `SELECT` |  | Selecionar objetos agora (para P, Anterior, no próximo comando) |
| `SELECTALL` | `AI_SELALL` | Selecionar cada objeto que você pode editar nesta guia (Ctrl+A) |
| `SELECTSIMILAR` | `SIM` | Selecionar cada objeto como os que você escolher: mesmo tipo, camada e cor (SIM) |
| `SELHATCH` |  | SELHATCH adiciona cada hachura. |
| `SELINVERT` |  | SELINVERT seleciona o que não está selecionado agora. |
| `SELLAST` |  | SELLAST adiciona o último objeto desenhado. |
| `SELLAYER` |  | SELLAYER adiciona cada objeto de uma camada que você digita ou escolhe de um objeto. |
| `SELLINE` |  | SELLINE adiciona cada linha que você pode editar à seleção. |
| `SELNONE` |  | SELNONE limpa a seleção. |
| `SELPOINT` |  | SELPOINT adiciona cada ponto. |
| `SELPOLY` | `SELPOLYLINE` | SELPOLY adiciona cada polilinha. |
| `SELPREV` | `SELPREVIOUS` | SELPREV adiciona os objetos da seleção anterior. |
| `SELTEXT` |  | SELTEXT adiciona cada texto e texto de parágrafo. |
| `SHAPEFILL` | `SFILL` | SHAPEFILL dá a formas fechadas um preenchimento próprio: sólido, um padrão de hachura, tijolo ou madeira em tamanho real, ou nenhum. O preenchimento é uma hachura ligada à sua forma, então selecionar a forma seleciona o preenchimento, e mover, esticar e apagar a forma faz o mesmo com o preenchimento. Um arquivo o mantém como uma polilinha e uma hachura ligada. RECTANG e PLINE têm a mesma opção Preencher. |
| `SHEETSET` | `SSM`, `SHEETSETMANAGER` | Mostra o painel Conjunto de folhas: folhas de vários desenhos, numeradas, publicadas como um único PDF. |
| `SHORTCUTS` | `KEYS` | Dar a qualquer comando uma tecla própria (Ctrl ou Alt com uma letra, ou uma tecla de função livre), mantida neste navegador ou aplicativo de desktop. |
| `SHXFONTS` | `SHX` | Dar ao CadCraft fontes SHX de uma pasta ou arquivos, para que estilos de texto que as nomeiem sejam desenhados nelas (listar, remover, inverter) |
| `SKETCHFIX` | `SKF` | Desenhe traços à mão livre; cada um vira uma linha, círculo, arco, retângulo ou polilinha limpa, em esquadro e unida às outras. |
| `SKETCHLIVE` | `SKL` | Esboce com uma caneta: cada traço vira uma linha, círculo, arco ou retângulo precisos ao levantar a caneta, encaixados no desenho, com seu tamanho para digitar por cima. |
| `SPLINE` | `SPL` | Desenhar uma spline por pontos (ou com um polígono de controle), ou transformar uma polilinha em uma |
| `SPLINEDIT` | `SPE` | Editar uma spline: pontos de ajuste, pontos de controle e pesos, abrir ou fechar, inverter, ou convertê-la em polilinha |
| `SPLIT` |  | Dividir a área de desenho em painéis (como VPORTS no modelo; também a partir de uma folha) |
| `STEELMEMBER` | `SMEMBER` | Uma peça de aço em 3D a partir de um perfil padrão: dois pontos (uma viga) ou um ponto-base e uma altura (Pilar) |
| `STLOUT` |  | Exportar o modelo 3D como STL (milímetros) |
| `STRETCH` | `S` | Esticar: arraste uma janela de cruzamento sobre as extremidades para mover; o que está dentro se move, o resto permanece (S) |
| `STYLE` | `ST`, `TEXTSTYLE`, `DDSTYLE` | Estilos de texto: a fonte, altura, largura e inclinação que o novo texto recebe (a caixa de diálogo; -STYLE na linha de comando) |
| `SUBTRACT` | `SU` | Retirar sólidos de outros (3D), ou regiões 2D de regiões |
| `SWBOUT` | `SWMACRO` | Baixar uma macro para SolidWorks (.swb) que reconstrói o modelo como um único esboço restringido |
| `SWEEP` |  | Varrer objetos 2D fechados ao longo de um caminho (linha, polilinha, arco, círculo) em sólidos (3D) |
| `TABLE` | `TB` | Criar uma tabela: linhas e colunas, ou a partir de células de planilha da área de transferência ou de um arquivo CSV |
| `TABLEDIT` | `TABLEEDIT`, `TABEDIT` | Editar uma tabela: digitar em uma célula, inserir e apagar linhas e colunas, tamanhos, células mescladas, alinhamento |
| `TABLEEXPORT` |  | Salvar o que uma tabela mostra como arquivo CSV |
| `TABLEPASTE` | `PASTETABLE` | Criar uma tabela a partir de células de planilha da área de transferência |
| `TABLESTYLE` | `TS` | Estilos de tabela: alturas de texto, alinhamento, margem e bordas para as linhas de título, cabeçalho e dados |
| `TAGS` |  | Etiquetas em referências de bloco: definir uma etiqueta (tipo, valores permitidos, blocos a que se aplica), defini-la nas referências selecionadas, e listá-las como uma tabela que você pode salvar como CSV |
| `TEXT` | `DT`, `DTEXT` | Texto de linha única; Enter inicia a próxima linha |
| `TEXTEDIT` | `ED`, `DDEDIT` | Editar texto no local: escolha um texto (ou clique duas vezes nele) (ED) |
| `TEXTMASK` | `TMASK` | Colocar uma máscara de fundo atrás de textos (o fundo do desenho ou uma cor), ou removê-la. |
| `TEXTPATH` | `ARCTEXT`, `TEXTONPATH` | Colocar texto ao longo de uma linha, arco, círculo, polilinha, spline ou elipse: lado, folga, justificação (inclusive Ajustar), espaçamento entre letras, inverter. Cada letra é um texto de linha única comum, agrupado. |
| `TEXTTOFRONT` |  | Trazer todo texto, cotas e linhas de chamada para a frente de tudo o mais. |
| `TOOLBAR` |  | Escolher o que os botões da barra mostram: ícones e texto, só ícones, ou só texto (Ctrl+F1) |
| `TOOLBARDOCK` | `TBDOCK` | Colocar a barra de ferramentas no topo, base, esquerda ou direita da janela |
| `TOOLBARROWS` |  | Escolher quantas linhas a barra usa: ajustar, 2, ou 1 (Shift+Ctrl+F1) |
| `TOPAREA` |  | Deixar as barras acima do desenho padrão ou compactas |
| `TOUCHCROSSHAIR` | `TCX` | Mira deslocada para desenhar com o dedo: um dedo move uma mira que fica acima e ao lado dele, para que o dedo não cubra o ponto escolhido. Tirar o dedo não escolhe nada; o botão Clique ou um toque com um segundo dedo escolhe na mira, e manter Clique pressionado enquanto se move arrasta. Um toque longo ou o botão Enter é Enter. Dois dedos deslocam e dão zoom. Opções: ON, OFF, Auto (ligada só onde um dedo é o único ponteiro), Distância, Lado. |
| `TOUR` | `TUTORIAL` | Refazer o tour de seis passos do primeiro desenho |
| `TRIM` | `TR` | Cortar objetos até onde outros se cruzam: clique em uma peça, arraste por várias, ou Shift+clique para estender |
| `TRIMEXTENDMODE` |  | Como APARAR e ESTENDER começam: 1 Rápido (cada objeto é uma aresta de corte ou limite), 0 Padrão (escolha as arestas primeiro) |
| `TTR` |  | Um círculo tangente a dois objetos, com um raio que você informa (o mesmo que CIRCLE T). |
| `TURNLEFT` |  | Gira a vista 90° para a esquerda (anti-horário): UCS Z -90, e a vista acompanha. Nada no desenho se move. |
| `TURNRIGHT` |  | Gira a vista 90° para a direita (horário): UCS Z 90, e a vista acompanha. Nada no desenho se move. |
| `TURNWORLD` |  | De volta ao mundo: UCS Mundo, e a vista fica nivelada de novo. |
| `TWEEN` | `TW` | Criar curvas intermediárias entre duas curvas: quantas, pareadas por parâmetro ou por comprimento de arco, opcionalmente reajustadas com menos pontos de controle. As novas curvas são splines. |
| `TXT2MTXT` | `T2M` | Une textos de linha única em um único texto de parágrafo, de cima para baixo. |
| `UCS` |  | Seu próprio sistema de coordenadas: uma origem e um eixo X (origem, ângulo Z, 3 pontos, OBjeto, Anterior, Mundo, NAmed). Pontos digitados, orto, rastreamento polar, a grade e novos textos o seguem; a vista gira para que o eixo X fique nivelado. Nada no desenho se move. |
| `UNDO` | `U` | Desfazer o último comando |
| `UNGROUP` |  | UNGROUP: desfaz grupos. Selecione objetos dos grupos, ou informe um Nome. Os objetos permanecem no desenho. |
| `UNION` | `UNI` | Unir sólidos em um só (3D), ou regiões 2D em uma região |
| `UNISOLATEOBJECTS` | `UNISOLATE`, `UNHIDE` | Mostrar de novo todo objeto oculto por ISOLATEOBJECTS ou HIDEOBJECTS. |
| `UNITS` | `UN`, `DDUNITS` | Como os comprimentos são mostrados e digitados: decimal, pés e polegadas, frações (UN) |
| `UPDATEFIELD` | `UPDATEFIELDS` | Recalcular os campos, e escolher quando eles se atualizam sozinhos |
| `USDOUT` |  | Exportar o modelo 3D como USD (texto .usda, binário .usdc ou um pacote .usdz) |
| `VIEW` | `-VIEW`, `V` | Vistas 3D padrão, em perspectiva ou paralelas (3D) |
| `VIEWBASE` | `FLATSHOT` | Colocar uma vista 2D plana dos sólidos 3D (frontal, superior, lateral ou isométrica, linhas ocultas tracejadas) em uma folha ou no modelo |
| `VIEWLABEL` | `VL` | Um título de vista em uma folha que mostra o nome da vista da sua viewport, e muda com ela. |
| `VOICE` |  | Ligar ou desligar comandos falados. Eles são reconhecidos neste computador. |
| `VPCLIP` |  | Recorta uma viewport de folha em um objeto fechado ou um polígono desenhado; Delete a torna um retângulo de novo |
| `VPLAYER` |  | Congelar ou descongelar camadas apenas em algumas viewports (Congelar, Descongelar, Redefinir), e escolher em quais novas viewports começam congeladas (Vpvisdflt). |
| `VPORTS` | `VIEWPORTS` | Dividir a área de desenho em painéis, cada um com sua própria vista (em uma folha: uma viewport, como MVIEW) |
| `VPVIEW` |  | Define o que uma viewport mostra: escolha uma janela no modelo |
| `VSCURRENT` | `VS`, `SHADEMODE` | Estilo visual da vista 3D: sombreado, arestas, linha oculta, estrutura de arame, raio X |
| `WALL` | `WA` | Desenhe paredes 2D como uma polilinha. Elas se unem e carregam portas e janelas. |
| `WALLARC` | `WARC` | Desenhe um arco de paredes. Paredes de planta são retas, então o arco é desenhado como pequenas paredes retas (15 graus cada) que se unem. |
| `WALLDELSEG` |  | Apaga um trecho de uma parede entre dois pontos. O que sobra fica como uma ou duas paredes. |
| `WALLDIM` |  | Digite um novo valor para uma cota: a parede na sua extremidade distante se move em esquadro consigo mesma, a parede na primeira extremidade permanece, e as paredes unidas a ela seguem. Quando uma extremidade está em uma porta ou janela, essa porta ou janela desliza ao longo da parede. |
| `WALLDISJOIN` |  | Escolha uma parede perto de uma extremidade para desabilitar as uniões nessa extremidade: a extremidade é desenhada em esquadro e nada a segue. Escolha de novo para permitir. |
| `WALLGRID` |  | Trava uma parede em uma linha de grade: ao longo dela, ou com uma extremidade sobre ela. Mova a linha com GRIDMOVE e a parede segue. |
| `WALLHOLD` |  | Alinhar e travar: uma parede mantém seu lugar em relação a outra (sobre a linha dela, ou na distância que tem). Se uma se move, a outra segue. |
| `WALLHOLDDIM` |  | Trava a distância entre duas paredes paralelas. Se uma se move, a outra segue para mantê-la. |
| `WALLHOLDS` |  | Listar os travamentos das paredes. |
| `WALLJOIN` | `WJ` | Unir duas paredes: ambas vão até onde suas linhas de centro se encontram e formam um canto, ou uma termina sobre a outra formando um T. Clique em cada parede na parte que deseja manter. |
| `WALLJOINS` |  | Dar a cada parede de um desenho antigo o seu id e guardar as uniões entre elas. Isso também acontece na primeira alteração que você fizer. |
| `WALLJOINSTYLE` |  | Clique em um canto onde duas paredes se encontram ponta a ponta para mudar como ele é desenhado: meia-esquadria, topo, esquadrejar. T alterna qual parede passa por dentro. |
| `WALLOFFSET` | `WO` | Mover uma parede em esquadro consigo mesma por uma distância (as paredes unidas a ela seguem), ou fazer uma cópia nessa distância. |
| `WALLPICK` |  | Criar paredes sobre uma linha ou polilinha no desenho, com as linhas unidas a ela se você disser Sim. |
| `WALLPOLY` | `WP` | Desenhar paredes ao redor de um polígono regular de 3 a 64 lados, como POLYGON. |
| `WALLRECT` | `WR` | Desenhar quatro paredes unidas a partir de dois cantos opostos, como RECTANG. |
| `WALLREJOIN` |  | Tornar duas partes de uma parede uma parede única de novo. A primeira mantém seu lugar no desenho. |
| `WALLROT` |  | Desenhar quatro paredes unidas como um retângulo girado em qualquer ângulo: o primeiro lado, depois até onde vai o outro lado. |
| `WALLSPLIT` | `WS` | Dividir uma parede em duas em um ponto ou onde outra parede a cruza. As partes permanecem unidas, a menos que você peça uma folga ou extremidades livres. Portas e janelas vão com sua parte. |
| `WALLSPLITGAP` |  | Dividir uma parede deixando uma folga: digite a folga, escolha a parede, depois o ponto. As partes têm extremidades livres e podem ser unidas de novo. |
| `WALLSTRETCH` |  | Esticar com uma janela: as extremidades de paredes dentro dela se movem, paredes inteiramente dentro se movem por inteiro, e paredes que encostam em seus lados deslizam com elas. |
| `WALLTAN` |  | Continuar uma parede com um arco que sai dela ao longo da parede (desenhado como pequenas paredes retas). |
| `WALLTRACE` |  | Criar paredes ao redor da menor área fechada de linhas e paredes em volta do ponto que você clica. |
| `WALLUNHOLD` |  | Retirar os travamentos de uma parede (e os travamentos de outras paredes a ela). |
| `WBLOCK` | `W`, `-WBLOCK` | Gravar um bloco, alguns objetos ou o desenho inteiro em um novo arquivo DWG ou DXF (W) |
| `WEDGE` | `WE` | Uma cunha: dois cantos e uma altura; ela desce a partir do primeiro canto (3D) |
| `WHEREAMI` | `WHERE` | Diz onde está o cursor. |
| `WHOHAS` |  | Diz quem tem um desenho aberto. O CadCraft Studio mantém um pequeno arquivo de bloqueio ao lado de cada desenho aberto (Plan.dwg.cclock: quem, desde quando, qual versão) e o remove ao fechar. Opções: Atual (o desenho aberto), Arquivo (escolher um), Pasta (cada desenho de uma pasta que esteja aberto em algum lugar; isso também permite que o Studio mantenha arquivos de bloqueio nessa pasta), Caminho (digitar um), Nome (o nome que os outros veem). Um bloqueio que não é atualizado há cinco minutos é considerado obsoleto. Não disponível em um navegador. |
| `WINDOW` | `WN` | Colocar uma janela em uma parede. |
| `XATTACH` | `XA` | Vincular outro DWG ou DXF a este desenho, mostrado somente leitura (XREF os lista e os recarrega) |
| `XCLIP` | `XC` | Recortar referências de bloco e desenhos vinculados em um retângulo ou polígono, ou remover o recorte. |
| `XDATA` |  | Adicionar, substituir, alterar ou remover dados estendidos de um aplicativo nos objetos selecionados. Os itens são texto, reais, inteiros, pontos, nomes de camadas, identificadores e chaves de controle. |
| `XDLIST` | `XDL` | Listar os dados estendidos dos objetos selecionados, por nome de aplicativo. |
| `XLINE` | `XL` | Linha de construção, sem fim nos dois sentidos: por dois pontos, horizontal, vertical, em um ângulo, bissetriz de um ângulo, ou deslocada de uma linha. |
| `XREF` | `XR`, `-XREF` | Desenhos vinculados (referências externas): listar, anexar, recarregar, unir, desanexar |
| `ZOOM` | `Z` | Extensão, ou uma janela |
