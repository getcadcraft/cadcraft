---
title: Modelar em 3D
summary: Veja o desenho em 3D na guia 3D e crie sólidos simples a partir dele: extrudar (com conicidade ou ao longo de um caminho), revolucionar, empurrar e puxar faces, caixas, cilindros e cunhas, unir, subtrair e interseccionar sólidos, depois mover, copiar, girar e apagar, e colocar vistas planas 2D deles em uma folha.
keywords: 3d, três d, sólido, sólidos, 3dsolid, região, corpo, acis, sat, sab, sólidos de outros programas, abrir desenho 3D, extrudar, ext, revolucionar, rev, varrer, conicidade, caminho, presspull, empurrar puxar, empurrar/puxar, caixa, cilindro, cyl, cunha, 3dorbit, orbitar, vista, vscurrent, estilo visual, sombreado, linha oculta, estrutura de arame, raio x, xray, iso, perspectiva, paralela, glb, gltf, obj, stl, export3d, stlout, objout, glbout, 3dface, cubo de vista, união, uni, subtrair, su, interseção, in, booleana, combinar, unir sólidos, viewbase, flatshot, vista plana, vista 2D, vista de desenho, vista frontal, vista superior, vista lateral, linhas ocultas
from: b76c5443
---

## O que você vai criar

Uma base de cômodo de 1000 × 600 extrudada em um bloco de 400 de altura, uma face puxada para cima e um cilindro ao lado. Depois, salve o modelo com o desenho e exporte para um visualizador 3D ou uma impressora.

A guia {{ui:3D}} fica ao lado de {{ui:Modelo}} sob o desenho. Ela mostra o desenho do espaço modelo deitado no chão, nas cores das camadas (camadas desligadas ou congeladas continuam ocultas), e os sólidos que você cria. Na primeira vez que ela abre, a vista 3D é carregada; depois disso, a troca é imediata.

## Extrudar uma forma

1. Na guia {{ui:Modelo}}, digite `REC` e pressione {{key:Enter}}. Digite `0,0`, {{key:Enter}}, `@1000,600`, {{key:Enter}}.
2. Clique na guia {{ui:3D}}. A barra de ferramentas mostra o grupo {{ui:3D}} no lugar dos grupos de desenho.
3. Clique em {{ui:Extrudar}} (ou digite {{cmd:EXTRUDE}}, `EXT`). Clique dentro do retângulo e pressione {{key:Enter}}.
4. Digite `400` e pressione {{key:Enter}}. O histórico diz "Extruded 1 solid, 400 high" com o seu volume.

Polilinhas fechadas (inclusive com arcos), retângulos, polígonos, círculos e elipses são extrudados; linhas e polilinhas abertas não são, e o histórico informa o motivo. Você também pode selecionar as formas na guia {{ui:Modelo}} primeiro e digitar `EXTRUDE` ali. Em vez de digitar a altura, você pode clicar nela: o contorno acompanha o cursor para cima e para baixo. Uma altura negativa extrude para baixo. Digite `D` no pedido de altura para apagar as formas 2D depois de extrudar (`D` de novo as mantém).

No pedido de altura, `T` (Ângulo de conicidade) pede um ângulo em graus: os lados se inclinam para dentro, de modo que o topo fica menor (um ângulo negativo o deixa maior); um ângulo íngreme demais para a forma é recusado. `P` (Caminho) varre as formas ao longo de um caminho em vez disso (veja abaixo).

## Revolucionar e varrer

