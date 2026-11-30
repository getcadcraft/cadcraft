---
title: Organizar um desenho com camadas
summary: Crie camadas para paredes, portas e notas, defina cores, torne uma camada atual, e desligue, congele, bloqueie ou impeça camadas de serem plotadas.
keywords: camada, camadas, la, camada atual, congelar, descongelar, bloquear, desligar, ligar, plotar, não plotar, cor, colour, propriedades da camada, layiso, layuniso, isolar, layoff, layfrz, laymcur, layon, laythw, renomear, laymrg, mesclar, laydel, excluir camada, estado de camada, estados de camada, layerstate, las, salvar camadas, restaurar camadas
from: 423387f4
---

## O que você vai fazer

Três camadas, Paredes, Portas e Notas, cada uma com sua própria cor, com objetos desenhados em cada uma e movidos entre elas.

## O painel de Camadas

As camadas ficam no painel da esquerda, em {{ui:Camadas}}. Cada linha mostra, da esquerda para a direita:

- um ponto: preenchido para a camada **atual**, onde os novos objetos vão;
- uma amostra de cor;
- o nome da camada;
- quatro botões: ligar/desligar (olho), congelar (floco de neve), bloquear (cadeado) e plotar (impressora).

Todo desenho tem uma camada chamada `0`. Digitar `LA` e pressionar {{key:Enter}} leva você até o painel.

## Criar camadas

1. Clique em {{ui:Nova camada}} acima da lista. Uma caixa de nome se abre.
2. Digite `Paredes` e pressione {{key:Enter}} (ou clique em {{ui:Adicionar}}).

A barra de status diz "Camada Paredes adicionada e tornada atual." A nova camada recebe a cor 7 (preto no tema claro, branco no escuro).

3. Clique em {{ui:Nova camada}} de novo, digite `Portas` e pressione {{key:Enter}}.
4. Clique em {{ui:Nova camada}} de novo, digite `Notas` e pressione {{key:Enter}}.

Notas agora é a atual.

## Dar uma cor a cada camada

1. Clique na amostra de cor da linha Paredes. O seletor de cores do seu sistema se abre.
2. Escolha uma cor e confirme.

A amostra e tudo em Paredes que estiver colorido como {{ui:Por camada}} mudam.

:::note
Uma cor escolhida que corresponda a uma das 255 cores padrão de CAD é armazenada como esse número. Qualquer outra cor é mantida exatamente no CadCraft, mas é salva como a cor padrão mais próxima em um arquivo DWG ou DXF.
:::

## Desenhar em uma camada

1. Clique no nome **Paredes** na lista. O ponto dele fica preenchido e a barra de status diz "Camada atual: Paredes".
2. Desenhe um retângulo (`REC`). Ele vai para Paredes.
3. Clique em **Portas** e desenhe um arco (`A`). Ele vai para Portas.

Você também pode escolher a camada atual em {{ui:Configurações atuais}} à direita (nada selecionado), em {{ui:Camada}}.

## Mover objetos para outra camada

1. Selecione os objetos.
2. No painel da direita, escolha a nova camada em {{ui:Camada}}.

Eles passam para essa camada e assumem a cor dela se a cor deles for {{ui:Por camada}}.

## Desligar, congelar, bloquear e plotar

| Botão | O que faz |
|---|---|
| Ligar/desligar (olho) | Oculta os objetos da camada. Eles não podem ser vistos, selecionados nem usados para snap. |
| Congelar (floco de neve) | Mesmo efeito que desligar no CadCraft. Mantido separado porque outros programas os tratam de forma diferente, e a configuração é salva. |
| Bloquear (cadeado) | Os objetos continuam visíveis e você pode fazer snap neles, mas não podem ser selecionados nem alterados. Bom para um fundo sobre o qual você traça. |
| Plotar (impressora) | Quando pressionado, a camada é mostrada na tela, mas **deixada de fora das plotagens** e dos PDFs. Use para linhas de construção e notas para você mesmo. |

Passe o mouse sobre um botão para ver o que ele fará ("Desligar", "Congelar", "Bloquear", "Não plotar esta camada").

Você não pode desligar a camada atual: a barra de status diz "Esta é a camada atual. Torne outra camada atual primeiro." Clicar no nome de uma camada para torná-la atual também a liga e a descongela.

Toda alteração de camada, no painel ou por um comando, é um passo de desfazer: {{key:Mod+Z}} a devolve.

