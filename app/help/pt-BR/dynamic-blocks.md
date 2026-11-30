---
title: Blocos dinâmicos
summary: O que o CadCraft faz com blocos dinâmicos em um DWG: eles mantêm seus nomes verdadeiros, mostram o estado em que foram salvos, alternam estados de visibilidade, alteram suas distâncias, pontos e espelhamentos pelas Propriedades e pelos seus grips, e continuam dinâmicos ao serem salvos.
keywords: bloco dinâmico, blocos dinâmicos, esticar, mover, espelhar, escala, grips, conjunto de valores, incremento, geometria de construção, bconstruction, visibilidade, estado de visibilidade, espelhar, esticar, pesquisa, parâmetros, personalizado, propriedades do bloco, blocos *u, dinâmico
from: 689263b6
---

## O que funciona

Um DWG feito com blocos dinâmicos abre com eles funcionando até este ponto:

- **Os nomes verdadeiros.** Um bloco dinâmico aparece no painel {{ui:Blocos}} com o próprio nome ("Tomada", "Pia"), e não como um bloco `*U` sem nome.
- **O estado em que foram salvos.** Cada referência mostra exatamente o que o outro programa mostrou: o estado de visibilidade em que foi definida, esticada ou espelhada como foi salva.
- **Alternar o estado de visibilidade.** Selecione uma referência (ou várias do mesmo bloco), abra {{ui:Propriedades}}, e na seção {{ui:Personalizado}} escolha outro estado na lista {{ui:Visibilidade}}. A referência mostra esse estado imediatamente, e também seus atributos: os que o estado oculta desaparecem, e os que ele mostra aparecem com seus valores. Uma referência mantém todos os valores, então nada volta vazio; {{ui:Propriedades}} lista os ocultos marcados como "oculto". {{key:Mod+Z}} devolve o estado antigo em um passo.
- **Alterar uma distância, um ponto ou um espelhamento.** Para um bloco cujo arquivo liga uma distância a uma ação de **esticar** (e **escalar**), um ponto a uma ação de **mover**, ou um parâmetro de espelhamento a ações de **espelhar**, {{ui:Propriedades}} › {{ui:Personalizado}} tem um campo para cada uma (a distância com o nome que o bloco lhe dá, como "Largura da Janela"; um ponto como X e Y; um espelhamento como uma caixa). Digite um valor e o bloco muda do jeito que as próprias ações dele determinam, em um passo de desfazer. Uma distância que não é um dos valores permitidos do bloco (os limites, os passos ou a lista dele) passa para o valor permitido mais próximo. As ações rodam nesta ordem: esticar, mover e escalar, depois os espelhamentos, que viram tudo o que os outros fizeram.
- **Grips.** Um bloco dinâmico selecionado mostra os próprios grips onde ficam os seus parâmetros: um pequeno triângulo para o estado de visibilidade (clique nele para ver a lista de estados), setas nas extremidades de uma distância, uma seta dupla para um espelhamento, um quadrado para um ponto. Arraste a seta da extremidade distante de uma distância para esticá-la (a seta da base move a extremidade próxima e deixa a distante onde está); arraste o grip de um ponto para mover o que ele move; clique no grip de um espelhamento para espelhar. O bloco acompanha enquanto você arrasta e se encaixa nos valores permitidos; {{key:Mod+Z}} desfaz o arrasto inteiro em um passo. Um grip para um tipo de valor que o CadCraft ainda não lê informa isso na barra de status.
- **Os demais valores, somente leitura.** Abaixo dos campos, {{ui:Personalizado}} também mostra os ângulos de alinhamento do bloco e qualquer valor que o arquivo guarde e que nenhuma ação de um tipo que o CadCraft lê esteja ligada a ele, como estão no desenho.
- **Editar estados de visibilidade.** Abra o bloco com {{cmd:BEDIT}}: o editor mostra um estado, nomeado na barra acima do desenho (escolha outro ali). Digite {{cmd:BVSTATE}} para alternar, adicionar (ocultando tudo, mostrando tudo ou mantendo o que aparece), renomear ou excluir um estado; {{cmd:BVHIDE}} oculta os objetos selecionados no estado em exibição; {{cmd:BVSHOW}} mostra os ocultos esmaecidos para que você clique nos que quer trazer de volta. Salve o bloco: referências definidas para um estado renomeado o mantêm com o novo nome, e as definidas para um estado excluído mostram o primeiro estado.
- **Continuam dinâmicos.** Salvo como DWG na versão em que o desenho chegou, os blocos continuam dinâmicos, com o estado que você escolheu: o outro programa os abre como os mesmos blocos dinâmicos. Os estados de visibilidade que você editou também são salvos: os novos nomes, os estados que você adicionou e o que cada um mostra.

## O que é somente leitura, ou ainda não existe