- {{cmd:REVOLVE}} (`REV`, ou {{ui:Mais}} › {{ui:Revolucionar em torno de um eixo}}): selecione formas fechadas, pressione {{key:Enter}}, depois clique nas duas extremidades do eixo (ou digite `X` ou `Y` para o eixo do desenho que passa por 0,0), depois digite um ângulo ou pressione {{key:Enter}} para uma volta completa. A forma gira em torno do eixo e se levanta do chão: desenhe metade do contorno de um vaso ao lado de uma linha e revolucione-o em torno dela. A forma pode tocar o eixo, mas não pode cruzá-lo. Uma volta completa tem 48 passos.
- {{cmd:SWEEP}} (ou {{ui:Mais}} › {{ui:Varrer ao longo de um caminho}}, ou `P` no pedido de altura do EXTRUDE): selecione formas fechadas (o perfil), pressione {{key:Enter}}, depois clique no caminho: uma linha, polilinha, arco, círculo ou elipse. O perfil se levanta sobre o caminho, com o meio sobre ele, e percorre o caminho; os cantos são recortados em meia-esquadria, e um caminho fechado gera um anel. Um retângulo pequeno varrido ao longo do contorno de um cômodo vira um rodapé; um círculo ao longo de uma polilinha vira um tubo.

## Empurrar e puxar uma face

1. Clique em {{ui:Empurrar/puxar}} (ou digite {{cmd:PRESSPULL}}).
2. Clique na face superior do bloco.
3. Digite `100` e pressione {{key:Enter}}, ou mova o cursor e clique. O bloco fica com 500 de altura.

## Caixas, cilindros e cunhas

- {{cmd:BOX}}: clique ou digite dois cantos, depois uma altura.
- {{cmd:CYLINDER}} (`CYL`): o centro, o raio, depois uma altura. Cilindros e círculos extrudados têm 48 lados, com sombreamento suave.
- {{cmd:WEDGE}} (`WE`): dois cantos e uma altura. Tem altura total no primeiro canto e desce até zero no outro.

Na guia 3D, um clique cai na face ou aresta sob o cursor; se não houver nenhuma, cai no chão, de modo que uma caixa pode ficar apoiada sobre outro sólido.

## Mover, copiar, girar e apagar sólidos

Na guia 3D, um clique seleciona um sólido; arraste da esquerda para a direita para uma janela, ou da direita para a esquerda para um cruzamento. Depois:

- {{cmd:MOVE}}: clique em um ponto-base e no ponto de destino, ou digite `<100,0,0>` (ou `@100,0`) para uma distância ao longo de X, Y e Z.
- {{cmd:COPY}}: o mesmo, mantendo o original.
- {{cmd:ROTATE}}: digite um ângulo (gira em torno do meio da seleção, em torno de Z), ou clique no centro, em um ponto inicial e no ângulo.
- {{cmd:ERASE}} ou {{key:Delete}}.

## Unir, subtrair e interseccionar sólidos

Abra {{ui:Mais}} na barra de ferramentas 3D, ou digite o comando:

- {{cmd:UNION}} (`UNI`): selecione os sólidos, pressione {{key:Enter}}: eles se tornam um único sólido.
- {{cmd:SUBTRACT}} (`SU`): selecione os sólidos que deseja manter e pressione {{key:Enter}}, depois os que devem ser retirados e pressione {{key:Enter}}. Um furo através de um bloco: desenhe um cilindro atravessando-o e subtraia o cilindro.
- {{cmd:INTERSECT}} (`IN`): selecione os sólidos, pressione {{key:Enter}}: sobra apenas o que todos têm em comum.

O histórico informa o volume do resultado. Cada operação é um passo de desfazer. A primeira que você executa carrega o motor de operações booleanas 3D (cerca de 0,5 MB; incluído em {{ui:Salvar para uso off-line}}). Somente sólidos fechados podem ser combinados: um sólido com arestas abertas (de faces 3D soltas de outro programa) é recusado, com esse motivo. O resultado é um único sólido; faces curvas continuam feitas de facetas planas, como o cilindro.

Clique duas vezes em um sólido para editar suas faces e arestas isoladamente; {{key:Esc}} o fecha novamente. Cada alteração 3D é um passo de desfazer no mesmo histórico do desenho: {{key:Mod+Z}} desfaz a última ação que você fez em qualquer das guias.

## Vistas planas em uma folha

