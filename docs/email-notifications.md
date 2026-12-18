# Notificações por e-mail (issue #20 web / #17 API)

O lado web já compõe e dispara as notificações de pedido, mas o **envio
fica desabilitado** até a API implementar o serviço de e-mail (issue #17
do repositório da API). Nenhuma credencial fica no front: quem fala com o
SMTP é a API.

## Como funciona no web

- Serviço: `src/app/core/notifications/email-notification.service.ts`
  (`EmailNotificationService.notify(event, { to, orderId, orderCode, customerName })`).
- Gatilhos atuais:
  - admin conclui um pedido → `order_ready`;
  - admin cancela um pedido → `order_cancelled`;
  - cliente abre "Meus pedidos" e há pedido pago ainda não notificado
    (marca `confitto_paid_notified_<id>` no `localStorage`) → `order_paid`,
    uma única vez por pedido/navegador.
- Falhas são silenciosas: `notify` emite `false` e nunca propaga erro,
  para a notificação não quebrar o fluxo do pedido.

## Contrato esperado da API

`POST {apiBaseUrl}{apiPrefix}/notifications/email` (autenticado, mesmo
Bearer das demais rotas), com o corpo:

```json
{
  "event": "order_paid | order_cancelled | order_ready",
  "to": "cliente@example.com",
  "subject": "Pagamento confirmado — pedido ABC123 | Confitto",
  "body": "Olá, Maria!\n\nRecebemos o pagamento...",
  "order_id": 42
}
```

- `subject` e `body` (texto puro) já vêm compostos pelo web; a API só
  entrega a mensagem. Se a API preferir compor os textos, pode ignorar
  `subject`/`body` e usar `event` + `order_id` — o payload já carrega os dois.
- Resposta esperada: `2xx` quando aceito para envio (ex.: `202 Accepted`
  ou `200 { "ok": true }`). Qualquer erro é tratado pelo web como falha
  silenciosa (sem retry automático).
- Sugestão para a API: validar que o usuário autenticado pode notificar
  aquele `order_id` (dono do pedido ou admin) e que `to` corresponde ao
  cliente do pedido, para o endpoint não virar relay aberto.

## Variáveis de ambiente do lado da API (exemplo, sem segredos)

Configurar no ambiente da API (nunca versionar valores reais):

```dotenv
SMTP_HOST=smtp.exemplo.com
SMTP_PORT=587
SMTP_USER=notificacoes@exemplo.com
SMTP_PASSWORD=<segredo definido no provedor de hospedagem>
EMAIL_FROM=Confitto <notificacoes@exemplo.com>
```

## Como habilitar no web

Quando o endpoint existir na API, ligue a flag nos dois environments
(`src/env/environment.local.ts` e `src/env/environment.prod.ts`):

```ts
emailNotificationsEnabled: true,
emailNotificationsEndpoint: '/notifications/email', // ajuste se a rota mudar
```

Enquanto `emailNotificationsEnabled` for `false` (padrão atual), nenhum
request é feito.
