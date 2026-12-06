---
title: Organizar um desenho com camadas
summary: Crie camadas para paredes, portas e notas, defina cores, torne uma camada atual, e desligue camadas, congele, bloqueie ou impeça-as de serem plotadas.
keywords: camada, camadas, la, camada atual, congelar, descongelar, bloquear, desligar, ligar, plotar, não plotar, cor, propriedades da camada, layiso, layuniso, isolar, layoff, layfrz, laymcur, layon, laythw, renomear, laymrg, mesclar, laydel, excluir camada, estado de camada, estados de camada, layerstate, las, salvar camadas, restaurar camadas, laywalk, percorrer camadas, percorrer as camadas, camadas vazias, purgar camadas vazias
from: 553b5fe0
---

## O que você vai fazer

Três camadas, Paredes, Portas e Notas, cada uma com sua própria cor, com objetos desenhados em cada uma e movidos entre elas.

## O painel Camadas

As camadas ficam no painel à esquerda, em {{ui:Camadas}}. Cada linha mostra, da esquerda para a direita:

- um ponto: preenchido para a camada **atual**, onde os novos objetos vão;
- uma amostra de cor;
- o nome da camada;
- quatro botões: ligar/desligar (olho), congelar (floco de neve), bloquear (cadeado) e plotar (impressora).

Todo desenho tem uma camada chamada `0`. Digitar `LA` e pressionar {{key:Enter}} leva ao painel.

## Criar camadas

1. Clique em {{ui:Nova camada}} acima da lista. Abre-se uma caixa de nome.
2. Digite `Paredes` e pressione {{key:Enter}} (ou clique em {{ui:Adicionar}}).

A barra de status diz "Camada Paredes adicionada e tornada atual." A nova camada recebe a cor 7 (preto no tema claro, branco no escuro).

3. Clique em {{ui:Nova camada}} de novo, digite `Portas` e pressione {{key:Enter}}.
4. Clique em {{ui:Nova camada}} de novo, digite `Notas` e pressione {{key:Enter}}.

Notas agora é a atual.

## Dar a cada camada uma cor

1. Clique na amostra de cor da linha Paredes. Abre-se o seletor de cores do seu sistema.
2. Escolha uma cor e confirme.

A amostra e tudo o que estiver em Paredes e colorido como {{ui:Pela camada}} mudam.

:::note
Uma cor escolhida que corresponde a uma das 255 cores padrão de CAD é guardada como esse número. Qualquer outra cor é mantida exatamente no CadCraft, mas é salva como a cor padrão mais próxima em um arquivo DWG ou DXF.
:::

## Desenhar em uma camada

1. Clique no nome **Paredes** na lista. Seu ponto fica preenchido e a barra de status diz "Camada atual: Paredes".
2. Desenhe um retângulo (`REC`). Ele vai para Paredes.
3. Clique em **Portas** e desenhe um arco (`A`). Ele vai para Portas.

Você também pode escolher a camada atual em {{ui:Configurações atuais}}, à direita (com nada selecionado), em {{ui:Camada}}.

## Mover objetos para outra camada

1. Selecione os objetos.
2. No painel direito, escolha a nova camada em {{ui:Camada}}.

Eles passam para essa camada e adotam a cor dela se a cor deles for {{ui:Pela camada}}.

## Desligar, congelar, bloquear e plotar

| Botão | O que faz |
|---|---|
| Ligar/desligar (olho) | Oculta os objetos da camada. Eles não podem ser vistos, selecionados nem encaixados. |
| Congelar (floco de neve) | Mesmo efeito de desligar no CadCraft. Mantido separado porque outros programas os tratam de forma diferente, e a configuração é salva. |
| Bloquear (cadeado) | Os objetos continuam visíveis e você pode encaixar neles, mas não podem ser selecionados nem alterados. Bom para um fundo sobre o qual você faz o traçado. |
| Plotar (impressora) | Quando pressionado, a camada é mostrada na tela, mas **deixada de fora das plotagens** e dos PDFs. Use para linhas de construção e notas para você mesmo. |

Passe o mouse sobre um botão para ver o que ele fará ("Desligar", "Congelar", "Bloquear", "Não plotar esta camada").

Você não pode desligar a camada atual: a barra de status diz "Esta é a camada atual. Torne outra camada atual antes." Clicar no nome de uma camada para torná-la atual também a liga e a descongela.

