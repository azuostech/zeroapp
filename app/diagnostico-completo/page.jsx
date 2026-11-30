import Image from 'next/image';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import IrcExperience from '@/components/irc/IrcExperience';
import { getIrcRequestContext } from '@/src/modules/irc/application/irc-access';
import { detectPlatformFromUserAgent } from '@/src/lib/platform/platform';
import { getCapabilities } from '@/src/lib/platform/capabilities';
import styles from './styles.module.css';

export const metadata = {
  title: 'Diagnóstico Completo | Finanças do Zero',
  description: 'Ferramenta de Diagnóstico, Identificador e Reprogramador de Crenças desenvolvida por Jackson Souza'
};

export const dynamic = 'force-dynamic';

export default async function DiagnosticoCompletoPage() {
  const context = await getIrcRequestContext();
  if (!context.ok && context.status === 401) redirect('/?next=/diagnostico-completo');

  if (!context.ok) {
    // Fluxo de compra: App Store 3.1.1 / regra equivalente do Google Play —
    // sem preço nem botão de compra no app nativo (ver
    // docs/plano-plataforma-e-shell-v2.md).
    const headersList = await headers();
    const platform = detectPlatformFromUserAgent(headersList.get('user-agent'));
    const capabilities = getCapabilities(platform);
    if (!capabilities.showUpgradeFlow) {
      redirect('/acesso-restrito?from=%2Fdiagnostico-completo');
    }

    const checkoutUrl =
      process.env.NEXT_PUBLIC_IRC_CHECKOUT_URL ||
      'https://pay.kiwify.com.br/ukTsTso';

    return (
      <main className={styles.offerShell}>
        <section className={styles.offerCard}>
          <Image src="/logo-zeroapp-light.png" alt="Finanças do Zero" width={72} height={72} priority />
          <span className={styles.eyebrow}>Diagnóstico Completo + Finanças do Zero</span>
          <h1>Aprofunde o que está por trás das suas decisões financeiras</h1>
          <p>
            São 6 temas e 12 respostas objetivas, cruzadas em um relatório personalizado com seus padrões,
            crenças e próximos movimentos.
          </p>
          <div className={styles.price}>R$ 47,90</div>
          <a className={styles.buyButton} href={checkoutUrl}>ADQUIRIR DIAGNÓSTICO COMPLETO</a>
          <Link className={styles.backLink} href="/app">Voltar ao Finanças do Zero</Link>
        </section>
      </main>
    );
  }

  return <IrcExperience />;
}
