---
title: Novidades da versão 0.9 (anteriores)
summary: Hachuras que seguem o seu limite, grupos de camadas, pavimentos empilhados, paredes inteligentes 2D com portas e janelas, estilos de texto e um editor de texto formatado, uma linha de comando flutuante, encaixe à grade, dez formas de desenhar um arco, e o painel Documentos.
keywords: novidades 0.9, versão anterior, novidades, 0.9, notas de versão, changelog, hachura, hachura associativa, hachuraedit, arquivo pat, arquivo de padrão, grupos de camadas, laygroup, pavimentos, pavimentos empilhados, floorlayers, paredes inteligentes, parede, porta, janela, ferramentas de parede, estilo de texto, style, editor de mtext, texto de parágrafo, formatação, linha de comando flutuante, linha de comando, topo, compacta, encaixe à grade, grade, f9, arco, painel documentos, fazer check-out, tamanhos de aço do Reino Unido, draw.io, texto em tailandês, dxf r12, novidades, mudanças, changelog, alterações, 0.8, 0.8.1, versão, novos recursos, preenchimento automático, fantasma, tab, sketchfix, photosketch, autosheet, detalhes, gridmove, autodim, etiquetas, revisão, mesclar, git, fossil, acesso, desenhar sem visão, leitor de tela, limites, rumos, aunits, shx, diagrama, ole, histórico, comparar, em palavras, propriedades, pés e polegadas, esticar, idiomas, dispositivos de entrada, problemas, ao vivo, assistentes
from: 40e66785
---

Esta é a lista do que mudou no CadCraft 0.9, em comparação com a 0.8.1. O CadCraft é o aplicativo de desenho 2D e 3D do CadCraft Studio 0.9 e dos seus oito aplicativos. A 0.9 conclui o desenho de plantas, adiciona estilos de texto e um editor de texto real, e dá mais espaço na tela.

## Novo

### Desenho de plantas