Cada alteração de camada, no painel ou por um comando, é um passo de desfazer: {{key:Mod+Z}} a devolve.

## Trabalhar nas camadas escolhendo objetos

Você não precisa saber o nome de uma camada: escolha um objeto nela. Digite o comando, ou abra {{ui:Ferramentas}} no topo do painel {{ui:Camadas}}.

| Comando | O que faz |
|---|---|
| {{cmd:LAYISO}} | Selecione objetos, pressione {{key:Enter}}: apenas as camadas deles permanecem ligadas, e todas as outras são desligadas. Se a camada atual for desligada, uma das camadas isoladas se torna a atual. |
| {{cmd:LAYUNISO}} | Liga de novo as camadas que o último {{cmd:LAYISO}} desligou, e devolve a camada atual que ele alterou. |
| {{cmd:LAYOFF}} | Clique em objetos um após o outro: a camada de cada um é desligada. Digite `U` para desfazer o último, {{key:Enter}} para terminar. |
| {{cmd:LAYFRZ}} | O mesmo, congelando cada camada. |
| {{cmd:LAYMCUR}} | Clique em um objeto: a camada dele se torna a atual (e é ligada e descongelada). Com um objeto já selecionado, usa esse. |
| {{cmd:LAYON}} | Liga todas as camadas. |
| {{cmd:LAYTHW}} | Descongela todas as camadas. |

A camada atual nunca é desligada nem congelada por esses comandos: o histórico informa isso, e você pode tornar outra camada atual com {{cmd:LAYMCUR}} antes. Escolher uma referência de bloco usa a camada da própria referência.

## Percorrer as camadas

Alguém lhe envia um desenho com oitenta camadas e você quer saber o que há em cada uma. Digite {{cmd:LAYWALK}}, ou abra {{ui:Ferramentas}} › {{ui:Percurso de camadas}} no painel {{ui:Camadas}}. Uma pequena janela lista cada camada com a sua contagem de objetos; camadas sem nenhum objeto em lugar nenhum são marcadas como vazias. A janela permanece aberta enquanto você trabalha: a linha de comando, o zoom e a movimentação continuam funcionando.

- Clique em uma camada, ou pressione {{key:Down}} e {{key:Up}}: o desenho mostra apenas essa camada. Camadas desligadas ou congeladas também são mostradas enquanto você percorre (esse é o objetivo). {{key:Ctrl}} ou {{key:Shift}} com clique, ou {{key:Shift}} com as setas, mostra várias.
- Digite um filtro como `a*` (`*` e `?` representam qualquer texto e qualquer letra, maiúsculas e minúsculas não importam) para listar apenas as camadas que correspondem.
- {{ui:Selecionar objetos}} pede objetos no desenho e marca as camadas deles na lista.
- Marque camadas vazias e pressione {{ui:Purgar marcadas}} para apagá-las em um só passo de desfazer. A camada 0, a camada atual e as camadas de um desenho vinculado não podem ser marcadas.
- Percorrer altera apenas o que você vê: as chaves do painel Camadas não se movem, não há passo de desfazer e o desenho não é marcado como alterado. Plotagens, folhas e arquivos salvos nunca o usam.
- {{ui:Fechar}} ou {{key:Esc}}: com {{ui:Restaurar ao sair}} marcado (o padrão), o desenho volta a ficar como antes. Desmarque-o e as camadas mostradas são ligadas e todas as outras desligadas, em um passo de desfazer; a camada atual nunca é desligada (se ela não estiver entre as mostradas, a primeira camada mostrada se torna a atual).

Ainda não testado: o Percurso de camadas com as janelas do Studio, telas sensíveis ao toque, folhas e viewports, e desenhos vinculados. Ele mostra o espaço do modelo.

## Renomear, mesclar e excluir camadas

- {{cmd:RENAME}}: digite `LA`, o nome antigo e o novo. Cada objeto da camada acompanha. (`B` renomeia um bloco do mesmo modo, com cada referência a ele.)
- {{cmd:LAYMRG}}: clique em um objeto de cada camada a mesclar (ou digite `N` e um nome), pressione {{key:Enter}}, depois escolha a camada de destino e responda `Y`. Os objetos passam para o destino — no modelo, nas folhas e dentro de blocos — e as camadas mescladas desaparecem.
- {{cmd:LAYDEL}}: escolha um objeto na camada (ou `N` e o nome dela) e responda `Y`. A camada vai **com todos os objetos nela**, em toda parte. A camada 0, DEFPOINTS e a camada atual não podem ser excluídas.

