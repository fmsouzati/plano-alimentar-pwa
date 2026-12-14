# Revisão mobile — 03/12/2026

Referência: testes no iPhone/PWA instalado e prints enviados no encerramento da sessão.

## Direção visual

A aba `Semana` é a referência de escala do módulo Treino.

Semana, Musculação, Corrida e Funcional devem:
- usar a mesma largura útil;
- respeitar as mesmas margens laterais;
- não alterar a escala geral da página;
- não provocar overflow horizontal da página;
- usar seletores de sessão compactos;
- permitir rolagem horizontal somente dentro dos componentes destinados a isso.

## Iteração 14

### Cabeçalho do treino
- manter `Projeto Meia Maratona · 21,1 km` em uma linha no mobile;
- remover texto explicando que o plano foi importado da PWA pessoal;
- histórico/origem continua preservado no banco e na linha do tempo, não precisa ocupar a tela operacional.

### Card do ciclo
Exibir somente:
- Semana X de 16;
- intervalo de datas;
- fase atual, por exemplo `Desenvolvimento`.

Não repetir `Desenvolvimento` duas vezes.

### Abas
`Semana`, `Musculação`, `Corrida` e outras modalidades:
- mesma altura;
- mesma distância;
- mesma linha enquanto houver espaço;
- se houver modalidades adicionais, continuar em nova linha seguindo a mesma grade.

### Calendário semanal
Voltar ao comportamento semelhante à PWA pessoal:
- todos os dias na mesma faixa;
- arrastar horizontalmente;
- quinta/hoje continua destacada;
- o componente pode rolar, a página inteira não.

### Musculação
- remover o texto descritivo longo abaixo de `Full Body C + Esteira leve`;
- preservar ficha, séries, repetições e descanso;
- manter reordenação por arrastar;
- exclusão exige confirmação;
- `×` não pode apagar imediatamente.

### Timer
Usar como referência a PWA pessoal:
- cartão menor;
- fundo claro;
- tempo em destaque;
- presets `60s`, `90s`, `120s` em uma linha;
- `Play/Parar`, `Reiniciar`, `+30s` na linha abaixo;
- presets continuam iniciando automaticamente.

### Corrida / Funcional
- substituir cards altos por seletores compactos;
- manter terça, quinta e sábado visíveis/navegáveis;
- treino atual continua destacado;
- detalhes completos ficam na sessão abaixo, não dentro do botão de seleção.

### Status de salvamento
`Ajuste salvo para esta sessão` desaparece automaticamente após ~1,8 s.

## Critério de aceite mobile
Nenhuma aba de treino deve:
- aumentar ou diminuir a escala global do app;
- escapar para a direita;
- alterar a largura da barra inferior;
- obrigar zoom manual;
- usar cards de navegação muito maiores que as demais modalidades.