1. Abra uma guia de folha (ou fique em {{ui:Modelo}}), depois digite {{cmd:VIEWBASE}} (ou `FLATSHOT`).
2. Escolha a vista: {{key:Enter}} para a frontal, ou `T` (superior), `R` (direita), `L` (esquerda), `BA` (traseira), `BO` (inferior), `I` (isométrica).
3. {{key:Enter}} mostra as linhas ocultas, tracejadas; `H` as deixa de fora.
4. {{key:Enter}} adota a escala que o CadCraft sugere: em uma folha, a maior escala padrão (como 1:20) na qual a vista caiba em menos da metade do papel. Ou digite uma: `1:50`, `2:1`.
5. Clique, ou digite, onde fica o centro da vista.

A vista é uma única referência de bloco, `VIEW-FRONT-1` e assim por diante: as arestas visíveis na camada VIEW-VISIBLE (0,5 mm), as ocultas em VIEW-HIDDEN (tracejadas, 0,25 mm). Mova-a, cote-a e plote-a como qualquer outro desenho. Ela é uma imagem dos sólidos no momento em que foi criada: depois de alterá-los, apague a vista e execute {{cmd:VIEWBASE}} novamente. Para mais vistas, execute o comando uma vez para cada vista.

## Olhar ao redor

Arraste com a roda para orbitar, {{key:Shift}} + arrastar com a roda ou o botão direito para deslocar a vista, e gire a roda para dar zoom no cursor. Em um trackpad, dois dedos orbitam e um pinçamento dá zoom. Um clique com o botão direito sem arrastar é {{key:Enter}}, como nas outras guias. `3DORBIT` permite que o botão esquerdo oriente a vista até você pressionar {{key:Enter}} ou {{key:Esc}}.

- {{ui:Vistas}} (ou {{cmd:VIEW}}): Iso, Superior, Inferior, Frontal, Traseira, Esquerda, Direita, Perspectiva ou Paralela, e Ampliar para tudo.
- {{ui:Estilo}} (ou {{cmd:VSCURRENT}}, `VS`): Sombreado, Sombreado com arestas, Linha oculta, Estrutura de arame ou Raio X.

Os pontos que você clica se encaixam nos sólidos (cantos, arestas, faces) e no desenho 2D sobre o chão: as extremidades e pontos médios de suas linhas e arcos, e os pontos ao longo deles. As linhas 2D nunca são selecionadas na guia 3D. Quando um comando pede objetos 2D (EXTRUDE, REVOLVE, SWEEP), um clique escolhe um, um arrasto da esquerda para a direita pega o que está totalmente dentro da janela, e um arrasto da direita para a esquerda pega o que ela cruza, como na guia {{ui:Modelo}}.

Um cubo de vista fica no canto superior direito da guia 3D: clique em uma face, aresta ou canto para olhar a partir dali, arraste-o para orbitar, e o botão da casa volta à vista iso. Isso é {{ui:Automática}}, o início de {{ui:Indicador de canto}} em [configurações do CadCraft](topic:settings). Com {{ui:Cubo de vista}}, a guia {{ui:Modelo}} também mostra um cubo, olhando de cima; clicar em qualquer outro lado abre a guia 3D olhando dali. Com {{ui:Ícone de eixos}}, as duas guias mostram o marcador de eixos.

## Sólidos de outros programas

Um desenho de outro programa pode conter sólidos 3D, regiões e corpos (3DSOLID, REGION, BODY: o outro programa guarda a forma deles como dados ACIS). O CadCraft mostra os que estão no espaço modelo na guia 3D, na cor da camada deles e com as próprias arestas, na primeira vez que você abre a guia; a linha de comando informa então quantos foram desenhados.

