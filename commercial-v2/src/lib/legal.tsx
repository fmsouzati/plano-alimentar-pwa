import type { ReactNode } from "react";

// Textos legais (iteração 46). RASCUNHO: precisam de revisão de advogado antes de valer como definitivos.
// As versões precisam ser as mesmas de worker/privacy.ts (LEGAL_VERSIONS).
// Ao mudar um texto, troque a versão aqui e lá: quem aceitou a versão anterior aceita de novo.
export const LEGAL_VERSIONS = {
  TERMS: "2026-12-14-rascunho",
  PRIVACY: "2026-12-14-rascunho",
  HEALTH_DATA: "2026-12-14",
} as const;

export const LEGAL_UPDATED_AT = "14/12/2026";

// Preencher quando o Phil decidir (D1 e D2 do backlog de conformidade).
export const COMPANY = {
  name: "[Nome ou razão social — a definir]",
  document: "[CPF ou CNPJ — a definir]",
  address: "[Endereço — a definir]",
  contactEmail: "[E-mail de contato — a definir]",
  dpoName: "[Encarregado de dados — a definir]",
  dpoEmail: "[E-mail do encarregado — a definir]",
};

export const HEALTH_CONSENT_TEXT =
  "Autorizo o Duke Personal a guardar as informações de saúde que eu informar na avaliação (dores, lesões, condições de saúde, remédios, histórico de treino, medidas e composição corporal) e a mostrá-las ao Personal que me acompanha, ou ao Personal a quem eu pedir acompanhamento, com a única finalidade de prescrever e acompanhar o meu treino. Posso retirar esta autorização quando quiser em Perfil > Privacidade; sem ela, o Personal não vê a minha avaliação.";

export const HEALTH_NOTICE =
  "O Duke Personal é uma ferramenta de acompanhamento entre você e o seu Personal. O treino é prescrito e validado pelo Personal responsável. O app não faz diagnóstico e não substitui avaliação médica: se tiver dor, doença ou limitação, procure um médico antes de treinar.";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="legal-section"><h2>{title}</h2>{children}</section>;
}

function DraftBanner() {
  return <div className="legal-draft">Rascunho em revisão jurídica · versão {LEGAL_UPDATED_AT}</div>;
}

export function PrivacyPolicy() {
  return <article className="legal-text">
    <DraftBanner/>
    <h1>Política de Privacidade</h1>
    <p className="muted">Última atualização: {LEGAL_UPDATED_AT}</p>
    <p>Esta política explica quais dados o Duke Personal coleta, para que usa, com quem compartilha, por quanto tempo guarda e como você exerce seus direitos, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).</p>

    <Section title="1. Quem é o responsável pelos seus dados">
      <p>{COMPANY.name}, {COMPANY.document}, {COMPANY.address}. Contato: {COMPANY.contactEmail}.</p>
      <p>Encarregado de dados (DPO): {COMPANY.dpoName}, {COMPANY.dpoEmail}.</p>
    </Section>

    <Section title="2. Quais dados coletamos e para quê">
      <ul>
        <li><strong>Cadastro</strong> (nome, e-mail, telefone, data de nascimento, cidade, UF, senha): criar e proteger sua conta e permitir o contato com o seu Personal. A senha é guardada só em formato irreversível.</li>
        <li><strong>Avaliação e anamnese</strong> (dores, lesões, condições de saúde, remédios, histórico de treino, peso, altura, medidas e composição corporal): dados de saúde, usados só para o Personal prescrever e acompanhar o seu treino, com a sua autorização específica.</li>
        <li><strong>Rotina</strong> (disponibilidade, horários de trabalho, sono, refeições, atividades): montar um treino que cabe na sua semana.</li>
        <li><strong>Treino e evolução</strong> (plano prescrito, ajustes que você faz, histórico): mostrar seu treino e sua evolução.</li>
        <li><strong>Mensagens e eventos</strong>: conversa com o seu Personal e confirmação de presença em eventos.</li>
        <li><strong>Foto de perfil</strong> (opcional): identificação dentro do app.</li>
        <li><strong>Dados técnicos</strong> (registro de acesso, data e hora, ações de segurança): proteger a conta e investigar abuso. Não guardamos senha, nem conteúdo de saúde nesses registros.</li>
      </ul>
    </Section>

    <Section title="3. Bases legais">
      <ul>
        <li>Execução do contrato (Termos de Uso): cadastro, rotina, treino, mensagens e eventos.</li>
        <li>Consentimento específico e destacado: dados de saúde da avaliação.</li>
        <li>Cumprimento de obrigação legal e exercício de direitos: registros de acesso exigidos pelo Marco Civil da Internet.</li>
        <li>Legítimo interesse: segurança da conta e prevenção de fraude.</li>
      </ul>
    </Section>

    <Section title="4. Com quem compartilhamos">
      <ul>
        <li><strong>Seu Personal</strong>: vê seus dados de treino e, com sua autorização, sua avaliação. Ao pedir acompanhamento a um Personal, ele pode ver sua avaliação para analisar o pedido.</li>
        <li><strong>Cloudflare</strong> (hospedagem e banco de dados): guarda os dados por nossa conta. Pode haver transferência para fora do Brasil, com as garantias contratuais do fornecedor.</li>
        <li>Não vendemos dados. Não usamos ferramentas de publicidade, Analytics ou Pixel. Não usamos inteligência artificial para prescrever treino.</li>
      </ul>
    </Section>

    <Section title="5. Por quanto tempo guardamos">
      <ul>
        <li>Enquanto a conta estiver ativa.</li>
        <li>Ao excluir a conta, apagamos na hora seus dados pessoais, de saúde, rotina, treinos, mensagens e foto.</li>
        <li>Registros de acesso: guardados por 6 meses (Marco Civil da Internet) e depois apagados.</li>
        <li>[Prazos finais a confirmar na revisão jurídica.]</li>
      </ul>
    </Section>

    <Section title="6. Seus direitos">
      <p>Você pode, a qualquer momento:</p>
      <ul>
        <li>ver e baixar uma cópia dos seus dados (Perfil &gt; Privacidade &gt; Baixar meus dados);</li>
        <li>corrigir seus dados no Perfil;</li>
        <li>retirar a autorização dos dados de saúde (Perfil &gt; Privacidade);</li>
        <li>excluir sua conta e seus dados (Perfil &gt; Conta e privacidade &gt; Excluir conta);</li>
        <li>pedir informações ou reclamar pelo e-mail do encarregado. Respondemos em até 15 dias. Você também pode procurar a ANPD.</li>
      </ul>
    </Section>

    <Section title="7. Segurança">
      <p>Usamos conexão criptografada (HTTPS), senha guardada em formato irreversível, limite de tentativas de login, sessão que expira e acesso restrito por pessoa. Se houver um incidente que possa trazer risco a você, avisaremos você e a ANPD.</p>
    </Section>

    <Section title="8. Cookies">
      <p>O app usa apenas um cookie essencial, que mantém você conectado. Não usamos cookies de publicidade ou de análise. Se isso mudar, você será avisado e poderá escolher antes.</p>
    </Section>

    <Section title="9. Menores de idade">
      <p>[Regra para menores de 18 anos a definir — decisão D3.]</p>
    </Section>
  </article>;
}

