---
title: Enviar um desenho para um laser
summary: Abra o painel Laser, escolha o que cada camada faz (cortar, marcar, gravar, preencher, imagem), veja a prévia dos movimentos da cabeça, salve o G-code em modo laser GRBL, ou envie a partir do navegador depois de enquadrar o trabalho.
keywords: entrada, saída, perfuração, sobrecorte, perfuração (picote), ponto inicial, sentido de corte, laser, cortadora a laser, gravadora a laser, GRBL, G-code, gcode, gravar, preencher, dithering, gravação de imagem, marcar, cortar, Web Serial, enquadrar o trabalho, potência, velocidade, passadas, LASER, LASERCUT, CNC
from: b2254f8d
---

O painel {{ui:Laser}} transforma as camadas de um desenho em um programa para um laser que roda GRBL (a maioria dos controladores de diodo e CO2 de uso amador e de pequenas oficinas). Digite `LASER` (ou `LASERCUT`) e pressione {{key:Enter}}, ou escolha {{ui:Laser…}} no menu {{ui:Mais}} do grupo {{ui:Vista}}. Nos estilos de faixa, ele fica no menu {{ui:Arquivo}} e ao lado de {{ui:Plotar}}. O painel abre sobre o desenho e permanece aberto enquanto você desenha: a prévia acompanha cada alteração.

:::warning
Teste cada configuração antes em sobras, use óculos de proteção adequados ao seu laser, mantenha a tampa fechada onde houver uma, e nunca deixe um laser ligado sem supervisão. Os números com que uma camada começa são marcadores, não recomendações para nenhum material.
:::

## O que é enviado

O painel lê o modelo (não as folhas), nas camadas que estão ligadas e descongeladas:

- Linhas, arcos, círculos, polilinhas (os segmentos de arco continuam arcos), elipses e splines. Uma forma que termina onde começa conta como fechada.
- Os blocos são desmontados: um objeto na camada 0 dentro de um bloco segue a camada da referência de bloco.
- Uma hachura envia o seu contorno, então um logotipo hachurado em uma camada de **Preencher** é preenchido.
- Uma imagem (`IMAGEATTACH`) é gravada em uma camada configurada para **Gravar imagem**, quando está reta (não girada nem inclinada) e o seu arquivo está aberto no CadCraft.
- Textos, cotas, linhas de chamada, pontos e linhas de construção não são enviados; o painel informa quantos deixou de fora. Para gravar um texto, desenhe as letras como formas ou hachure-as.

Os tamanhos saem em milímetros a partir das unidades do desenho (`UNITS`): um desenho em polegadas é multiplicado por 25,4. Um desenho sem unidades definidas é enviado com uma unidade para um milímetro. Marque {{ui:Somente os objetos selecionados}} para enviar parte do desenho.

## Escolher o que cada camada faz

Cada camada com algo nela é uma linha. {{ui:Faz}} a define como **Cortar**, **Marcar**, **Gravar linhas**, **Preencher formas**, **Gravar imagem** ou **Não enviar**, com um {{ui:Potência %}}, uma {{ui:Velocidade mm/min}} e um número de {{ui:Passadas}}. Cada alteração é um passo de desfazer e fica salva no desenho: DWG (todas as versões que o CadCraft salva) e DXF mantêm as configurações, então o desenho abre com elas da próxima vez. Outros programas abrem o arquivo como antes; eles veem um bloco não usado chamado CADCRAFT_LASER (limpá-lo lá remove as configurações).

- **Preencher** queima o interior das formas fechadas em linhas, espaçadas por {{ui:Espaçamento entre linhas}}, em um {{ui:Ângulo}}, nas duas direções ou em uma só, com um sobrepasso para que a cabeça esteja em velocidade quando o laser ligar; a hachura cruzada acrescenta uma segunda passada a 90°. Uma forma com furo fica aberta no furo.
- **Gravar imagem** transforma uma imagem em pontos (Floyd–Steinberg, Atkinson, ordenado, ou simplesmente preto e branco em um limiar) ou, com *Níveis de cinza*, em potência variável.
- Ordem: primeiro imagens e preenchimentos, depois gravação de linhas, depois marcações, e por último cortes, para que uma peça já cortada não se mova enquanto é gravada. Dentro de uma camada, os caminhos vão **de dentro para fora** (um furo antes da chapa em que está), sempre passando ao mais próximo.

