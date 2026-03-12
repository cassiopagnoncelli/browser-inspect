# 🔍 Browser Fingerprint & Bot Detection Guide

## 📊 Dados Implementados

Esta ferramenta agora captura **mais de 300 pontos de dados** do navegador para detectar bots e inconsistências.

---

## 🎯 Novos Dados Capturados (Implementados Agora)

### 1. **Navigator Extended** (`navigatorExtended`)
Propriedades adicionais do navigator que bots frequentemente esquecem de falsificar:

```json
{
  "oscpu": "Windows NT 10.0; Win64; x64",  // Firefox only
  "buildID": "20181001000000",             // Firefox only
  "productSub": "20030107",                // Chrome/Firefox
  "appCodeName": "Mozilla",
  "appName": "Netscape",
  "appVersion": "5.0 ...",
  "product": "Gecko",
  "onLine": true,
  "credentials": true,
  "keyboard": true,
  "locks": true
}
```

**🚨 Red Flags:**
- `productSub !== "20030107"` em Chrome/Firefox
- `appCodeName !== "Mozilla"`
- `product !== "Gecko"` em Firefox

---

### 2. **Browser Objects** (`browserObjects`)
Detecta presença e propriedades de objetos específicos do navegador:

```json
{
  "chrome": {
    "exists": true,
    "runtime": true,
    "loadTimes": false,
    "csi": false,
    "app": false,
    "keys": ["runtime", "loadTimes", ...]
  },
  "windowChrome": ["runtime", "loadTimes"],
  "opr": false,
  "safari": false
}
```

**🚨 Red Flags:**
- User-Agent diz "Chrome" mas `chrome.exists === false`
- Puppeteer: `chrome.runtime` ausente
- Playwright: lista de `keys` incompleta

---

### 3. **Window UI Visibility** (`windowUI`)
Navegadores headless retornam `false` ou `null` para todos:

```json
{
  "locationbar": true,
  "menubar": true,
  "personalbar": true,
  "scrollbars": true,
  "statusbar": true,
  "toolbar": true
}
```

**🚨 Red Flags:**
- **TODAS `false` ou `null`** = 99% bot headless
- Navegador real sempre tem pelo menos `scrollbars: true`

---

### 4. **Screen Extended** (`screenExtended`)
Posição de tela (multi-monitor detection):

```json
{
  "availLeft": 0,
  "availTop": 0,
  "left": 0,
  "top": 0,
  "isExtended": false
}
```

**🚨 Red Flags:**
- Valores sempre `0,0` em múltiplas sessões
- `screen.width !== screen.availWidth` mas `availLeft === 0`

---

### 5. **Bot Environment Detection** (`botEnvironment`)
Detecta variáveis globais vazadas por ferramentas de automação:

```json
{
  "phantom": {
    "_phantom": false,
    "callPhantom": false
  },
  "electron": {
    "process": false,
    "require": false,
    "Buffer": false
  },
  "nodejs": false,
  "nightmare": false,
  "selenium": false,
  "domAutomation": false
}
```

**🚨 Red Flags:**
- **QUALQUER `true`** aqui = definitivamente bot
- `window._phantom`, `window.callPhantom` = PhantomJS
- `window.process`, `window.require` = Electron/Node.js
- `window.__nightmare` = NightmareJS
- `window._selenium`, `window.domAutomation` = Selenium/ChromeDriver

---

### 6. **Error Stack Info** (`errorStack`)
Engine JavaScript fingerprinting:

```json
{
  "stackTraceLimit": 10,
  "hasStack": true,
  "stackPreview": "Error\n    at getErrorStackInfo ..."
}
```

**🚨 Red Flags:**
- `stackTraceLimit === 10` = V8 (Chrome, Edge, Node.js)
- `stackTraceLimit === undefined` = Firefox, Safari
- User-Agent vs. `stackTraceLimit` inconsistente

---

### 7. **Notification Info** (`notification`)
```json
{
  "permission": "default",
  "maxActions": 2
}
```