- Eles aparecem como estão: você não consegue selecionar, mover nem alterar. Camadas desligadas ou congeladas os ocultam.
- Salvar como DWG grava cada um de volta sem alterações, em qualquer versão do DWG, de modo que o outro programa os recebe de novo. Arquivos DXF não os mantêm: o CadCraft os grava apenas em DWG, e avisa quando você salva como DXF.
- Desenhados: faces planas e faces de cilindros, cones, esferas, toros e superfícies spline simples, com arestas retas, arredondadas e spline. Uma face em qualquer outro tipo de superfície, ou uma que o CadCraft não consegue dispor, não é adivinhada: fica de fora e é listada, por exemplo "Not drawn yet (3D solids): 2 faces on spline-surface (sweepsur), a surface not drawn yet."
- Sólidos dentro de blocos ainda não são mostrados; "Sobre este arquivo" os conta.

Faces curvas são desenhadas como pequenas peças planas, então um sólido curvo pode parecer um pouco facetado de perto; você escolhe o quão fino abaixo.

### Como as faces curvas são desenhadas

Faces curvas são desenhadas como pequenas peças planas. A escolha está em {{ui:Faces curvas de sólidos de outros programas}} em [configurações do CadCraft](topic:settings): **Grosso** (15° entre as peças, menos triângulos, um desenho mais leve), **Normal** (7,5°, como antes), **Fino** (3,75°, mais redondo, mais pesado) ou **Personalizado**, em que você define três limites e o mais fino vence em cada face:

- o ângulo entre peças vizinhas, em graus;
- a distância até a face verdadeira, nas unidades do arquivo (0 significa sem limite): um arredondamento pequeno recebe poucas peças sob este limite e muitas sob o limite de ângulo;
- a maior aresta de uma peça, nas unidades do arquivo (0 significa sem limite).

Faces planas nunca mudam. Faces vizinhas sempre se encontram sem lacunas, em qualquer configuração.

Quando um desenho com esses sólidos abre, as opções de abertura fazem a mesma pergunta e informam aproximadamente quantos triângulos a escolha resulta. Na guia 3D, {{ui:Desenhar sólidos novamente}} muda a escolha sem reabrir e mostra os triângulos antes e depois. As linhas de planta, as vistas com linhas ocultas em uma folha e os STL, OBJ e GLB que você exporta do grupo 3D usam a mesma escolha (os sólidos de outros programas também estão nesses arquivos). Se uma escolha muito fina ultrapassar 2 milhões de triângulos para um único sólido, o CadCraft informa "Limit reached", indica a configuração que usou em vez disso e não deixa nenhuma face de fora.

A escolha fica nas configurações deste aplicativo, não no desenho; uma escolha mais fina torna o desenho mais pesado, mais lento para abrir, desenhar e exportar. Ela não é oferecida para STEP nem para outros formatos 3D, nem por sólido.

## Salvar e exportar

Salvar mantém o modelo 3D, em DWG e em DXF. Cada face é gravada como uma face 3D na camada `CC-3D`, para que outros programas mostrem os sólidos, e o CadCraft mantém sua própria cópia exata no arquivo, que lê de volta quando você abre o desenho novamente, com a vista 3D como estava (câmera, projeção e estilo visual). Faces 3D feitas por outros programas entram na guia 3D como faces soltas, agrupadas como um único grupo. Uma face 3D dentro de um bloco entra uma vez para cada referência desse bloco no modelo, posicionada e girada como a referência; no próprio bloco, e em uma folha, uma face 3D é desenhada plana, como o seu contorno.

{{ui:Exportar}} no grupo 3D baixa apenas os sólidos: GLB para visualizadores e a web ({{cmd:GLBOUT}}), OBJ ({{cmd:OBJOUT}}) ou STL para impressão 3D, em milímetros ({{cmd:STLOUT}}). {{cmd:EXPORT3D}} pergunta qual.

:::note
O modelo 3D está em tamanho real. Um desenho sem unidades é considerado em milímetros, então `1000` equivale a um metro. Se você alterar as unidades do desenho depois (Propriedades, sem nada selecionado), os sólidos são escalados junto, para continuar sobre o desenho, e o histórico informa isso. Um {{key:Mod+Z}} desfaz a mudança de unidades e a escala juntas.
:::