- **Hachuras que seguem o seu limite.** {{cmd:HATCH}} se vincula ao que a delimita. Mova, gire ou escale o limite e a hachura e o seu padrão acompanham; remodele-o e a hachura é recalculada. {{cmd:HATCHEDIT}} (`HE`) altera uma hachura depois e cria ou encerra o vínculo. Veja [Hachura e áreas de preenchimento](topic:hatch).
- **Arquivos de padrão de hachura.** Na pergunta `Escolha o ponto interno` de {{cmd:HATCH}}, digite `F` (Arquivo de padrão) e escolha um arquivo `.pat`. Só arquivos escritos no formato usual foram testados.
- **Grupos de camadas.** Em {{ui:Ferramentas}} no painel {{ui:Camadas}}: {{ui:Novo grupo}}, {{ui:Adicionar grupos prontos}}, {{ui:Agrupar por nome}} e {{ui:Localizar uma camada}}; ou digite {{cmd:LAYGROUP}} (`LG`). Veja [Organizar um desenho com camadas](topic:layers#group-layers).
- **Pavimentos empilhados.** {{cmd:FLOORS}} (`FLR`), ou {{ui:Pavimentos…}} no menu {{ui:Mais}} do grupo {{ui:Vista}}. Uma viewport em uma folha pode mostrar um pavimento em {{ui:Pavimento mostrado}} em Propriedades. {{cmd:FLOORLAYERS}} transforma pavimentos em camadas para um arquivo que vai para outra pessoa. Veja [Empilhar pavimentos em um desenho](topic:floors).
- **Paredes inteligentes 2D, portas e janelas.** {{cmd:WALL}} (`WA`), {{cmd:DOOR}} (`DR`), {{cmd:WINDOW}} (`WN`) e {{cmd:DELOPENING}}. Cantos, junções em T e cruzamentos são calculados para você. As paredes guardam um registro de como se unem, e Propriedades ganha Desautorizar junção no início / no fim, uma Linha de localização e um Comprimento editável. Veja [Desenhar paredes, portas e janelas 2D](topic:walls-2d).
- **A ferramenta de parede em paredes de planta.** Digite {{cmd:WALLRECT}}, {{cmd:WALLPOLY}}, {{cmd:WALLARC}}, {{cmd:WALLTRACE}}, {{cmd:WALLDIM}}, {{cmd:WALLOFFSET}}, {{cmd:WALLSPLIT}}, {{cmd:WALLGRID}} e as demais. Ainda não têm botões na barra de ferramentas. Veja [Formas de parede, cortes, deslocamentos e travamentos para paredes 2D](topic:wall-tools-2d).

### Texto

- **Estilos de texto.** {{cmd:STYLE}} (`ST`), ou {{ui:Estilo de texto}} na barra {{ui:Desenhar}}: estilos nomeados com uma fonte, altura, fator de largura e inclinação. Veja [Definir a fonte e o tamanho do texto com estilos de texto](topic:text-styles).
- **Um editor de texto de parágrafo formatado.** {{cmd:MTEXT}}, {{cmd:TEXTEDIT}} ou um clique duplo em um texto abre uma caixa com fonte, tamanho, negrito, itálico, sublinhado, tachado, cor, alinhamento e os sinais de grau, mais ou menos e diâmetro, além de {{ui:OK}} e {{ui:Cancelar}}. Veja [Formatar texto de parágrafo](topic:format-paragraph-text).
- **Um diagrama a partir de XML do draw.io.** {{cmd:DIAGRAM}} (`T2D`) também lê XML do draw.io colado. Veja [Desenhar um diagrama a partir de texto](topic:text-to-diagram).
- **Texto tailandês em uma plotagem PDF.** Antes era impresso como pontos de interrogação.

### Mais espaço e auxílios de desenho

- **Uma linha de comando flutuante e mais fina, e uma área superior compacta.** Arraste a alça da linha de comando para fazê-la flutuar, arraste a sua borda superior para ter menos linhas, e {{key:F2}} abre o histórico. {{ui:Configurações}} › {{ui:CadCraft}} › {{ui:Linha de comando}} e as escolhas da área superior têm as mesmas configurações. Veja [Configurações](topic:settings#command-line).
- **Menu de encaixe a objetos.** Clique com o botão direito em {{ui:Encaixe}} na barra de status, ou digite {{cmd:OSNAP}}.
- **Encaixe à grade.** O botão {{ui:Encaixe à grade}} na barra de status, ou {{key:F9}}: os pontos escolhidos vão para o ponto de grade mais próximo quando nenhum encaixe a objeto pegou o ponto.
- **Arco de dez formas, e Continuar.** {{ui:Arco}} na barra {{ui:Desenhar}}, ou {{cmd:ARC}}: três pontos, a família Início/Centro/Fim e a família Centro/Início/Fim, e Continuar (pressione {{key:Enter}} no ponto inicial) a partir da última linha, arco ou polilinha.
- **O painel Documentos.** {{cmd:DOCUMENTS}} (`DOCS`), ou {{ui:Documentos…}} no menu {{ui:Mais}} do grupo {{ui:Vista}}: revisão, estado e fazer check-out de cada desenho de uma pasta de projeto. Ele abre como uma caixa de diálogo centralizada. Veja [Documentos](topic:documents).

### Arquivos

- **Tamanhos de aço do Reino Unido.** 976 seções no painel Padrão, digitadas como nos desenhos (por exemplo `305x165x40 UB`).
- **Pacotes da África do Sul** (prática de desenho e regulamentos de construção) como pacotes do complemento Regulamentos de construção. Os números não foram verificados.
- **Complementos para o CadCraft,** adicionados sob demanda e desligados por padrão: projeto de iluminação interior, projeto de chips (HDL para layout), entalhe de roteador, simulação de circuitos, pinhões de corrente de rolos e pacotes de regulamentos de construção por país.

## Corrigido

- Mover, girar ou escalar uma hachura deixava o seu padrão para trás.
- {{cmd:GRIDMOVE}} levava uma parede inteira de planta que só começa na linha de grade. Agora uma parede é julgada pelas suas extremidades.
- A grade aparecia apenas dentro dos limites do desenho, mesmo com os limites desligados.
- A lista de blocos no painel lateral rola, e um nome que não é um bloco lista os blocos que começam com ele ("Você quis dizer").
- Arquivos DXF R12 que o AutoCAD recusava ("Unknown group 1001 for table") agora abrem ali.
- Arquivos muito grandes (cerca de 70.000 entidades ou mais) falhavam ao abrir com "Maximum call stack size exceeded".
- Arquivos DWG do AutoCAD 2018 e posteriores com uma versão de manutenção alta falhavam ao abrir com "bad BITLONG code 11".
- Na caixa de texto de parágrafo, um novo tamanho digitado para uma parte selecionada mantém a seleção.

## Em todos os aplicativos

Dicas de ferramenta do Bootstrap em cada controle que tem uma dica, uma dica inicial que você pode fechar, abas de guias que rolam quando não cabem, e um título de guia do navegador que segue o desenho aberto (`<desenho> - CadCraft | CadCraft`). {{ui:Configurações}} › {{ui:Layout}} agora é uma lista suspensa de escolhas de duas linhas. A lista de idiomas em {{ui:Configurações}} é maior do que na 0.8. Edição colaborativa ao vivo, coleções da Biblioteca e unidades de peso e temperatura são descritas nas notas do Studio.

## Limites honestos

- O texto de parágrafo não tem listas com marcadores ou numeradas, régua de tabulação nem justificação. As plotagens em PDF definem o texto em Helvetica.
- As paredes de planta são retas, então um arco é desenhado como pequenas paredes. A verificação manual da ferramenta de parede pela comunidade está pendente.
- Grupos de camadas não são gravados no formato próprio do AutoCAD, então o AutoCAD mostra uma lista plana. Outros programas mostram todos os pavimentos juntos, a menos que você execute {{cmd:FLOORLAYERS}}.
- O painel Documentos não foi testado por duas pessoas em uma pasta compartilhada real. O entalhe de roteador não rodou em nenhuma máquina real. A estimativa de iluminação foi verificada contra um traçado de fótons, não contra outro programa. Os complementos de engenharia são auxílios de verificação, não substituem a revisão de um engenheiro.
- Idiomas diferentes do inglês são rascunhos de máquina, e algumas das palavras novas estão apenas em inglês.

## Antes: 0.8 e 0.8.1

Esta é a lista do que mudou no CadCraft 0.8 e 0.8.1, em comparação com a 0.7. A 0.8 (1 de novembro de 2026) acrescenta auxílios de desenho que trabalham a partir do seu próprio desenho, por regras no seu computador e sem modelo, e a 0.8.1 (2 de novembro de 2026) corrige erros relatados depois dela.

### Novo

**Desenho que completa o seu pensamento**

- **Um fantasma mostra o que vem a seguir.** Sem nenhum comando em execução, um fantasma cinza tracejado mostra o que os padrões do próprio desenho indicam como próximo: o próximo montante com o mesmo espaçamento, o próximo degrau de uma escada, a parede que falta em um cômodo. Pressione {{key:Tab}} para desenhá-lo como um passo de desfazer, ou {{key:Esc}} para dispensá-lo. Ele olha apenas para os objetos mais novos, então permanece fluido em um desenho grande. Desligue-o em {{ui:Configurações}} › {{ui:CadCraft}} ou com {{cmd:AUTOCOMPLETE}} `Off`.
- **O próximo ponto enquanto você desenha uma linha.** No meio de {{cmd:LINE}} ou {{cmd:PLINE}}, o fantasma é o próximo ponto: o próximo degrau de uma escada, o quarto canto de um retângulo, ou o ponto que o fecha. Aproxime o cursor dele e pressione {{key:Tab}}, como se tivesse clicado ali.
- **Esboços à caneta viram geometria precisa.** {{cmd:SKETCHFIX}}: desenhe traços rascunhados com uma caneta, mouse ou dedo e cada um vira uma linha, círculo, arco, retângulo ou polilinha limpos, encaixados ao que já está desenhado. Veja [Esboçar com caneta e obter geometria precisa](topic:sketch-with-a-pen).
- **Uma foto de um esboço vira um desenho.** {{cmd:PHOTOSKETCH}} (`PSK`) encontra o papel em uma foto, endireita a perspectiva, aplica o tamanho de papel e a escala que você informar, e traça as linhas da caneta em uma camada para cada cor de caneta. Letras não são traçadas.
- **Cotar por regras.** {{cmd:AUTODIM}} (`ADIM`) cria cadeias de cotas ao longo dos lados que você escolher, uma dimensão total, larguras de vãos, diâmetros de furos e, com `Grid`, o espaçamento da grade. Nunca repete uma cota que já existe.
- **Mover uma linha de grade e o conjunto acompanha.** {{cmd:GRIDMOVE}} (`GM`): paredes que terminam na linha de grade são esticadas junto com ela, paredes ao longo dela, pilares, sua bolha e etiqueta se movem, e as cotas sobre ela medem o novo espaçamento. Um passo de desfazer.

**Folhas, detalhes e etiquetas**

- **Folhas que se organizam sozinhas.** {{cmd:AUTOSHEET}} pega as suas vistas nomeadas (ou as partes separadas do modelo), escolhe um tamanho de papel e uma escala padrão, e coloca as vistas em novas folhas com uma legenda e uma legenda de texto com nome e escala. Tudo continua editável. Veja [Organizar folhas para mim](topic:lay-out-sheets-for-me).
- **Os detalhes do seu escritório, oferecidos enquanto você desenha.** {{cmd:DETAILS}} (`DET`) guarda os seus próprios blocos de detalhe. Quando o que você seleciona corresponde a um deles pelas palavras das suas camadas, nomes de blocos e notas, a barra de status informa isso; escolha-o e coloque-o. {{cmd:DETAILS}} › Compartilhar coloca a sua lista na sua pasta Documentos e traz o que a sua equipe acrescentou. Configurações desliga as sugestões.
- **Etiquetas em blocos.** {{cmd:TAGS}} define uma etiqueta (o seu tipo, os valores que ela pode ter, os blocos a que se aplica), a define nas referências de bloco que você seleciona, e as lista como um quadro que você pode salvar como CSV. As definições são guardadas no DWG. Veja [Etiquetas](topic:tags).
- **Limites do desenho.** {{cmd:LIMITS}} define um retângulo para o desenho: a grade o preenche e Zoom Tudo o mostra. Os limites aparecem como um contorno e são salvos em DWG e DXF, junto com os limites do papel. Veja [Definir os limites do desenho](topic:drawing-limits).

**Trabalhar com outras pessoas e outros programas**

- **Transformar uma marcação em uma revisão.** {{cmd:REDLINE}} lê o pacote que o MarkupCraft grava e lista cada alteração. Aceite ou recuse cada uma com uma nota; as aceitas recebem uma nuvem de revisão e um registro de revisões em um só passo de desfazer, e você salva o arquivo de respostas que encerra as marcações no MarkupCraft. Veja [Transformar uma marcação em uma revisão](topic:redline-to-revision).
- **Desenhos que o git e o Fossil conseguem mesclar.** Com {{ui:Arquivos compatíveis com mesclagem}} ligado em {{ui:Configurações}} › {{ui:CadCraft}}, cada objeto ganha uma chave que nunca muda (os arquivos ficam cerca de 10 por cento maiores). `cadcraft merge base ours theirs` então mescla as edições de duas pessoas em um DWG ou DXF objeto por objeto, e relata apenas onde duas pessoas alteraram a mesma coisa. Veja [Mesclar as edições de duas pessoas em um desenho](topic:merge-drawings).
- **O que mudou, em palavras.** No Histórico, Comparar dá uma lista simples: onde as coisas mudaram, quão grandes são os lugares, o que foi adicionado, removido ou alterado, e o texto que foi editado. Veja [Dizer em palavras o que mudou](topic:changes-in-words).
- **Rumos e ângulos.** Digite uma direção como um rumo topográfico, como N45°23'30"E, ou em graus, minutos e segundos, em qualquer lugar onde um ângulo é pedido; AUNITS define como os ângulos são mostrados. Veja [Digitar e mostrar rumos e ângulos](topic:bearings-and-angles).
- **Suas próprias fontes SHX.** Dê ao CadCraft uma pasta de fontes SHX, e os estilos de texto que as citam são desenhados com elas, na tela e nas plotagens. Veja [Desenhar texto em suas próprias fontes SHX](topic:shx-fonts).
- **Um diagrama a partir de texto.** {{cmd:DIAGRAM}} lê um fluxograma Mermaid, um diagrama de componentes PlantUML, D2 ou uma lista de-para, e desenha blocos e conectores que você pode editar. Veja [Desenhar um diagrama a partir de texto](topic:text-to-diagram).
- **Objetos OLE em um DWG.** {{cmd:OLELIST}} lista os objetos OLE que um DWG traz e que o CadCraft não consegue colocar sozinho, e coloca uma cópia de uma imagem onde você indicar. Veja [Imagens](topic:pictures#objects-from-other-programs-ole).
- **Os seus cálculos ficam com o desenho.** Planilhas de cálculo e razões de projeto são guardadas no DWG junto com a tabela de classes.

**Desenhar sem visão**

- Ligue {{ui:Desenhar sem visão}} em {{ui:Configurações}} (ou digite {{cmd:ACCESS}} e responda `On`). O CadCraft fala cada comando e resultado pelo seu leitor de tela, descreve o desenho e o que está perto do cursor, permite mover o cursor e escolher pontos pelo teclado, e toca um som para cada encaixe e cada grip. Onde o seu navegador consegue reconhecer fala no seu computador, os comandos podem ser ditos. Veja [Desenhar sem visão](topic:draft-without-sight).

**Em todos os aplicativos**

- **Idiomas.** 54 idiomas; dez são novos (lituano, letão, bósnio, marata, telugu, albanês, africâner, filipino, suaíli, uzbeque). Idiomas além do inglês são rascunhos de máquina até que um falante nativo os leia.
- **Dispositivos de entrada.** Controles de trackpad, caneta, mouse 3D, controle de videogame e MIDI.
- **Linhas da barra de ferramentas e a grade de propriedades.** {{ui:Configurações}} › {{ui:Geral}} › {{ui:Linhas da barra de ferramentas}} oferece Quebrar, 2 linhas ou 1 linha nos outros aplicativos. O CadCraft mantém a sua própria configuração em {{ui:Configurações}} › {{ui:CadCraft}} (veja [Linhas da barra de ferramentas](topic:settings#toolbar-rows)). A grade de propriedades compartilhada está em três outros aplicativos, não no CadCraft.
- **Problemas, Ao vivo e complementos.** Um painel de Problemas compartilhado que avisa em todos os aplicativos, uma visão Ao vivo de quem está onde no CadCraft Studio (veja [Trabalhar em um desenho juntos](topic:work-live)), e uma lista de complementos.
- **Conecte a sua IA.** Uma única conexão do CadCraft Studio com todos os oito aplicativos, com um nível de somente leitura, sugerir ou editar por aplicativo, e um registro em palavras simples do que o assistente fez. O CadCraft não tem IA própria, e Perguntar em todos os aplicativos usa a IA que você conecta.

### Corrigido na 0.8.1

- **Propriedades mostrava 150 em vez de 12'-6"** em desenhos em pés e polegadas. Os campos que o aplicativo lê sozinho voltam a manter o seu texto.
- **Arquivos DWG cuja seção de classes era lida com o tipo errado** (GitHub cadcraft#5) agora abrem corretamente.
- **A mira não aparece mais atrás de janelas pop-up.**
- **O Studio e as edições empacotadas podem trocar de idioma em tempo de execução.** Antes, eram apenas em inglês. Ainda não testado em todas as plataformas: avise-nos se o idioma não mudar.
- **Tablets na vertical** dão a altura de grade que sobra à área de desenho, e o modo de folhas começa em 760 px ou menos.
- **ESTICAR com uma janela de cruzamento, e LIMITS,** foram relatados no Studio 0.8.0 e já estavam corretos na versão web 0.8; o instalador de quem relatou era mais antigo. O Studio 0.8.1 os traz corrigidos.

### Ainda não nesta versão

- **A 0.8 e a 0.8.1 não são assinadas digitalmente.** O Windows pode avisar (escolha {{ui:Mais informações}} e depois {{ui:Executar assim mesmo}}); em um Mac, clique com o botão direito no CadCraft Studio e escolha {{ui:Abrir}}. As versões para lojas estão em espera, e a versão para iPad e iPhone não foi refeita para a 0.8.1.
- **Esboços à caneta e fotos de esboços** foram testados apenas com fotos inventadas e um mouse, ainda não com uma caneta real, uma tela sensível ao toque ou um esboço à mão em papel.
- **Desenhar sem visão** foi testado com verificações automatizadas, ainda não com um leitor de tela ou um testador cego.
- **Compartilhar detalhes** não teve uma verificação por duas pessoas, e uma pasta do Team Cloud Plan como pasta Documentos não está construída.
- **A mesclagem** funciona para os arquivos DWG e DXF do CadCraft; a mesma para os arquivos dos outros aplicativos não está construída.
- **Desfazer entre janelas:** o CadCraft informa cada passo concluído, mas o Studio ainda não tem um único Desfazer para todos os aplicativos; cada aplicativo desfaz os seus próprios passos.
- **Os objetos OLE de um DWG** são mantidos, mas não desenhados no lugar.
- **A leitura de tabelas de estilos de plotagem (arquivos CTB)** de outros programas está construída, mas não foi verificada contra um arquivo de outro programa.
- **Uma conexão de IA com um clique**, o conector hospedado para IA no navegador, sua própria chave de API dentro do Studio e o pacote MCP publicado não são prometidos nesta versão.

Para a versão anterior a esta, veja [Novidades da versão 0.7](topic:whats-new-0-7).
