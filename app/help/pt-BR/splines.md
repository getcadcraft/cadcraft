---
title: Splines e polilinhas: SPLINE, SPLINEDIT, PEDIT
summary: Desenhe uma curva suave por pontos ou a partir de um polígono de controle, edite seus pontos de ajuste e de controle, e edite polilinhas (unir, fechar, largura, ajustar, spline, descurvar) ou transforme uma spline em polilinha.
keywords: cônica, arco cônico, arco de elipse, parábola, hipérbole, rho, tween, curvas intermediárias, plineconvertmode, arcos, biarco, spline, splinedit, spl, spe, pedit, pe, pontos de ajuste, pontos de controle, pesos, nurbs, edição de polilinha, unir, ajustar curva, descurvar, converter em polilinha, precisão, tangente, curva, tolerância de ajuste
from: f7c27175
---

## O que você vai fazer

Uma curva por cinco pontos, depois a mesma curva editada de três maneiras, e uma polilinha feita de três linhas.

## Desenhar uma spline por pontos

1. Digite `SPL` e pressione {{key:Enter}}.
2. Clique ou digite os pontos por onde a curva deve passar: `0,0`, `100,80`, `200,-30`, `350,50`, `500,0`. Pressione {{key:Enter}} após o último.
3. {{ui:Tangente inicial}}: clique em um ponto para o qual a curva deve sair, ou pressione {{key:Enter}} para que ela decida. Faça o mesmo para a tangente final.

A curva passa por cada ponto. Digite `C` em vez de {{key:Enter}} para fechá-la (a curva volta ao primeiro ponto). {{key:U}} (`Desfazer`) retira o último ponto enquanto você desenha.

### Desenhar uma a partir de um polígono de controle

Digite `M` no primeiro prompt, depois `C` (vértices de controle) e um grau de 1 a 5 (3 é o usual). Agora os pontos que você escolhe são os cantos de um polígono que puxa a curva em direção a eles; a curva começa no primeiro e termina no último. Uma fechada dá a volta, sem canto na junção.

### Transformar uma polilinha em spline

No primeiro prompt, digite `O` (Objeto) e selecione polilinhas ou linhas. Elas se tornam splines que passam pelos seus vértices; os originais desaparecem.

## Editar uma spline

Selecione-a e digite `SPE` (ou digite `SPE` e clique nela). Os grips mostram os pontos de ajuste (ou os pontos de controle de uma spline que não tem nenhum): arraste um para remodelar a curva. No prompt:

- **Dados de ajuste** (uma spline desenhada por pontos): `A` adiciona um ponto de ajuste (clique onde), `D` exclui um (clique perto dele), `M` move um (clique perto dele, depois clique na nova posição), `T` define as tangentes finais, `P` purga os pontos de ajuste, para que a spline seja editada pelos seus pontos de controle daí em diante.
- **Editar vértice**: `A` adiciona um ponto de controle sem alterar a curva, `M` move um, `W` dá a um um **peso** (acima de 1 puxa a curva para perto dele, abaixo de 1 a deixa solta).
- **Abrir** ou **Fechar**, e **Inverter** (a curva passa a correr no outro sentido).
- **converter para Polilinha** (`P`): a spline se torna uma polilinha; a precisão é quantos segmentos cada vão recebe (10 é o usual). Digite `A` nesse prompt (ou defina {{cmd:PLINECONVERTMODE}} como 1) para obter uma polilinha de **arcos**: você dá uma tolerância, a maior distância da curva, e os arcos se tocam em tangência, com muito menos segmentos que as linhas. Tanto {{cmd:SPLINEDIT}} quanto {{cmd:PEDIT}} fazem isso.

### Arcos cônicos e curvas intermediárias

{{cmd:CONIC}} desenha um pedaço exato de elipse, parábola ou hipérbole como uma única spline (início, fim, vértice, depois rho ou um ponto na curva); {{ui:Propriedades}} mostra seu tipo e seu rho, e seus grips movem os três pontos e o rho. {{cmd:TWEEN}} cria um número de curvas intermediárias entre duas curvas que você escolhe, pareadas por parâmetro ou por comprimento.
- **Desfazer** desfaz a última alteração; **eXit** termina.

{{ui:Propriedades}} mostra o grau de uma spline, quantos pontos de ajuste e de controle ela tem, seu comprimento, e permite abri-la ou fechá-la.

## Editar uma polilinha

Selecione uma polilinha e digite `PE`. Uma linha, um arco ou uma spline que você escolher é primeiro oferecida como uma polilinha para transformar (uma spline pede a precisão).

- **Fechar** / **Abrir** une ou separa as extremidades.
- **Unir** adiciona linhas, arcos e polilinhas cujas extremidades encostam na extremidade da polilinha. `Distância de tolerância` é quão afastadas as extremidades podem estar e ainda se unir (0 significa que devem se encontrar).
- **Largura** dá a toda a polilinha uma única largura (0 a remove).
- **Ajustar** substitui a polilinha por uma curva suave que passa pelos seus vértices; **Spline** por uma B-spline cúbica que os segue (começa e termina no primeiro e no último vértice, e fica perto dos demais). Ambas se tornam uma polilinha de segmentos curtos, e os cantos originais são mantidos, então **Descurvar** os devolve.
- **Gerar tipo de linha** diz se um tipo tracejado continua ao longo de toda a polilinha ou recomeça em cada vértice.
- **Inverter** muda a ordem dos seus vértices. **Múltiplo** (`M` no primeiro prompt) edita várias polilinhas com as mesmas opções.

Editar os vértices de uma polilinha em {{ui:Propriedades}} ou com grips permanece como estava: o PEDIT não tem editor de vértices.

## Em arquivos

DWG e DXF 2000 mantêm uma spline como spline: grau, pontos de controle, nós, pesos, pontos de ajuste e tangentes. Uma spline que você abre e não altera é gravada de volta exatamente como chegou. DXF R12 não tem spline: ela é salva como uma polilinha ao longo da curva, e o histórico informa quantas.

Um arco cônico é uma spline racional de grau 2 com três pontos de controle, então outros programas também o abrem como spline. Deslocar, aparar, estender, concordar, quebrar e unir não funcionam em splines. {{cmd:EXPLODE}} uma spline, ou {{cmd:PEDIT}} nela, para obter uma polilinha que esses comandos aceitam.

## Erros comuns

- **A curva ultrapassa entre pontos próximos.** Uma curva por pontos se curva onde os pontos se curvam. Use menos pontos, ou um polígono de controle.
- **"Isto não é uma spline."** SPLINEDIT só aceita splines; {{cmd:PEDIT}} edita polilinhas.
- **Uma spline fechada por ajuste tem uma forma um pouco diferente em outro programa.** O CadCraft a fecha com uma junção suave no primeiro ponto; outro programa pode fechá-la com uma curva periódica. Uma spline fechada por pontos de controle é a mesma nos dois.
