# TrilhaLingo

Aplicação web de trilhas de estudo com tutor de IA. O frontend usa React, TypeScript, Vite e Tailwind CSS. O backend separado está em `C:\Users\Admin\Desktop\chatbot-iac` e usa AWS SAM, Lambda, API Gateway, Cognito, DynamoDB e S3.

## Executar localmente

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Para publicar uma build:

```powershell
npm run build
```

## Variáveis do frontend

O arquivo `.env.example` contém os domínios DNS e o app client público do Cognito. Não adicione client secret ao frontend.

Configure os mesmos valores como variáveis de ambiente de build no AWS Amplify:

- `VITE_COGNITO_DOMAIN`
- `VITE_COGNITO_CLIENT_ID`
- `VITE_COGNITO_REDIRECT_URI=https://www.midhia.mestre.web.ufersa.dev.br`
- `VITE_PROFILE_API_URL=https://api.midhia.mestre.web.ufersa.dev.br/profile`
- `VITE_CHAT_API_URL=https://chat.midhia.mestre.web.ufersa.dev.br/chatbot`

O login usa Authorization Code com PKCE no Hosted UI do Amazon Cognito e envia o ID token como Bearer nas chamadas à API.

## Configuração que depende do AWS e da UFERSA

1. O User Pool `us-east-1_NRJdtbnCe` já tem o app client público `7gapkbu6ro5lnlanrg18n8915i`, sem client secret, com Google, Authorization Code Grant, PKCE e escopos `openid`, `email` e `phone`.
2. Cadastre `https://www.midhia.mestre.web.ufersa.dev.br` e `http://localhost:5173` como callback e sign-out URLs.
3. No Amplify, associe o domínio `www.midhia.mestre.web.ufersa.dev.br` ao app e configure as variáveis acima.
4. No API Gateway, crie os domínios regionais `api.midhia.mestre.web.ufersa.dev.br` e `chat.midhia.mestre.web.ufersa.dev.br`, usando certificado ACM válido em `us-east-1`, e mapeie ambos ao estágio `Prod` da API. Os registros DNS devem apontar para os alvos regionais fornecidos pelo API Gateway.
5. Peça ao responsável da zona DNS `web.ufersa.dev.br` para criar os registros que Amplify e API Gateway fornecerem. Essa zona é institucional e não está no repositório.

O deploy do backend e as instruções para conferir a role do Bedrock estão no README da pasta `chatbot-iac`.