**🚨 Red Flags:**
- `maxActions` ausente em navegador recente
- `permission` sempre "denied" pode indicar bot

---

### 8. **Intl Extended** (`intlExtended`)
APIs de internacionalização (bots podem ter incompleto):

```json
{
  "supportedAPIs": {
    "Collator": true,
    "DateTimeFormat": true,
    "DisplayNames": true,
    "ListFormat": true,
    "Segmenter": true
  },
  "formats": {
    "number": "1.234.567,89",
    "date": "15/01/2024"
  }
}
```

**🚨 Red Flags:**
- Algum API `false` em navegador moderno
- `formats.number` não corresponde ao locale declarado
- Formato inconsistente com `Accept-Language` header

---

### 9. **Performance Extended** (`performanceExtended`)
```json
{
  "timeOrigin": 1705329600000,
  "timing": {
    "navigationStart": 1705329600000,
    "loadEventEnd": 1705329601234,
    "domContentLoadedEventEnd": 1705329600800
  }
}
```

**🚨 Red Flags:**
- Todos os valores idênticos (timestamp impossível)
- `loadEventEnd < domContentLoadedEventEnd` (ordem impossível)
- `navigationStart === 0`

---

### 10. **Media Codec Support** (`mediaCodecs`)
```json
{
  "video": {
    "mp4": "probably",
    "webm": "maybe",
    "hevc": "",
    "av1": "probably"
  },
  "audio": {
    "mp3": "probably",
    "aac": "probably",
    "opus": "probably"
  }
}
```

**🚨 Red Flags:**
- Todos os codecs retornam `""` (vazio)
- `mp4` e `aac` vazios em navegador moderno
- Suporte inconsistente com plataforma (Windows sem AAC?)

---

### 11. **WebRTC Info** (`webrtc`)
```json
{
  "supported": true,
  "rtpCapabilities": {
    "video": { "codecs": [...], "headerExtensions": [...] },
    "audio": { "codecs": [...] }
  }
}
```

**🚨 Red Flags:**
- `supported: true` mas `rtpCapabilities: null`
- Lista de codecs vazia
- Ausência de `VP8` ou `Opus` (codecs básicos)

---

### 12. **Speech Synthesis** (`speechSynthesis`)
```json
{
  "voiceCount": 15,
  "voices": [
    { "name": "Google US English", "lang": "en-US", "localService": false, "default": true },
    ...
  ]
}
```

**🚨 Red Flags:**
- `voiceCount: 0` em navegador real desktop
- Todas as vozes com `localService: false` (suspeito)
- Lista genérica/repetitiva

---

### 13. **Trusted Types** (`trustedTypes`)
```json
{
  "supported": true,
  "policyNames": ["default"]
}
```

---

### 14. **CSS Support** (`cssSupport`)
```json
{
  "grid": true,
  "flex": true,
  "backdropFilter": true,
  "colorMix": false,
  "containerQueries": true,
  "subgrid": false,
  "aspectRatio": true
}
```

**🚨 Red Flags:**
- Features modernas ausentes (`grid: false`, `flex: false`)
- Suporte inconsistente com versão declarada do navegador

---

### 15. **Autoplay Policy** (`autoplayPolicy`)
```json
{
  "mediaelement": "allowed",
  "audiocontext": "allowed"
}
```

---

## 🔴 INCONSISTÊNCIAS CRÍTICAS PARA DETECTAR

### Tier 1: Evidência Definitiva de Bot

1. **`navigator.webdriver === true`**
2. **Qualquer detecção em `botEnvironment` = `true`**
3. **Todas as barras UI invisíveis** (`windowUI` todas `false/null`)
4. **`window.chrome` ausente** quando User-Agent = Chrome
5. **`Error.stackTraceLimit`** inconsistente com engine declarada

---

### Tier 2: Evidência Forte

6. **`navigator.plugins.length === 0`** (sem Flash, mas era comum)
7. **WebGL vendor/renderer genéricos**:
   - "SwiftShader", "llvmpipe", "Mesa", "Google SwiftShader"
