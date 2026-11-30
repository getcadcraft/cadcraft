---
title: Abrir um DWG do CadCraft em outros programas
summary: Em quais programas um DWG salvo pelo CadCraft foi aberto, o que é verificado e o que fazer quando algum deles reclamar.
keywords: dwg, abrir em outros programas, compatibilidade, abre?, auditoria, trueview, outros programas CAD, dxf, verificar, salvar como dwg
from: 8bd9d0c3
---

## O que o CadCraft grava

{{ui:Salvar}} grava um DWG real, na versão em que o desenho chegou ou na que você escolher em {{ui:Salvar como}}: AutoCAD 2000, 2004, 2007, 2010, 2013 ou 2018. Nada é convertido pelas suas costas: o histórico lista tudo o que mudou no caminho (por exemplo, uma cor verdadeira gravada como a cor padrão mais próxima em um DWG 2000).

## Onde ele já foi aberto

Todo DWG que o CadCraft grava é aberto, em todas as versões, por programas que não são o CadCraft, entre eles o ODA File Converter (que verifica o arquivo e não repara nada nele). A leitura deles é comparada com a do CadCraft: objetos, camadas, blocos e atributos, cotas, hachuras, folhas e suas viewports. Cada DWG e DXF 2000 também é verificado contra as regras que os arquivos do próprio AutoCAD seguem: os números que o AutoCAD atribui a cada tipo de objeto, as tabelas e dicionários que ele espera, e cada handle e proprietário.

Uma pessoa nos informou que o AutoCAD 2024 não abriria um DWG ou um DXF feito aqui ("Arquivo de desenho inválido", "DXF inválido ou incompleto"). Esta versão altera o que esses arquivos tinham e que os do próprio AutoCAD não têm: a tabela de estilos de cota do DXF 2000 e as entradas de estilo de plotagem dela, e, em um DWG de 2004 ou posterior, a forma como os layouts e seus marcadores são numerados. Esses arquivos ainda não foram abertos no próprio AutoCAD, então não podemos garantir que abram ali; se você tem o AutoCAD, nos diga o que ele informa.

A abertura dos arquivos DWG do CadCraft no AutoCAD e no DWG TrueView gratuito está sendo verificada no Windows, tipo de objeto por tipo de objeto (AUDIT, camadas, folhas, cotas, hachuras, atributos, blocos dinâmicos, referências recortadas, imagens). Os resultados serão listados aqui quando estiverem prontos.

## Quando outro programa reclama

1. Salve de novo como DXF ({{ui:Salvar como}} › {{ui:DXF 2000}}) e abra esse: a maioria dos programas lê DXF.
2. Salve o DWG em uma versão mais antiga (2013 ou 2010).
3. Informe-nos no Discord qual programa e versão, e o que ele disse; o arquivo ajuda mais que tudo.