## Guardar o que funcionou: minhas configurações

Quando você encontrar números que funcionam, guarde-os com um nome. Na linha de uma camada, {{ui:Salvar como…}} pede um nome e uma nota, e guarda o modo, a potência, a velocidade e as passadas dessa camada (para camadas de preenchimento e de imagem, também o espaçamento de linhas, o ângulo, o sobrepasso e a direção). A lista {{ui:Minhas configurações}} em cada linha passa a oferecê-la; escolher uma copia os seus números para aquela camada, em um passo de desfazer. As entradas que correspondem ao tipo da camada aparecem primeiro.

- O aplicativo não traz valores: a lista é sua, e começa vazia. Teste em sobras e anote o que funciona.
- {{ui:Minhas configurações…}} abaixo da tabela renomeia uma entrada, edita a sua nota, a apaga, e exporta ou importa a lista como arquivo. Importar um nome que já existe pergunta se deve manter as duas (a nova recebe "(2)") ou substituir.
- A lista fica guardada neste navegador, para todos os desenhos e para o CadCraft e o PartCraft aqui. Ela não é salva no desenho: um desenho guarda seus próprios números de camada, então abre igual em outro computador. Leve a lista para outro computador com exportar e importar.
- Ainda não testado: as janelas do CadCraft Studio, e um laser real.

## Encontrar os números para um novo material: grades de teste

Uma chapa nova e nenhum número? Pressione {{ui:Grade de teste…}} abaixo das camadas. O painel cria uma pequena grade rotulada própria, para gravar em sobras. Seu desenho e suas camadas não são tocados: a prévia, {{ui:Salvar G-code…}}, {{ui:Enquadrar o trabalho}} e {{ui:Enviar trabalho}} funcionam sobre a grade enquanto o bloco está aberto, e {{ui:Fechar grade de teste}} devolve o trabalho do seu desenho. O envio fica desligado até a cabeça enquadrar esta grade, como para qualquer trabalho. O aplicativo não traz valores de material: cada intervalo começa vazio e você o digita. Uma potência acima de 100 % ou mais de 20 linhas ou colunas é limitada, e o painel informa isso. O bloco mostra o tamanho que a grade ocupa na mesa e avisa quando ela é maior que a mesa que você informou em {{ui:Máquina}}.

