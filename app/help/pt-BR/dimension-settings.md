---
title: Definir tamanhos, casas decimais e escala das cotas
summary: Escolha a altura do texto, o tamanho das setas, as casas decimais e a escala geral das novas cotas, altere as existentes e entenda como funcionam os estilos de cota no CadCraft.
keywords: estilo de cota, dimstyle, dimscale, dimtxt, dimasz, dimdec, dimgap, dimexe, dimexo, escala geral, casas decimais, tamanho da seta, escala de anotação, dimtextunit, unidades no texto, mm, cm, m, km, milímetros, metros, dimlfac, dimpost
from: a280824a
---

## O que você vai aprender

Qual o tamanho do texto e das setas das cotas, como defini-los para um desenho plotado em 1:50 ou 1:100, e como alterar cotas que você já fez.

## Como funcionam os tamanhos das cotas

Cada cota carrega seu próprio conjunto de tamanhos: altura do texto, tamanho da seta, casas decimais, a folga em torno do texto, até onde as linhas de chamada passam além da linha de cota e a distância em que elas começam em relação ao objeto. Os padrões ficam próximos do estilo ISO comum:

| Configuração | Padrão | Comando |
|---|---|---|
| Altura do texto | 2.5 | {{cmd:DIMTXT}} |
| Tamanho da seta | 2.5 | {{cmd:DIMASZ}} |
| Casas decimais | 2 (zeros à direita são omitidos) | {{cmd:DIMDEC}} |
| Folga em torno do texto | 0.625 | {{cmd:DIMGAP}} |
| Extensão além da linha de cota | 1.25 | {{cmd:DIMEXE}} |
| Deslocamento em relação ao objeto | 0.625 | {{cmd:DIMEXO}} |
| Linhas de chamada de comprimento fixo | desligado, 1 | {{cmd:DIMFXLON}}, {{cmd:DIMFXL}} |
| Escala geral | 1 | {{cmd:DIMSCALE}} |

**Linhas de chamada de comprimento fixo.** Ligada, cada linha de chamada tem o mesmo comprimento, contado a partir da linha de cota de volta em direção ao objeto, em vez de começar no deslocamento. A parte além da linha de cota ({{cmd:DIMEXE}}) é somada, o comprimento é multiplicado pela escala geral, e uma linha nunca passa além do objeto a que pertence. Vale para cotas lineares, alinhadas, angulares e de comprimento de arco. Defina-a em um estilo de cota (a seção Linhas de {{cmd:DIMSTYLE}}), para uma cota em {{ui:Propriedades}} ({{ui:Linhas de chamada de comprimento fixo}} e {{ui:Comprimento da linha de chamada}}), ou para novas cotas com {{cmd:DIMFXLON}} e {{cmd:DIMFXL}}. Arquivos DWG guardam esses dois itens como variáveis de estilo de cota DIMFXLON e DIMFXL (e como substituições em uma cota); arquivos DXF os guardam da mesma forma. DWG 2000 e DXF R12 não têm lugar para esses dois itens em um registro de estilo, então, nesses formatos, as cotas que usam o estilo carregam esses valores.

Cada tamanho é multiplicado pela **escala geral**. Defina os tamanhos como você os quer no papel (texto de 2.5 mm), e defina a escala geral como a escala de plotagem (50 para 1:50). O texto então terá 2.5 × 50 = 125 unidades de desenho de altura, e será plotado com 2.5 mm.

:::note
Estilos de cota nomeados são gerenciados com {{cmd:DIMSTYLE}}: veja a seção abaixo. Cada cota também guarda as configurações com que foi feita, então você ainda pode alterar uma única cota sozinha em {{ui:Propriedades}}.
:::

## Definir os tamanhos para novas cotas

Qualquer um dos dois modos abaixo altera apenas as cotas que você fizer depois.

### No painel Configurações atuais

1. Pressione {{key:Esc}} para que nada esteja selecionado. Na guia {{ui:Modelo}}, o painel da direita mostra {{ui:Configurações atuais}}.
2. Role o painel para baixo até {{ui:Novas cotas}}, depois das linhas de camada, cor, unidades e {{ui:Camada 0}} (em uma tela pequena, ele começa abaixo da borda inferior). Clique em {{ui:Escala geral}}, digite `50` e pressione {{key:Enter}}.
3. Defina {{ui:Altura do texto}}, {{ui:Tamanho da seta}} e {{ui:Casas decimais}} da mesma forma, se quiser outros valores.

A barra de status confirma cada um, por exemplo "Escala geral para novas cotas: 50".

