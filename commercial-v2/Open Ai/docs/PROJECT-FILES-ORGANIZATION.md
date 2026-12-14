# Organização dos arquivos de atualização

## Fonte oficial

A fonte oficial do projeto é o repositório Git:

`C:\Users\Nicole Coimbra\Desktop\plano-alimentar-pwa`

A aplicação comercial fica em:

`commercial-v2`

Depois que uma atualização foi:
1. copiada para `commercial-v2`;
2. validada;
3. commitada;
4. enviada ao GitHub;

o ZIP usado para transporte não é mais necessário para manter o código.

## Downloads

Os arquivos `iteration-XX-*.zip` e as pastas extraídas em Downloads são artefatos temporários.

Após confirmar que a versão está no GitHub, pode:
- apagar as pastas extraídas;
- apagar os ZIPs antigos;
- manter apenas o ZIP da próxima atualização ainda não aplicada, se quiser.

Não copie as pastas inteiras `iteration-XX-*` para dentro de `commercial-v2`.

## Se quiser guardar um histórico dos ZIPs

Crie uma pasta separada do código-fonte, por exemplo:

`C:\Users\Nicole Coimbra\Desktop\plano-alimentar-pwa-artifacts\2026-12-03`

e mova os ZIPs para lá.

Isso evita:
- duplicar arquivos dentro do repositório;
- subir ZIPs grandes para o Git;
- confundir uma cópia antiga com o código atual.

## O que deve permanecer no repositório

Manter:
- código em `commercial-v2`;
- migrations;
- scripts realmente úteis;
- documentação em `docs`;
- `CHANGELOG.md`;
- histórico de commits do Git.

Não é necessário manter dentro do Git:
- ZIP de cada iteração;
- pasta extraída de cada ZIP;
- prints temporários;
- cópias repetidas do mesmo arquivo.

## Regra simples

`GitHub = histórico do código`

`docs = histórico das decisões`

`Downloads/ZIPs = transporte temporário`