- **Potência e velocidade**: as linhas variam a potência, as colunas variam a velocidade (ou o número de passadas). Cada quadrado é cortado, marcado ou preenchido, e os números ao lado das linhas e colunas são gravados como traços na potência e velocidade do rótulo (começam nos menores dos seus intervalos). Olhe a grade, escolha o quadrado que funcionou, e digite a sua linha e coluna em {{ui:Salvar um quadrado como minha configuração}} para guardá-lo em Minhas configurações.
- **Espaçamento de linhas**: quadrados preenchidos com uma potência e velocidade, do seu espaçamento mais próximo até o mais largo. Escolha o mais largo que ainda preenche de modo uniforme.
- **Kerf (largura do corte)**: uma tira com fendas de larguras crescentes em torno de uma largura nominal, e uma tira de encaixes da largura nominal, ambas numeradas. Corte as duas, e descubra a fenda em que um encaixe entra justo: a largura do corte é cerca de (nominal − largura dessa fenda) ÷ 2 para essas configurações. Isso apenas mede o kerf; não desloca nenhum caminho.
- **Foco**: linhas paralelas numeradas com uma potência e velocidade. A cabeça pausa antes de cada linha (`M0`): mova-a à mão para uma nova altura, retome no controlador, e a linha mais fina e nítida mostra o melhor foco. Em uma máquina com eixo Z, a grade pode alterar a altura sozinha (veja [Uma máquina com eixo Z](topic:laser-cutting#a-machine-with-a-z-axis)).

Ainda não testado: uma máquina real e as janelas do CadCraft Studio.

## Gravar um código QR

Desenhe-o com {{cmd:QRCODE}} (veja [QRCODE](topic:commands)), deixe **Contorno** desligado, e defina a camada do código como **Preencher formas** no painel {{ui:Laser}}: a prévia mostra as linhas do código, uma passada de linha por linha de quadrados. Dê ao código um Tamanho ou Módulo que você tenha testado: um código pequeno pode deixar de ser lido depois de gravado, e isto não foi testado aqui com um celular. Coloque o código em uma camada própria, para que as outras camadas mantenham suas configurações.

## Várias operações em uma camada

Uma camada pode executar mais de uma operação sobre as suas próprias formas, por exemplo preencher um logotipo e depois cortar em volta dele, sem copiar as formas para uma segunda camada. Sob uma camada que é Cortar, Marcar, Gravar linhas ou Preencher formas, pressione {{ui:Adicionar operação}}: aparece uma linha recuada com as suas próprias caixas {{ui:Faz}}, {{ui:Potência %}}, {{ui:Velocidade mm/min}} e {{ui:Passadas}}, as configurações que acompanham aquele modo, e a sua própria lista {{ui:Minhas configurações}}. Uma camada pode ter até três operações extras (quatro no total). Uma camada que está em {{ui:Não enviar}} ou uma camada de {{ui:Gravar imagem}} não pode receber operações extras: se você trocar uma dessas camadas para um desses modos, as operações extras dela são retiradas e o painel informa isso; {{ui:Desfazer}} as devolve.

- {{ui:Remover}} retira uma operação extra. {{ui:Mover para cima}} e {{ui:Mover para baixo}} trocam uma operação de lugar com a vizinha (a primeira extra troca com a linha da própria camada).
- A prévia desenha todas as operações, por exemplo as linhas de preenchimento e o contorno de corte juntos, e o tempo e o comprimento de queima são somados.
- O G-code salvo tem uma linha de comentário para cada uma, como `; camada A, operação 2 de 2: corte potência 80% velocidade 300 x1`, e as palavras S e F mudam entre elas.
- Ordem: a menos que você marque {{ui:Manter esta camada junta}}, o trabalho inteiro ainda executa primeiro os preenchimentos, depois a gravação de linhas, depois as marcações e por último os cortes, em todas as camadas. Com a marcação, todas as operações dessa camada são executadas uma após a outra, na ordem das linhas, antes da camada seguinte; o grupo fica onde estaria o seu modo mais antigo.
- Entradas e saídas (abaixo): entrada, perfuração, sobrecorte e perfuração (picote) são definidos em cada operação de Corte ou Marcação; um ponto inicial ou um sentido que você escolher na prévia vale para toda operação de corte ou marcação daquela camada.
- Uma operação de preenchimento precisa de formas fechadas; linhas abertas na camada ficam para as outras operações, e o painel registra isso.

Ainda não testado: uma máquina real e as janelas do CadCraft Studio. Ainda não construído: operações extras em uma camada de imagem, e um deslocamento de kerf para cada operação.

## Gravar uma imagem só dentro de uma forma

Uma camada de imagem pode ser mascarada com formas. Desenhe formas fechadas (um círculo para um porta-copos, por exemplo) em uma camada própria. Na linha da imagem, em {{ui:Camada de máscara}}, escolha essa camada, depois escolha {{ui:Dentro das formas}} ou {{ui:Fora das formas}}. Só a parte escolhida é gravada, e a prévia, o tempo e o G-code salvo acompanham.

- Uma forma dentro de outra forma é um furo, então dois círculos um dentro do outro formam um anel.
- {{ui:Borda suave (mm)}} esmaece a gravação por essa distância (de 0 a 20 mm) em vez de parar na linha. Uma borda suave é aplicada antes de a imagem ser transformada em pontos, então o esmaecimento aparece como pontos que afinam.
- Só formas fechadas contam. Linhas abertas na camada de máscara são ignoradas, e o painel informa quantas. Se a camada de máscara não tiver nenhuma forma fechada (ou não existir mais), a imagem é gravada inteira, com uma nota.
- A camada de máscara não é cortada, a menos que você lhe dê uma operação (por exemplo Cortar), e nesse caso ela é cortada depois de a imagem ser gravada.

Ainda não testado: uma máquina real e as janelas do CadCraft Studio. Ainda não construído: uma segunda imagem como máscara, e as partes transparentes de uma imagem como máscara.

## Gravar a profundidade em etapas

Uma imagem em tons de cinza em que o escuro significa fundo (uma moeda, um mapa, um rosto) pode ser gravada em passadas por etapas, para que as partes escuras sejam percorridas mais vezes do que as claras. Na linha da imagem, em {{ui:Passadas de profundidade (0 = desligado)}}, digite o número de etapas (2 a 32). Oito etapas dão oito queimas, cada uma menor que a anterior: a etapa 1 cobre tudo o que não é branco, e cada etapa seguinte cobre apenas a parte mais funda da anterior.

- {{ui:Profundo onde}} escolhe {{ui:Escuro é profundo}} ou {{ui:Claro é profundo}}.
- {{ui:Potência, primeira etapa %}} e {{ui:Potência, última etapa %}} definem a potência da etapa 1 e da última, subindo de modo uniforme entre elas. Valores iguais queimam todas as etapas na mesma potência.
- {{ui:Pausa entre etapas (s)}} para a cabeça com o laser desligado por esse número de segundos entre as etapas (0 a 600), por exemplo para refocar à mão.
- Com passadas de profundidade ligadas, o método de imagem e os níveis de potência não são usados: cada etapa é uma queima simples. As {{ui:Passadas}} da camada repetem cada etapa. Uma máscara na camada vale para todas as etapas.
- {{ui:Prévia da etapa}} mostra todas as etapas empilhadas ou apenas uma. O G-code tem um comentário `; etapa de profundidade k de n` antes de cada etapa. Uma etapa sem nada a queimar é pulada, e o painel informa isso.

**Para experimentar:** coloque uma imagem (a rampa de cinza ou uma foto) no desenho, em uma camada própria; abra o painel Laser em {{ui:Vista}} › {{ui:Mais}} › {{ui:Laser…}}; espere o painel ler a imagem; defina a camada como {{ui:Gravar imagem}}; digite 4 em {{ui:Passadas de profundidade (0 = desligado)}}; e escolha a etapa 1, 2, 3 ou 4 em {{ui:Prévia da etapa}} para ver cada queima menor. Voltar as passadas de profundidade para 0 gera o mesmo G-code de antes. As configurações de profundidade são salvas com o desenho, e Desfazer as retira.

O tempo é a soma das etapas e das pausas. Isto está em fase de laboratório. Ainda não testado: uma máquina real, a profundidade alcançada em um material, e as janelas do CadCraft Studio. Ainda não construído: refocar sozinho entre as etapas, e uma imagem de profundidade feita a partir de um modelo 3D.

## Onde um corte começa e termina

Sob cada camada de **Cortar** ou **Marcar** há uma linha, {{ui:Inícios e fins}}, vazia no início:

- {{ui:Entrada}} e {{ui:Saída}}: **Reta** ou **Arco**, com um comprimento em mm. Uma entrada fica do lado da sobra: fora de uma peça, dentro de um furo, de modo que a marca de perfuração e o bico final caiam no desperdício. Um arco é um quarto de círculo que se une ao contorno com suavidade; uma entrada reta encontra o contorno a 45°. Uma entrada que cruzaria outra linha, ou que entraria na peça (um arco grande demais para um furo pequeno), é omitida para essa forma, e o painel informa quantas.
- {{ui:Atraso de perfuração (s)}}: a cabeça para no início de cada caminho e o laser fica ligado por esse tempo. Isso é escrito como `M3`, `G4 P` e a palavra de modo de novo, porque no modo dinâmico (`M4`) uma cabeça parada queima com potência zero. Ele acrescenta o atraso à estimativa de tempo de todo caminho.
- {{ui:Sobrecorte (mm)}}: o caminho continua além do seu início por essa distância antes da saída, para que a junção seja queimada completamente.
- {{ui:Perfuração (picote): queima (mm)}} e {{ui:pula (mm)}}: a linha é queimada no primeiro comprimento, pulada (laser desligado) no segundo, e assim por diante; o último trecho é encurtado. Funciona em caminhos abertos e fechados. Um contorno perfurado não tem entradas nem sobrecorte.

Com várias passadas, as entradas e o atraso de perfuração valem só para a primeira passada; as seguintes começam no contorno.

Para escolher onde um contorno começa e em que sentido ele corre, clique com o botão direito nele na prévia: {{ui:Começar aqui}}, {{ui:Percorrer no sentido horário}}, {{ui:Percorrer no sentido anti-horário}}, {{ui:Como desenhado}} ou {{ui:Redefinir esta forma}}. Um pequeno ponto roxo com uma seta mostra cada início e o seu sentido; as entradas são desenhadas em cinza mais escuro. {{ui:Redefinir todos os inícios}} limpa todas as escolhas. As escolhas são salvas com o trabalho e encontradas de novo pelo contorno mais próximo: se você alterar o desenho de modo que um início deixe de estar sobre uma forma, o painel informa que ele foi deixado de fora. Um toque longo em uma tela sensível ao toque ainda não abre o menu.

Ainda não testado: uma máquina real, deslocamento de kerf junto com as entradas (não há deslocamento de kerf), aletas, entradas em caminhos abertos, as janelas do CadCraft Studio e telas sensíveis ao toque.

## Uma máquina com eixo Z

Se a cabeça do seu laser sobe e desce por um motor, marque {{ui:Esta máquina tem eixo Z}} em {{ui:Máquina}}. Digite a {{ui:Velocidade Z (mm/min)}} e a {{ui:Z mais baixo (mm)}} e {{ui:Z mais alto (mm)}} que a cabeça pode alcançar. Então aparecem dois campos em cada camada (e em cada operação extra):

- {{ui:Deslocamento de foco (mm)}}: o Z em que a camada queima, uma vez só, por exemplo para focar em uma tábua grossa sem calços.
- {{ui:Descida (mm)}}: a cabeça desce essa distância antes de cada passada após a primeira; assim, um corte de compensado de 6 mm em três passadas, com descida de 2, queima em Z 0, -2 e -4, e o feixe continua em foco à medida que o corte se aprofunda. Sob a camada, o painel lista o Z de cada passada.

Z 0 é onde você define o zero de trabalho na máquina, e um Z negativo é mais baixo. O arquivo nunca define o zero de Z por conta própria, e move Z apenas com o laser desligado (o controlador recebe antes `M5`, e a velocidade da próxima queima é escrita de novo). No fim, a cabeça volta a Z 0 e depois a X0 Y0. Se uma passada for além do Z mais baixo ou mais alto que você digitou, o painel nomeia a camada e a passada, e nada é salvo nem enviado até você alterar isso. O enquadramento nunca move Z.

Com etapas de profundidade ligadas para uma imagem, a descida vale para as passadas de cada etapa. Em {{ui:Grade de teste…}}, a grade de foco oferece {{ui:Alterar Z sozinho}} com um {{ui:Passo de Z (mm)}}: a linha 1 queima em Z 0, a linha 2 uma etapa acima, e assim por diante, sem pausa. Teste antes em sobras. Testado em laboratório pela leitura do arquivo; não testado em uma máquina real.

## Um acessório rotativo

Um acessório rotativo gira uma peça redonda (um copo, uma caneca, uma caneta) sob o laser. Ele é conectado onde estava um motor de eixo, então o controlador continua contando o deslocamento nesse eixo, e o arquivo precisa pedir mais ou menos dele. Marque {{ui:Acessório rotativo (rolo ou mandril)}} em {{ui:Máquina}}, e os tamanhos do seu desenho saem como os tamanhos na superfície: um nome desenhado com 60 mm de altura tem 60 mm de altura em volta do copo, não achatado nem esticado.

- {{ui:Tipo de acessório}}: um {{ui:Rolo}} gira a peça por atrito, então a peça se move tão rápido quanto a superfície do rolo, e o {{ui:Diâmetro do rolo (mm)}} é o que conta, seja qual for a peça. Um {{ui:Mandril}} segura a própria peça, então o {{ui:Diâmetro da peça (mm)}} é o que conta.
- {{ui:Substitui o eixo}}: o eixo que o acessório assumiu (geralmente Y). Só esse eixo é escalado.
- {{ui:Milímetros por volta (como o controlador conta)}}: o deslocamento que o controlador recebe nesse eixo para uma volta completa do rolo (rolo) ou do mandril (mandril). Para encontrá-lo, envie um pequeno movimento de teste nesse eixo, anote quanto você enviou e o ângulo que a peça girou, digite os dois em {{ui:Calcular}} e pressione o botão: o valor é preenchido (100 mm enviados que giraram 90° dão 400 mm por volta).

O arquivo escreve o eixo de rotação vezes a escala, e reduz ou aumenta cada movimento para que a velocidade na superfície continue sendo a que você digitou. O cabeçalho do arquivo diz o que foi usado. Uma grade de teste passa pelo mesmo gerador, então também é escalada. O painel mostra a escala, o sentido em volta da peça, e quantos milímetros e graus o trabalho cobre. Se o trabalho for mais longo que a volta, um aviso informa isso (uma faixa completa é um trabalho desejado, então salvar e enviar continuam funcionando). Com um rolo, o diâmetro da peça é opcional e usado só para essa verificação.

Linhas de varredura que correm ao longo do eixo de rotação balançariam o acessório para a frente e para trás na velocidade de varredura: o painel avisa isso para uma camada de preenchimento ou de imagem; gire o ângulo de varredura em 90°. O comprimento da mesa no eixo de rotação não é verificado.

Definir o foco sobre uma superfície redonda é tarefa sua, assim como verificar as configurações do próprio acessório no controlador. Teste tudo antes em sobras. Não testado: um acessório rotativo e uma máquina reais, e as janelas do CadCraft Studio. Ainda não construído: saída como ângulo em um eixo A, cones, e um rotativo com cortador de plasma (a marcação não é oferecida ali).

## Prévia e depois salvar

A prévia desenha o que a cabeça faz: linhas de queima em cor, movimentos rápidos em cinza, e uma caixa verde em volta de tudo o que é queimado. Abaixo dela aparecem o tamanho, o comprimento de queima e uma estimativa de tempo (sem aceleração; uma máquina real leva mais tempo). {{ui:Salvar G-code…}} grava G-code em modo laser GRBL: `$32=1`, `M4` (ou `M3`) com valores S, movimentos `G0` e `G1`, `M5` no fim. X0 Y0 é o canto inferior esquerdo do trabalho, a menos que você escolha a origem do desenho: defina ali o zero de trabalho da sua máquina.

## Enviar a partir do navegador

No Chrome e no Edge, {{ui:Conectar…}} pede que você escolha a porta USB do laser. Nada se conecta nem envia até você pressionar um botão. Pressione {{ui:Enquadrar o trabalho}} primeiro: a cabeça percorre a caixa do trabalho com o laser **desligado** (ou na potência baixa que você definir para um apontador), para que você veja onde vai queimar. Só então {{ui:Enviar trabalho}} fica disponível, e ele se desliga de novo se você alterar qualquer coisa. {{ui:Pausar}} segura a cabeça, {{ui:Parar}} também a segura, reinicia o controlador (o laser se desliga) e envia `M5`. Onde falta Web Serial (Firefox, Safari e o CadCraft Studio, que ainda não tem Web Serial), o painel oferece apenas salvar: salve o G-code e envie-o com o programa do próprio laser.

Uma cortadora a plasma precisa de um arquivo diferente (tocha ligada e desligada, uma pausa de perfuração, três alturas): veja [Salvar um desenho para uma cortadora a plasma](topic:plasma-cutting).

## Ainda não construído

Ainda não construído: formatos de outros controladores (Ruida, lasers Marlin, arquivos de fabricantes), aletas, entradas em caminhos abertos, deslocamento de kerf (a grade de teste mede o kerf, mas não desloca caminhos), tabelas de materiais (o aplicativo não traz nenhuma; mantenha as suas em Minhas configurações), saída como ângulo em um eixo A, cones, alinhamento por câmera, texto como contornos.