### Na linha de comando

1. Digite `DIMSCALE` e pressione {{key:Enter}}.
2. No prompt `Digite novo valor para DIMSCALE <1>`, digite `50` e pressione {{key:Enter}}.

O histórico confirma "DIMSCALE = 50. As novas cotas usam esse valor; selecione as existentes para alterar as delas." {{cmd:DIMTXT}}, {{cmd:DIMASZ}}, {{cmd:DIMDEC}}, {{cmd:DIMGAP}}, {{cmd:DIMEXE}} e {{cmd:DIMEXO}} funcionam da mesma forma. Pressione {{key:Enter}} no prompt para manter o valor atual.

### Pés e polegadas em cotas

As novas cotas usam o formato de comprimento do desenho: defina-o com {{ui:Formato de comprimento}} em {{ui:Configurações atuais}} ou com {{cmd:UNITS}} (veja [Pés e polegadas](topic:units-papers-scales#feet-and-inches-and-fractions)), e a próxima cota mostra `12'-6 1/2"`. {{cmd:DIMLUNIT}} define apenas o formato das cotas (2 decimal, 3 engenharia, 4 arquitetônico, 5 fracionário). Para uma cota que você já fez, selecione-a e escolha {{ui:Formato}} em {{ui:Propriedades}}; com um formato fracionário, a caixa {{ui:Fração}} recebe a potência de dois (4 = 1/16).

## Cotas em mm, cm, m ou km

Uma cota mede em unidades do desenho. Ela pode escrever esse comprimento em milímetros, centímetros, metros ou quilômetros, com a unidade depois do número: uma parede de 1250 mm aparece como `1250 mm`, `125 cm`, `1.25 m` ou `0.00125 km`.

1. Defina primeiro as {{ui:Unidades}} do desenho em {{ui:Configurações atuais}} (veja [Unidades, formatos de papel e escalas](topic:units-papers-scales#drawing-units)), para que o CadCraft saiba o que é uma unidade do desenho. Um desenho sem unidade é lido como milímetros, e {{cmd:DIMTEXTUNIT}} informa isso.
2. Para novas cotas: pressione {{key:Esc}} para que nada esteja selecionado, e em {{ui:Novas cotas}} escolha {{ui:Unidades no texto}}: {{ui:Unidades do desenho}}, `mm`, `cm`, `m` ou `km`.
3. Para cotas que você já fez: selecione-as, e em {{ui:Propriedades}} › {{ui:Unidades primárias}} escolha {{ui:Unidades no texto}}.

Ou digite {{cmd:DIMTEXTUNIT}} (`DTU`) e responda `D`, `MM`, `CM`, `M` ou `KM`: com cotas selecionadas, ele as altera (um passo de desfazer); sem nada selecionado, define as novas cotas.

{{ui:Casas decimais}} ({{cmd:DIMDEC}}) continua definindo quantas casas decimais aparecem: com metros e 3 casas decimais, 1234 mm aparece como `1.234 m`. O texto é escrito como um número decimal. Em uma folha, as cotas medem na unidade de papel da folha (milímetros ou polegadas).

Um DWG ou DXF salvo guarda a escolha como escala de medida da cota (DIMLFAC) e um sufixo (DIMPOST, ` m`), para que outros programas mostrem o mesmo texto. Se você alterar depois as {{ui:Unidades}} do desenho, as cotas escritas em mm, cm, m ou km são reajustadas, para que continuem dizendo o comprimento correto. {{ui:Definido à mão (escala ou sufixo)}} significa que a {{ui:Escala de medida}} ou o sufixo da cota foi definido de outra forma; escolha uma unidade para substituí-los.

## Alterar cotas que você já fez

1. Clique em uma cota. O cabeçalho do painel da direita diz {{ui:Cota}}.
2. As configurações estão em seções; role o painel para baixo até chegar às seções seguintes:
   - {{ui:Geral}}: {{ui:Estilo de cota}}
   - {{ui:Geometria}}: {{ui:Tipo}} e {{ui:Medida}} (somente leitura)
   - {{ui:Texto}}: {{ui:Substituição do texto}} e {{ui:Altura do texto}}
   - {{ui:Linhas e setas}}: {{ui:Tamanho da seta}}
   - {{ui:Ajuste}}: {{ui:Escala geral}}
   - {{ui:Unidades primárias}}: {{ui:Casas decimais}}
3. Digite um novo valor e pressione {{key:Enter}}.

A cota é redesenhada imediatamente. Para cotas angulares, {{ui:Casas decimais (°)}} define as casas decimais do ângulo.

:::note
Com várias cotas selecionadas, o painel mostra as linhas que elas têm em comum, e um valor que difere entre elas aparece como {{ui:Varia}}. Um valor que você digitar altera todas as cotas selecionadas em um único passo, então um {{key:Mod+Z}} as devolve todas.
:::

## Cotas de desenhos abertos

Uma cota de um DWG ou DXF aberto é mostrada exatamente como o outro programa a desenhou. O painel dela diz "Mostrada como o programa que a criou a desenhou. Altere-a e o CadCraft a redesenha no próprio estilo." Assim que você altera qualquer valor, move um grip ou move a cota, o CadCraft a redesenha com as próprias setas e fonte, usando os tamanhos que leu do arquivo.

Algumas cotas só podem ser lidas como foram desenhadas, não como cotas editáveis; o painel então mostra "Desenhada a partir de" e um nome de bloco, e a caixa "Sobre este arquivo" as conta.

## Erros comuns

- **Alterar DIMSCALE não mudou nada na tela.** A configuração vale para as novas cotas. Selecione as existentes e altere {{ui:Escala geral}} no painel.
- **As casas decimais mostram menos dígitos do que o definido.** Zeros à direita são omitidos: com 2 casas decimais aparecem `1250` e `1250.5`, não `1250.00`.
- **O texto tem a altura certa no papel em uma viewport, mas errada na plotagem do modelo.** A escala geral deve corresponder à escala em que você planeja plotar. Plotar em {{ui:Ajustar ao papel}} gera uma escala quebrada; escolha uma escala padrão na caixa de plotagem.
- **Unidades como mm ou m no texto.** Escolha {{ui:Unidades no texto}} (veja [Cotas em mm, cm, m ou km](topic:dimension-settings#dimensions-in-mm-cm-m-or-km)). Para qualquer outra palavra após o número, digite-a em uma substituição: `<> TYP.`.

## Estilos de cota nomeados

Digite `DIMSTYLE` (`D`) para abrir o {{ui:Gerenciador de estilos de cota}}. Ele lista os estilos do desenho, quantas cotas usa cada um, e qual é o atual. **Padrão** está sempre presente.

- {{ui:Definir como atual}}: as novas cotas usam as configurações desse estilo e carregam o nome dele.
- {{ui:Novo…}}: um novo estilo que começa como cópia de um que você escolher.
- {{ui:Modificar…}}: os mesmos campos da seção de cota de {{ui:Propriedades}} (linhas e setas, texto, ajuste, unidades, unidades alternativas, tolerâncias). Pressione {{ui:OK}} e o estilo muda, **e toda cota que o usa muda junto**, configuração por configuração. Uma configuração que você alterou só em uma cota permanece como está, a menos que o estilo tenha alterado essa configuração.
- {{ui:Renomear…}} e {{ui:Excluir}}: Padrão não pode ser renomeado nem excluído, nem o estilo atual, nem um que as cotas usem.
- {{ui:Comparar…}}: o que difere entre dois estilos.
- {{ui:Aplicar às selecionadas}}: selecione as cotas primeiro; elas recebem as configurações do estilo e o nome dele.

`-DIMSTYLE` faz o mesmo na linha de comando: `Restaurar`, `Salvar` (as configurações atuais, incluindo o que você digitou com {{cmd:DIMTXT}} e as demais, sob um nome), `Excluir`, `Aplicar`, `Comparar`, `reNomear`, `Listar`.

Os estilos são salvos em um DWG ou DXF (na tabela de estilos de cota dele) e lidos dos arquivos que você abrir. O estilo *atual* não é salvo: um desenho abre com Padrão como atual. Padrão mantém as próprias configurações enquanto outro estilo estiver atual.

## Alterar o texto e as linhas de chamada da cota

{{cmd:DIMEDIT}} (`DED`) trabalha nas cotas que você seleciona: **Início** devolve o texto à posição que o estilo define, **Novo** digita outro texto (`<>` representa a medida), **Girar** gira o texto, **Oblíqua** inclina as linhas de chamada de cotas lineares e alinhadas para um ângulo que você digitar (pressione {{key:Enter}} para nenhum). {{cmd:DIMTEDIT}} move o texto para a **Esquerda**, **Direita** ou **Centro** da linha de cota, ou o gira (**Ângulo**), ou o envia para o **Início**. O texto fica sempre sobre a linha de cota: ele não pode ser arrastado para um lugar livre.