Cada um é um passo de desfazer. Os três estão em {{ui:Ferramentas}} no topo do painel {{ui:Camadas}}.

1. Clique em uma linha de parede, depois digite `LAYISO` e pressione {{key:Enter}}. Apenas Paredes permanece ligada.
2. Desenhe ou altere o que for preciso em Paredes.
3. Digite `LAYUNISO` e pressione {{key:Enter}}. Portas e Notas voltam.

## Uma camada para cada tipo de objeto

Desenhe as cotas em A-COTAS, as hachuras em A-HACHURA e as viewports de folha em uma camada que não é impressa, sem trocar a camada atual antes de cada comando.

1. Abra {{ui:Configurações}} › {{ui:Desenho}} › {{ui:Camada por tipo}}. Cada linha começa em {{ui:Camada atual}}, então um desenho se comporta como antes.
2. Digite um nome de camada para um tipo, ou escolha um da lista. Um nome que ainda não existe é aceito: a camada é criada na primeira vez que um objeto desse tipo é desenhado. Marque {{ui:Não impressa}} para uma camada criada para viewports, por exemplo.
3. Desenhe como de costume. Uma nova cota vai para a camada dela, e a camada atual permanece como estava.

Os tipos são cotas, linhas de chamada, textos, tabelas, hachuras, nuvens de revisão, viewports de folha, marcas de centro, linhas de centro, imagens e referências externas. {{cmd:KINDLAYER}} faz o mesmo pela linha de comando.

- Apenas os objetos **novos** são regidos. Objetos já desenhados, cópias, objetos colados e objetos que um script cria com uma camada nomeada não são movidos.
- É um passo de desfazer, e fica guardado no desenho (DWG e DXF). Desfazer uma cota remove a cota; a camada criada para ela permanece. Definir um tipo de volta como {{ui:Camada atual}} faz o próximo objeto voltar para a camada atual.
- Ainda não testado: desenhos salvos por outros programas com essas configurações, e as janelas do Studio. Ainda não construído: uma camada por estilo de cota, regras por tamanho de objeto.

## Erros comuns

- **Novas linhas foram para a camada errada.** Confira qual ponto está preenchido antes de desenhar. Uma nova camada se torna a atual assim que você a adiciona.
- **Um objeto não seleciona.** A camada dele está bloqueada, desligada ou congelada.
- **A camada ainda é impressa em outro programa.** DXF R12 não consegue guardar "não plotar". O CadCraft mantém a configuração para si quando o desenho tem uma folha, mas outros programas vão plotar essa camada.
- **Nomes de camadas em maiúsculas depois de salvar.** DXF R12 guarda os nomes em maiúsculas, então `Paredes` volta como `PAREDES`, e espaços viram `_`. Um DWG salvo mantém os nomes como você os digitou.
- **Renomear, mesclar ou excluir uma camada.** Use {{cmd:RENAME}}, {{cmd:LAYMRG}} ou {{cmd:LAYDEL}} (também em {{ui:Ferramentas}}): veja abaixo.

## Agrupar camadas

Mantenha a lista curta colocando as camadas em pastas, como Existente, Proposto e Serviços. Cada pasta se dobra, e suas chaves ligam ou desligam todas as suas camadas, congelam-nas ou bloqueiam-nas em conjunto. A camada atual nunca é desligada.

Em {{ui:Ferramentas}} no painel Camadas, escolha {{ui:Adicionar grupos prontos}} para um conjunto feito para pequenas obras residenciais, {{ui:Agrupar por nome}} para agrupar camadas que compartilham um prefixo (`E-Paredes`, `E-Portas`), ou {{ui:Novo grupo}}. Arraste uma camada para uma pasta, ou use a lista acima das camadas para a camada atual. Digite em {{ui:Localizar uma camada}} para restringir a lista. `LAYGROUP` (`LG`) faz o mesmo pela linha de comando.

