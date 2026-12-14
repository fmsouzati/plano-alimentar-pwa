# Legal / Compliance

Este documento registra decisões de produto, não substitui parecer jurídico.

## CREF
### Beta
CREF não bloqueia participação dos testadores.

### Comercial
Antes de funções profissionais reguladas em produção:
- revisar Lei 9.696/1998 e regulamentação vigente;
- validar requisitos CONFEF/CREF;
- validar registro da Pessoa Jurídica quando aplicável;
- definir Responsável Técnico;
- definir permissões exigindo credencial verificada.

## Responsável Técnico
A arquitetura suporta RT, mas não assume que a credencial do RT autoriza terceiros não registrados a exercer atividades profissionais reguladas.

## IA para atleta independente
Antes da comercialização, validar juridicamente:
- geração automatizada de treinamento;
- necessidade de supervisão/revisão profissional;
- linguagem e responsabilidade;
- termos e disclaimers.

## Nutrição
Nutrição está fora deste MVP. Antes de implementar prescrição alimentar, realizar análise regulatória específica.

## LGPD
Definir antes de produção:
- bases legais;
- consentimentos;
- finalidade;
- retenção;
- direitos do titular;
- processo de exclusão;
- operadores/suboperadores;
- transferências internacionais;
- DPA com fornecedores.

## Situação atual
Ver `docs/COMPLIANCE-STATUS.md` (status de cada item do backlog de conformidade) e `src/lib/legal.tsx` (textos-rascunho de Termos e Política).
