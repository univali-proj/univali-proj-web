export const environment = {
    production: false,
    apiBaseUrl: 'http://localhost:8000',
    apiPrefix: '/api/v1',
    contactNumber: '5547999999999',
    // Notificações por e-mail (issue #20): manter false até a API (#17) expor o endpoint.
    emailNotificationsEnabled: false,
    emailNotificationsEndpoint: '/notifications/email'
};