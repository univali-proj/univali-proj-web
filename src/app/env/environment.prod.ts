export const environment = {
    production: true,
    apiBaseUrl: 'https://confitto-api.vercel.app',
    apiPrefix: '/api/v1',
    contactNumber: '5547999999999', // Adicionar número de contato correto em produção
    // Notificações por e-mail (issue #20): manter false até a API (#17) expor o endpoint.
    emailNotificationsEnabled: false,
    emailNotificationsEndpoint: '/notifications/email'
};