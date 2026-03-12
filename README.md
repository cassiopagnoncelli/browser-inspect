# Browser Inspect - Advanced Fingerprinting & Bot Detection

![Node](https://img.shields.io/badge/Node.js-24%2B-339933?logo=nodedotjs&logoColor=white)
![Runtime](https://img.shields.io/badge/Runtime-Node%20HTTP-informational)
![Database](https://img.shields.io/badge/Database-SQLite-003B57?logo=sqlite&logoColor=white)
![License](https://img.shields.io/badge/License-Unlicensed-lightgrey.svg)

**Browser Inspect** é uma ferramenta avançada de fingerprinting de navegadores e detecção de bots que coleta **mais de 300 pontos de dados** do navegador e servidor para identificar inconsistências e comportamentos automatizados.

## 🎯 Funcionalidades

- ✅ **Browser Fingerprinting Completo**: Coleta WebGL, Canvas, Audio, WebGPU, Fonts, Client Hints, e muito mais
- ✅ **Bot Detection Avançada**: Detecta Puppeteer, Playwright, Selenium, PhantomJS, Electron, Nightmare
- ✅ **Server-Side Analysis**: Headers HTTP completos, IPs forwarded, geolocalização, TLS info
- ✅ **Inconsistency Detection**: Identifica inconsistências entre User-Agent, capabilities, e APIs do navegador
- ✅ **Persistent Logging**: SQLite database com histórico completo de requests
- ✅ **Client Hints**: Suporte completo a Sec-CH-* headers (UA, Platform, Viewport, Device Memory, etc.)

## 📊 Dados Coletados (300+ pontos)

### Client-Side (JavaScript)
- **Navigator**: userAgent, platform, languages, vendor, deviceMemory, hardwareConcurrency, maxTouchPoints, webdriver, pdfViewerEnabled, e **15+ propriedades extended**
- **Screen**: dimensions, colorDepth, orientation, multi-monitor detection
- **Viewport**: innerWidth/Height, outerWidth/Height, devicePixelRatio, visualViewport
- **WebGL/WebGPU**: vendor, renderer, limits, extensions, capabilities
- **Canvas/Audio Fingerprints**: Hashes únicos baseados em renderização
- **Fonts**: Detecção de fontes disponíveis e text metrics
- **Media**: Devices count, codec support (H.264, VP9, AV1, AAC, Opus)
- **Permissions**: Status de geolocation, notifications, camera, microphone, clipboard
- **Storage**: localStorage, sessionStorage, IndexedDB, cookies, quota estimation
- **Performance**: Navigation Timing, Resource Timing, Paint Timings, Memory
- **Bot Signals**: webdriver, headless UA, phantom/electron/selenium detection, window UI visibility
- **Browser Objects**: chrome, opr, safari object detection com propriedades completas
- **Intl APIs**: Collator, DisplayNames, ListFormat, Segmenter support
- **Speech Synthesis**: Lista completa de vozes disponíveis (forte indicador bot)
- **CSS Support**: Grid, Flex, Container Queries, Subgrid, Backdrop Filter
- **WebRTC**: Capabilities sem precisar de permissão
- **Error Stack**: stackTraceLimit para engine detection

### Server-Side (Node.js)
- **Headers HTTP**: Todos os headers incluindo raw headers
- **Client Hints**: Sec-CH-UA-*, Sec-CH-Viewport-*, Sec-CH-Device-Memory, Sec-CH-DPR
- **Forwarding/Proxy**: X-Forwarded-*, Forwarded, CF-Connecting-IP, True-Client-IP
- **Geolocation**: Cloudflare (cf-ipcountry, cf-city, cf-region), Vercel, Fly.io headers
- **TLS/SSL**: Cipher suite, ALPN protocol, peer certificate
- **Fetch Metadata**: Sec-Fetch-Site, Sec-Fetch-Mode, Sec-Fetch-Dest, Sec-Fetch-User
- **Connection**: Protocol, remote address/port, socket info

## 🚀 Como Funciona

1. Cliente acessa `/inspect`
2. **Server** coleta headers HTTP, IPs, geo data, TLS info
3. **Client JavaScript** coleta 300+ browser capabilities e fingerprints
4. Dados combinados são salvos no SQLite e exibidos na UI
5. Analise inconsistências para detectar bots

## Quick Start

### Requirements
- Node.js 24+ (or any Node version that supports `node:sqlite`)
- npm

### Run Locally
```bash
npm install
npm start
```

Server starts at `http://localhost:3000`.

## Configuration

Environment variables:
- `PORT`: server port (default `3000`)
- `NODE_ENV`: `development`, `test`, or `production` (default `development`)
- `SQLITE_DB_PATH`: optional custom SQLite file path (default `./sqlite-{NODE_ENV}.sqlite3`)

SQLite is required at startup. If the DB file/path cannot be created or opened, the server exits with an error.

## Deployment

Because SQLite3 is required, Vercel, Netlify and many others won't fulfil the job.
Render (`render.com`) is found to work nicely, though requires warming up the instance within 15 min in the simplest plan.

App demo is available at [browser-inspect.onrender.com](https://browser-inspect.onrender.com)

## npm Scripts

```bash
npm start
npm run start:dev
npm run start:test
npm run start:prod
```

## Routes

- `GET /`: plain-text health check response (`OK`).
- `GET /inspect`: inspector UI (`public/index.html`), also inserts a log row in SQLite.
- `GET /inspect.json`: server-side request snapshot as JSON.
- `GET /logs`: HTML page listing stored request logs.
- `GET /logs.json`: JSON array of stored request log entries.
- `GET /logs/download.json`: Forces download of stored request log entries as a JSON array file.
- `POST /logs/clear`: clears all stored logs and redirects back to `/logs`.

Response payloads are generally output as:
`{ "data": { "ip": { ... }, "user_info": { ... } } }`

## 🤖 Bot Detection

Esta ferramenta detecta automaticamente vários tipos de bots e automação:

### Detecções Críticas (Evidência Definitiva)
- ✅ `navigator.webdriver === true` (Selenium, Puppeteer, Playwright)
- ✅ Variáveis globais vazadas: `window._phantom`, `window.callPhantom`, `window.__nightmare`
- ✅ Objetos Electron/Node.js: `window.process`, `window.require`, `window.Buffer`
- ✅ Selenium markers: `window._selenium`, `window.domAutomation`, `window.__webdriver_*`
- ✅ Todas as barras UI invisíveis (`menubar`, `toolbar`, `locationbar` = `false`)

### Detecções Fortes
- ⚠️ `window.chrome` ausente quando User-Agent = Chrome
- ⚠️ WebGL vendor/renderer genéricos: "SwiftShader", "llvmpipe", "Mesa"
- ⚠️ `speechSynthesis.getVoices()` vazio em desktop
- ⚠️ `navigator.plugins.length === 0`
- ⚠️ Performance timing com valores impossíveis (todos timestamps iguais)

### Detecções Moderadas
- 🟡 Canvas/Audio fingerprint idênticos entre sessões
- 🟡 `navigator.languages` diferente de `Accept-Language` header
- 🟡 Screen dimensions sempre fixas (1920x1080 em todas as sessões)
- 🟡 Media codecs sem suporte (`canPlayType` retorna vazio)
- 🟡 Intl formats inconsistentes com locale declarado

## 🧪 Testando Detecção de Bots

### 1. Testar com Navegador Real
```bash
npm start
# Abra http://localhost:3000/inspect
# Copie o JSON e analise
```

### 2. Testar com Puppeteer/Playwright
```bash
npm install puppeteer
```

Exemplo de script para testar:
```javascript
const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('http://localhost:3000/inspect', { waitUntil: 'networkidle0' });

  await page.waitForTimeout(6000);
  const data = await page.evaluate(() => window.__CLIENT_INFO_JSON__);

  console.log(JSON.parse(data));
  await browser.close();
})();
```

### 3. Exemplo de Análise

```javascript
// Indicadores de bot
const isBotSignals = {
  webdriver: data.navigator.webdriver === true,           // CRÍTICO
  phantomDetected: data.botEnvironment.phantom._phantom,  // CRÍTICO
  allUIHidden: Object.values(data.windowUI).every(v => !v), // CRÍTICO
  chromeObjectMissing: !data.browserObjects.chrome.exists &&
                       data.navigator.userAgent.includes('Chrome'), // ALTO
  noVoices: data.speechSynthesis.voiceCount === 0,        // ALTO
  noPlugins: data.plugins.length === 0,                    // MÉDIO
};

const botScore = Object.values(isBotSignals).filter(Boolean).length;
console.log(`Bot Score: ${botScore}/6`);

if (botScore >= 3) {
  console.log('🤖 Definitivamente BOT');
} else if (botScore >= 2) {
  console.log('⚠️ Suspeito');
} else {
  console.log('✅ Provavelmente humano');
}
```

## 📚 Documentação Completa

- **[BROWSER_FINGERPRINT_GUIDE.md](./BROWSER_FINGERPRINT_GUIDE.md)**: Guia completo de detecção de bots com exemplos e análise de todos os 300+ pontos de dados

## 🔍 Casos de Uso

1. **Affiliate Marketing**: Filtrar tráfego bot em campanhas de cloaking
2. **Security**: Detectar automação maliciosa e web scraping
3. **Fraud Prevention**: Identificar contas fake e click fraud
4. **Analytics**: Separar tráfego humano de bot para métricas precisas
5. **Research**: Estudar fingerprinting e técnicas de evasão

## Notes

- Request/IP data quality depends on your client and any proxy/CDN in front of the app.
- The server emits `Accept-CH` and related client-hints headers; reload once in supported browsers to see richer hints.
- Proxy headers like `x-forwarded-*`, `cf-*`, and provider geo headers are surfaced when present.
- **Bot detection is probabilistic**: Use multiple signals for accurate detection
- **Stealth bots can evade some checks**: Always combine with behavioral analysis