export function TermsOfUse() {
  return <article className="legal-text">
    <DraftBanner/>
    <h1>Termos de Uso</h1>
    <p className="muted">Última atualização: {LEGAL_UPDATED_AT}</p>

    <Section title="1. O que é o Duke Personal">
      <p>Um aplicativo que conecta alunos e Personais para avaliação, prescrição e acompanhamento de treino. Fornecido por {COMPANY.name}, {COMPANY.document}.</p>
    </Section>

    <Section title="2. Papel do Personal e aviso de saúde">
      <p>{HEALTH_NOTICE}</p>
      <p>O Personal é o profissional responsável pela prescrição, pela validação do treino e pelas orientações que dá ao aluno. O app oferece as ferramentas; não prescreve treino por conta própria.</p>
    </Section>

    <Section title="3. Sua conta">
      <ul>
        <li>As informações do cadastro precisam ser verdadeiras.</li>
        <li>A senha é pessoal. Avise-nos se suspeitar de uso indevido e use "Sair de todos os aparelhos".</li>
        <li>Você pode excluir a conta quando quiser, dentro do app.</li>
      </ul>
    </Section>

    <Section title="4. Uso aceitável">
      <p>Não é permitido: usar o app para fins ilegais, ofender ou assediar outras pessoas nas mensagens, tentar acessar dados de outra pessoa, sobrecarregar ou atacar o serviço, ou copiar o conteúdo do app para revenda.</p>
    </Section>

    <Section title="5. Licença de uso">
      <p>Você recebe uma licença pessoal, não exclusiva e intransferível para usar o app. Os treinos prescritos pelo seu Personal são para seu uso pessoal.</p>
    </Section>

    <Section title="6. Pagamento, cancelamento e reembolso">
      <p>[A definir quando houver cobrança — decisão D4. Incluirá preço total antes de pagar, aviso de renovação, cancelamento dentro do app e direito de arrependimento de 7 dias.]</p>
    </Section>

    <Section title="7. Limitação de responsabilidade">
      <p>[Texto a definir na revisão jurídica.]</p>
    </Section>

    <Section title="8. Mudanças nestes termos">
      <p>Quando os termos mudarem, avisaremos no app e pediremos um novo aceite.</p>
    </Section>

    <Section title="9. Contato">
      <p>{COMPANY.contactEmail}</p>
    </Section>
  </article>;
}