| Ainda não existe | No lugar, hoje |
|---|---|
| Ações de girar, matriz e esticar polar; tabelas de pesquisa; parâmetros XY, de rotação e polares | Ainda não lidos: nenhum desenho do outro programa com um deles está nos nossos arquivos de teste, e um layout só é lido quando um desenho real o comprova. A referência é mostrada como salva; edite-a no programa que criou o bloco, ou envie-nos um pequeno desenho (veja o pedido de teste nos testes da comunidade). Blocos do tipo próprio do CadCraft podem fazer tudo isso: veja [blocos paramétricos](topic:parametric-blocks). |
| Alterar distâncias, pontos e espelhamentos em um desenho salvo em um formato de arquivo anterior ou posterior a 2007 | Os layouts foram encontrados em desenhos no formato de arquivo 2007. Um desenho em formato anterior é lido como antes (os valores aparecem somente leitura); um em formato mais novo é lido quando seus objetos têm o mesmo layout, e não é alterado se não tiverem. |
| Tabelas de pesquisa que controlam outros parâmetros, a partir de um arquivo | Igual ao acima. Suas próprias tabelas em blocos do CadCraft funcionam ({{cmd:PBLOCK}}). |
| Criar blocos dinâmicos do tipo do outro programa (esticar, espelhar, pesquisa) | Blocos que você cria no CadCraft são blocos comuns; {{cmd:BPARAMETER}} informa isso. Seus próprios parâmetros e vários parâmetros de visibilidade estão no gerenciador de Parâmetros (veja "Seus próprios parâmetros e estados de visibilidade" abaixo). Blocos do tipo próprio do CadCraft que esticam, espelham, repetem e pegam tamanhos de uma tabela são [blocos paramétricos](topic:parametric-blocks). |
| Adicionar ou apagar objetos de um bloco com estados de visibilidade no editor de blocos | O bloco é então salvo como um bloco comum (o editor informa isso ao fechar). |
| Mantê-los dinâmicos em outra versão de DWG ou em DXF | São salvos como blocos comuns mostrando o estado que você escolheu, e o salvamento informa isso. |

:::note
Mover ou alterar objetos em {{cmd:BEDIT}} mantém um bloco com estados de visibilidade dinâmico. Um bloco sem estados, ou cujos objetos foram adicionados ou apagados no editor, torna-se um bloco comum.
:::

## Geometria de construção no editor de blocos

Linhas-guia que você desenha apenas para construir um bloco (um quadro para esticar, uma linha para espelhar) podem ser marcadas em {{cmd:BEDIT}}: selecione-as e digite {{cmd:BCONSTRUCTION}}. Elas aparecem em cinza e tracejadas enquanto você edita, e o bloco colocado não as desenha, não as seleciona, não as usa para snap, não as plota nem as conta. Salvar o bloco as mantém com ele, e {{cmd:BEDIT}} as traz de volta. Em um DWG elas são salvas ocultas e marcadas com os dados estendidos próprios do CadCraft, então outros programas não as desenham; em um DXF só a marca é mantida, então outros programas as mostram como objetos comuns.

## Seus próprios parâmetros e estados de visibilidade

Um bloco que você cria no CadCraft pode ter seus próprios parâmetros e **vários** parâmetros de visibilidade, cada um com seus estados. Digite {{cmd:BPARAMS}} (ou `BPM`) para abrir o **Gerenciador de parâmetros** do bloco que você está editando em {{cmd:BEDIT}}, do bloco da referência selecionada, ou do bloco que você nomear.

- **Parâmetros**: um nome, um tipo (número, comprimento, ângulo, contagem, sim/não), e um valor ou uma fórmula sobre outros parâmetros (`w * 2`, `if(n > 3, 1, 0)`). {{ui:Resulta em}} mostra o resultado. Uma fórmula que não funciona, ou um valor que não cabe no tipo (uma contagem de 1.5), é recusada e o gerenciador diz o motivo; nada mais muda.
- **Parâmetros de visibilidade**: {{ui:Adicionar parâmetro de visibilidade}} cria um com um primeiro estado. Cada estado pode ser renomeado, removido (o último permanece) ou receber um número de "mostrar quando". Uma fórmula escolhe o estado a partir dos parâmetros (o estado cujo número corresponde, senão o estado naquela posição da lista); sem fórmula, cada referência escolhe o próprio.
- **Colocar objetos em um estado**: no editor de blocos, selecione os objetos, digite {{cmd:BPARAMS}} e clique em {{ui:Colocar os objetos selecionados aqui}} no estado. Objetos que nenhum parâmetro de visibilidade lista sempre aparecem.
- **Esta referência**: iniciado em uma referência selecionada, o gerenciador também mostra os valores e estados próprios dessa referência.

Fora do editor de blocos, cada alteração é um passo de desfazer. No editor de blocos, as alterações são do editor: {{ui:Salvar bloco}} as mantém. `-BPARAMS` faz a mesma pergunta na linha de comando.

**No arquivo.** DWG e DXF guardam os parâmetros, quais objetos estão em qual estado, e os valores próprios de cada referência, em registros próprios do CadCraft; ao abrir o arquivo de novo no CadCraft, tudo volta. Outro programa vê cada referência como o bloco com todos os seus objetos, já que um DWG guarda no máximo um parâmetro de visibilidade por bloco do tipo próprio dele. Uma referência que outro programa moveu, ou um bloco cujos objetos ele alterou, volta sem as partes que não batem mais (nada é adivinhado).