## Trabalhar nas camadas escolhendo objetos

Você não precisa saber o nome de uma camada: escolha um objeto nela. Digite o comando, ou abra {{ui:Ferramentas}} no topo do painel {{ui:Camadas}}.

| Comando | O que faz |
|---|---|
| {{cmd:LAYISO}} | Selecione objetos, pressione {{key:Enter}}: apenas as camadas deles ficam ligadas, e todas as outras são desligadas. Se a camada atual estiver desligada, uma das camadas isoladas se torna atual. |
| {{cmd:LAYUNISO}} | Liga de novo as camadas que o último {{cmd:LAYISO}} desligou, e devolve a camada atual que ele alterou. |
| {{cmd:LAYOFF}} | Clique em objetos um após o outro: a camada de cada um é desligada. Digite `U` para desfazer o último, {{key:Enter}} para terminar. |
| {{cmd:LAYFRZ}} | O mesmo, congelando cada camada. |
| {{cmd:LAYMCUR}} | Clique em um objeto: a camada dele se torna atual (e é ligada e descongelada). Com um objeto já selecionado, esse é usado. |
| {{cmd:LAYON}} | Liga todas as camadas. |
| {{cmd:LAYTHW}} | Descongela todas as camadas. |

A camada atual nunca é desligada ou congelada desta forma: o histórico informa isso, e você pode tornar outra camada atual com {{cmd:LAYMCUR}} antes. Escolher uma referência de bloco usa a camada própria da referência.

## Renomear, mesclar e excluir camadas

- {{cmd:RENAME}}: digite `LA`, o nome antigo e o novo. Todo objeto da camada acompanha. (`B` renomeia um bloco do mesmo modo, com todas as suas referências.)
- {{cmd:LAYMRG}}: clique em um objeto de cada camada a mesclar (ou digite `N` e um nome), pressione {{key:Enter}}, depois escolha a camada de destino e responda `Y`. Os objetos passam para o destino — no modelo, nas folhas e dentro de blocos — e as camadas mescladas são excluídas.
- {{cmd:LAYDEL}}: escolha um objeto na camada (ou `N` e o nome dela) e responda `Y`. A camada vai **junto com todos os objetos nela**, em toda parte. A camada 0, DEFPOINTS e a camada atual não podem ser excluídas.

Cada um é um passo de desfazer. Os três estão em {{ui:Ferramentas}} no topo do painel {{ui:Camadas}}.

1. Clique em uma linha de parede, depois digite `LAYISO` e pressione {{key:Enter}}. Apenas Paredes permanece ligada.
2. Desenhe ou altere o que precisar em Paredes.
3. Digite `LAYUNISO` e pressione {{key:Enter}}. Portas e Notas voltam.

## Erros comuns

- **Novas linhas foram para a camada errada.** Verifique qual ponto está preenchido antes de desenhar. Uma nova camada se torna atual assim que você a adiciona.
- **Um objeto não seleciona.** A camada dele está bloqueada, desligada ou congelada.
- **A camada ainda é impressa em outro programa.** DXF R12 não consegue armazenar "não plotar". O CadCraft guarda a configuração para si quando o desenho tem uma folha, mas outros programas plotarão essa camada.
- **Nomes de camadas em maiúsculas depois de salvar.** DXF R12 guarda os nomes em maiúsculas, então `Paredes` volta como `PAREDES`, e espaços viram `_`. Um DWG salvo mantém os nomes como você os digitou.
- **Renomear, mesclar ou excluir uma camada.** Use {{cmd:RENAME}}, {{cmd:LAYMRG}} ou {{cmd:LAYDEL}} (também em {{ui:Ferramentas}}): veja abaixo.

## Agrupar camadas

Mantenha a lista curta colocando camadas em pastas, como Existente, Proposto e Serviços. Cada pasta se recolhe, e suas chaves ligam ou desligam todas as camadas dela, congelam ou bloqueiam juntas. A camada atual nunca é desligada.

Em {{ui:Ferramentas}} no painel Camadas, escolha {{ui:Adicionar grupos prontos}} para um conjunto feito para pequenos projetos residenciais, {{ui:Agrupar por nome}} para agrupar camadas que compartilham um prefixo (`E-Paredes`, `E-Portas`), ou {{ui:Novo grupo}}. Arraste uma camada para uma pasta, ou use a lista acima das camadas para a camada atual. Digite em {{ui:Localizar uma camada}} para filtrar a lista. `LAYGROUP` (`LG`) faz o mesmo na linha de comando.

