// O que cada plataforma pode MOSTRAR — nunca controle de acesso (isso
// continua sendo decidido no servidor por tier/admin/RLS, como sempre foi).
//
// iOS: App Store 3.1.1 (sem compra fora do In-App Purchase, sem código pra
// liberar funcionalidade paga).
// Android: Google Play Payments — regra equivalente aplicada aqui do lado
// seguro. [A CONFIRMAR antes da publicação Android — ver
// docs/plano-plataforma-e-shell-v2.md]
const CAPABILITIES_BY_PLATFORM = Object.freeze({
  web: {
    showPricing: true,
    showUpgradeFlow: true,
    allowCodeRedemption: true,
    nativeShare: false,
    pushNotifications: false
  },
  ios: {
    showPricing: false,
    showUpgradeFlow: false,
    allowCodeRedemption: false,
    nativeShare: true,
    pushNotifications: true
  },
  android: {
    showPricing: false,
    showUpgradeFlow: false,
    allowCodeRedemption: false,
    nativeShare: true,
    pushNotifications: true
  }
});

export function getCapabilities(platform) {
  return CAPABILITIES_BY_PLATFORM[platform] ?? CAPABILITIES_BY_PLATFORM.web;
}
