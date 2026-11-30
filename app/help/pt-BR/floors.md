---
title: Empilhar pavimentos em um desenho
summary: Desenhe o primeiro pavimento sobre o térreo nas mesmas coordenadas e desligue cada pavimento, sem Xrefs.
keywords: pavimento, pavimentos, FLOORS, FLR, FLOOR, FLOORLAYERS, andar, nível, empilhar, camada de projeto, espaço modelo, base, xref
from: 0568acf9
---

Os pavimentos permitem empilhar plantas em um mesmo espaço modelo. Cada pavimento tem seus próprios objetos, e as camadas continuam funcionando em todos eles. Uma parede em `P-Walls` pode estar em qualquer pavimento.

## Começar

Digite `FLOORS` (`FLR`), ou escolha {{ui:Pavimentos…}} no menu {{ui:Mais}} do grupo {{ui:Vista}}, ou clique no título {{ui:Pavimentos}} no painel da esquerda, e depois escolha {{ui:Começar com pavimentos}}. O que você já desenhou vai para o térreo.

## Desenhar em um pavimento

O painel de Pavimentos fica no painel da esquerda, abaixo de Camadas, e a barra de status indica o pavimento em que você desenha: clique nesse nome para trazer o painel para a frente. Cada pavimento é uma linha, como uma camada, com três estados:

- **Ligado** é o pavimento em que você desenha. Novos objetos vão para ele. Apenas um pavimento fica ligado por vez.
- **Passagem** mostra o pavimento esmaecido por baixo. Você pode fazer snap nele, então o primeiro pavimento se alinha com o térreo, mas não pode alterá-lo até ligá-lo.
- **Desligado** oculta o pavimento.

Clique no botão de estado de uma linha para defini-lo. O pavimento em que você desenha não pode ficar em passagem nem ser desligado: ligue outro pavimento antes. Arraste a alça de uma linha para colocar o pavimento em outra posição na lista (ou pressione {{key:Alt}} com {{key:Up}} ou {{key:Down}} na alça), e clique no nome de um pavimento para renomeá-lo. As paredes só se unem a paredes do próprio pavimento.

Para começar um pavimento a partir do de baixo, selecione o que quiser, abra {{ui:Elevação, mover e copiar, enviando o arquivo para fora}} no painel, escolha o pavimento e pressione {{ui:Copiar para lá}}.

## Colocar pavimentos em folhas

Selecione uma viewport em uma folha e escolha o pavimento dela em {{ui:Pavimento exibido}} em Propriedades. Uma viewport sem pavimento escolhido mostra todos os pavimentos que estiverem ligados.

## Enviar o arquivo para outra pessoa

Outros programas CAD não conhecem pavimentos, então mostram todos eles juntos. Antes de enviar um arquivo, abra {{ui:Elevação, mover e copiar, enviando o arquivo para fora}} no painel e escolha {{ui:Transformar pavimentos em camadas}}, ou digite `FLOORLAYERS`. Cada objeto passa para uma camada com o nome do seu pavimento, como `Térreo-P-Walls`, para que a pessoa ainda possa desligar cada pavimento. {{key:Ctrl+Z}} desfaz isso. O CadCraft mantém os pavimentos no arquivo DWG ou DXF que ele salva.