8. **`speechSynthesis.getVoices()` vazio** em desktop
9. **Performance timing** com valores impossíveis (todos iguais)
10. **`navigator.languages` ≠ `Accept-Language` header**

---

### Tier 3: Evidência Moderada

11. **Canvas/Audio fingerprint** idêntico entre sessões diferentes
12. **`navigator.hardwareConcurrency`** sempre fixo (ex: sempre 4)
13. **Screen dimensions** sempre as mesmas (1920x1080 sempre)
14. **Codec support vazio** (`canPlayType` sempre `""`)
15. **Intl formats** inconsistentes com locale

---

## 🧪 Como Testar

### 1. Navegador Real
```bash
cd browser-inspect
npm install
npm start
# Acesse http://localhost:3000/inspect
```

### 2. Puppeteer (Bot)
```javascript
const puppeteer = require('puppeteer');

const browser = await puppeteer.launch({ headless: true });
const page = await browser.newPage();
await page.goto('http://localhost:3000/inspect');

// Aguardar coleta e copiar JSON
const data = await page.evaluate(() => window.__CLIENT_INFO_JSON__);
console.log(data);
```

### 3. Playwright (Bot com stealth)
```javascript
const { chromium } = require('playwright');

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext();
const page = await context.newPage();
await page.goto('http://localhost:3000/inspect');
```

---

## 📋 Checklist de Análise

Ao receber dados de um usuário, verifique:

- [ ] `navigator.webdriver` está `undefined` ou `false`?
- [ ] `botEnvironment` está completamente limpo (tudo `false`)?
- [ ] `windowUI` tem pelo menos algumas barras visíveis?
- [ ] `browserObjects.chrome` existe quando UA diz Chrome?
- [ ] `speechSynthesis.voiceCount > 0` em desktop?
- [ ] `webgl.vendor/renderer` não são genéricos?
- [ ] `navigator.plugins.length > 0` (se navegador antigo)?
- [ ] `mediaCodecs` tem suporte básico (MP4, AAC)?
- [ ] `performanceExtended.timing` tem valores realistas?
- [ ] `navigator.languages` ≈ `Accept-Language` header?

**Score**: 10/10 = Humano provável | 7-9/10 = Suspeito | <7/10 = Bot provável

---

## 🛡️ Contornando Detecção (Para Teste)

Bots mais sofisticados podem tentar falsificar esses valores. Para testar sua detecção:

### Puppeteer Extra (com plugins stealth)
```bash
npm install puppeteer-extra puppeteer-extra-plugin-stealth
```

```javascript
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());
```

### Playwright com User Data Dir
```javascript
const context = await browser.newContext({
  userAgent: 'Mozilla/5.0 ...',  // UA real
  viewport: { width: 1920, height: 1080 },
  locale: 'pt-BR',
  timezoneId: 'America/Sao_Paulo',
  permissions: ['geolocation'],
});
```

**Mesmo com stealth plugins**, estas detecções ainda funcionam:
- `windowUI` (difícil falsificar)
- `speechSynthesis.voices` (requer API real do OS)
- WebGL unmasked vendor/renderer
- Performance timing patterns
- Audio fingerprint específico do hardware

---

## 💡 Próximos Passos

1. **Coletar dataset**: Rodar em navegadores reais e bots
2. **Machine Learning**: Treinar modelo com os 300+ features
3. **Score de confiança**: Ponderar features por importância
4. **API de detecção**: Criar endpoint `/detect-bot` no backend

---

## 📚 Referências

- [Fingerprint.js](https://github.com/fingerprintjs/fingerprintjs)
- [CreepJS](https://github.com/abrahamjuliot/creepjs)
- [Bot Detection Techniques](https://antoinevastel.com/bot%20detection/2021/03/15/detect-chrome-headless-v3.html)
- [Client Hints](https://wicg.github.io/client-hints-infrastructure/)