Para renomear um grupo, clique duas vezes no nome dele (ou selecione-o e pressione {{key:F2}}), digite o novo nome e pressione {{key:Enter}}; {{key:Esc}} mantém o antigo, e {{cmd:UNDO}} o devolve. {{ui:Novo grupo}} fica em {{ui:Ferramentas}} no painel Camadas.

As próprias camadas não mudam, então outros programas de CAD as veem como uma lista simples comum. O CadCraft guarda os grupos no arquivo.

## Filtros de camadas

Um filtro lista as camadas que correspondem a uma regra, então, em um desenho com centenas de camadas, você vê apenas as que quer. Abaixo da caixa de busca do painel Camadas (e no topo do gerenciador {{cmd:LAYER}}), a lista suspensa de Filtro de camadas começa em {{ui:Todas as camadas}}. Escolha um filtro salvo para listar apenas as camadas que correspondem a ele. O botão de funil abre o formulário de regras:

- {{ui:Nomes de camadas}}: nomes com `*` (qualquer sequência de caracteres) e `?` (um caractere), vários separados por vírgulas: `A-*, S-*` ou `*-DIM`. Maiúsculas e minúsculas não importam.
- {{ui:Cor}}: um número de cor ou `#rrggbb`, a cor própria da camada.
- {{ui:Tipo de linha}}, e {{ui:Ligada}}, {{ui:Congelada}}, {{ui:Bloqueada}} e {{ui:Plotar}} definidos como Qualquer, Sim ou Não.

Digite um {{ui:Nome do filtro}} e escolha {{ui:Salvar filtro}}. Salvar um nome que já existe altera esse filtro; {{ui:Excluir filtro}} o remove. As regras são verificadas de novo sempre que a lista é desenhada, então uma nova camada que corresponda entra no filtro sozinha, e uma camada sai quando seu nome ou suas chaves deixam de corresponder. Essa é a diferença em relação a um grupo, que é uma lista que você preenche à mão. O painel e o gerenciador compartilham o filtro escolhido, e um filtro pode ser combinado com a caixa de busca. Os filtros são guardados no arquivo, no registro próprio do CadCraft, como os grupos: outros programas abrem o desenho com todas as camadas e não veem os filtros, e filtros feitos em outro programa não são lidos. Criar ou excluir um filtro é um passo de desfazer. <!-- ORS2.2 -->

## Estados de camada

Um estado de camada guarda como cada camada está configurada (ligada ou desligada, congelada, bloqueada, plotagem, cor, tipo de linha, espessura de linha, congelada em novas viewports e estilo de plotagem) sob um nome, para que você possa restaurá-lo depois: um estado para os planos do dia, um só com a estrutura, um para plotar. Use a lista suspensa {{ui:Estados de camada}} abaixo da barra de filtro do painel Camadas (e no gerenciador {{cmd:LAYER}}), ou digite `LAYERSTATE` (`LAS`).

1. Ajuste as camadas do jeito que você quer.
2. Na lista suspensa {{ui:Estados de camada}}, escolha {{ui:Salvar camadas atuais como}}, digite um nome (e uma nota, se quiser) e escolha {{ui:Salvar camadas atuais}}. Salvar sobre um nome existente pergunta antes.
3. Altere as camadas enquanto trabalha.
4. Para voltar, escolha o nome do estado na lista suspensa. Tudo é restaurado de uma vez, e {{cmd:UNDO}} desfaz a restauração inteira em um passo.

Escolha {{ui:Gerenciar estados}} para a caixa de diálogo: a lista de estados com suas notas, {{ui:Renomear}} e {{ui:Excluir}}, e as caixas de seleção do que uma restauração aplica. Desmarque {{ui:Cor}}, por exemplo, para trazer de volta apenas quais camadas estão ligadas e congeladas. Marque {{ui:Desligar camadas que não estão no estado}} para desligar as camadas criadas depois que o estado foi salvo; a caixa de diálogo diz quantas camadas uma restauração alteraria. Uma camada excluída desde que o estado foi salvo é deixada de fora, e a camada atual nunca é desligada nem congelada por uma restauração. Os estados de camada são salvos com o desenho, em DXF e em DWG, no registro próprio do CadCraft.

Na linha de comando, `-LAYERSTATE` pede a opção (Salvar, Restaurar, Renomear, Excluir, Descrever ou `?` para a lista) e o nome, para que um script possa digitar as respostas.