Para renomear um grupo, clique duas vezes no nome dele (ou selecione-o e pressione {{key:F2}}), digite o novo nome e pressione {{key:Enter}}; {{key:Esc}} mantém o antigo, e {{cmd:UNDO}} o devolve. {{ui:Novo grupo}} fica em {{ui:Ferramentas}} no painel Camadas.

As camadas em si não mudam, então outros programas CAD as veem como uma lista simples comum. O CadCraft guarda os grupos no arquivo.

## Filtros de camada

Um filtro lista as camadas que correspondem a uma regra, então, em um desenho com centenas de camadas, você vê apenas as que quer. Sob a caixa de busca do painel Camadas (e no topo do gerenciador {{cmd:LAYER}}), o menu suspenso Filtro de camada começa em {{ui:Todas as camadas}}. Escolha um filtro salvo para listar apenas as camadas que correspondem a ele. O botão de funil abre o formulário de regras:

- {{ui:Nomes de camadas}}: nomes com `*` (qualquer sequência de caracteres) e `?` (um caractere), vários separados por vírgulas: `A-*, S-*` ou `*-DIM`. Maiúsculas e minúsculas não importam.
- {{ui:Cor}}: um número de cor ou `#rrggbb`, a cor própria da camada.
- {{ui:Tipo de linha}}, e {{ui:Ligada}}, {{ui:Congelada}}, {{ui:Bloqueada}} e {{ui:Plotar}} definidas como Qualquer, Sim ou Não.

Digite um {{ui:Nome do filtro}} e escolha {{ui:Salvar filtro}}. Salvar um nome que já existe altera esse filtro; {{ui:Excluir filtro}} o remove. As regras são verificadas de novo sempre que a lista é desenhada, então uma nova camada que corresponda entra no filtro sozinha, e uma camada sai quando seu nome ou suas chaves deixam de corresponder. Essa é a diferença em relação a um grupo, que é uma lista preenchida à mão. O painel e o gerenciador compartilham o filtro que você escolheu, e um filtro pode ser combinado com a caixa de busca. Os filtros são mantidos no arquivo no registro próprio do CadCraft, como os grupos: outros programas abrem o desenho com todas as suas camadas e não veem os filtros, e filtros feitos em outro programa não são lidos. Criar ou excluir um filtro é um passo de desfazer. <!-- ORS2.2 -->

## Estados de camada

Um estado de camada guarda como cada camada está configurada (ligada ou desligada, congelada, bloqueada, plotagem, cor, tipo de linha, espessura de linha, congelada em novas viewports e estilo de plotagem) sob um nome, para que você possa restaurá-lo depois: um estado para os projetos do dia, um com apenas a estrutura, um para plotar. Use o menu suspenso {{ui:Estados de camada}} sob a barra de filtros do painel Camadas (e no gerenciador {{cmd:LAYER}}), ou digite `LAYERSTATE` (`LAS`).

1. Configure as camadas do jeito que você quer.
2. No menu suspenso {{ui:Estados de camada}}, escolha {{ui:Salvar camadas atuais como}}, digite um nome (e uma nota, se quiser) e escolha {{ui:Salvar camadas atuais}}. Salvar sobre um nome existente pergunta antes.
3. Altere as camadas enquanto trabalha.
4. Para voltar, escolha o nome do estado no menu suspenso. Tudo é restaurado de uma vez, e {{cmd:UNDO}} desfaz a restauração inteira em um passo.

Escolha {{ui:Gerenciar estados}} para a caixa de diálogo: a lista de estados com suas notas, {{ui:Renomear}} e {{ui:Excluir}}, e as caixas de seleção do que uma restauração aplica. Desmarque {{ui:Cor}}, por exemplo, para restaurar apenas quais camadas estão ligadas e congeladas. Marque {{ui:Desligar camadas que não estão no estado}} para desligar as camadas criadas depois que o estado foi salvo; a caixa informa quantas camadas uma restauração alteraria. Uma camada excluída desde que o estado foi salvo fica de fora, e a camada atual nunca é desligada ou congelada por uma restauração. Estados de camada são salvos com o desenho, em DXF e em DWG, no registro próprio do CadCraft.

Na linha de comando, `-LAYERSTATE` pergunta a opção (Salvar, Restaurar, REnomear, Excluir, DEscrever ou `?` para a lista) e o nome, para que um script possa digitar as respostas.
