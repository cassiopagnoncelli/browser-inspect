function matchMediaValue(query) { return window.matchMedia ? window.matchMedia(query).matches : null; }

function getWebGLInfo() {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (!gl) return { supported: false };
    const info = {
      supported: true,
      vendorMasked: gl.getParameter(gl.VENDOR),
      rendererMasked: gl.getParameter(gl.RENDERER),
      version: gl.getParameter(gl.VERSION),
      shadingLanguageVersion: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
      limits: {
        maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
        maxCubeMapSize: gl.getParameter(gl.MAX_CUBE_MAP_TEXTURE_SIZE),
        maxRenderbufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
        maxTextureImageUnits: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),
        maxVertexTextureImageUnits: gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS),
        maxCombinedTextureImageUnits: gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS),
        maxVaryingVectors: gl.getParameter(gl.MAX_VARYING_VECTORS || gl.MAX_VARYING_COMPONENTS),
        maxVertexAttribs: gl.getParameter(gl.MAX_VERTEX_ATTRIBS),
        maxViewportDims: gl.getParameter(gl.MAX_VIEWPORT_DIMS),
      },
      extensions: gl.getSupportedExtensions ? gl.getSupportedExtensions() : null,
    };
    const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
    if (debugInfo) {
      info.vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
      info.renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
    }
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic") || gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic") || gl.getExtension("MOZ_EXT_texture_filter_anisotropic");
    if (aniso) info.anisotropy = { maxAnisotropy: gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) };
    return info;
  } catch (error) { return { supported: false, error: error.message }; }
}

async function hashString(value) {
  try {
    const enc = new TextEncoder();
    const data = enc.encode(value);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch (error) {
    let hash = 0; for (let i = 0; i < value.length; i += 1) { hash = (hash << 5) - hash + value.charCodeAt(i); hash |= 0; } return "fallback-" + (hash >>> 0);
  }
}

async function getCanvasFingerprint() {
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    canvas.width = 240; canvas.height = 60;
    ctx.textBaseline = "top"; ctx.font = "14px 'Arial'"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#f60"; ctx.fillRect(125, 1, 62, 20);
    ctx.fillStyle = "#069"; ctx.font = "11pt no-real-font-123"; ctx.fillText("Cwm fjordbank glyphs vext quiz, 😃", 2, 15); ctx.fillStyle = "rgba(102, 204, 0, 0.7)"; ctx.font = "18pt Arial";
    ctx.fillText("Cwm fjordbank glyphs vext quiz, 😃", 4, 45);
    const dataURL = canvas.toDataURL();
    return { hash: await hashString(dataURL), width: canvas.width, height: canvas.height };
  } catch (error) { return { error: error.message }; }
}

async function getAudioFingerprint() {
  try {
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new OfflineCtx(1, 44100, 44100);
    const oscillator = ctx.createOscillator(); oscillator.type = "triangle"; oscillator.frequency.setValueAtTime(10000, ctx.currentTime);
    const compressor = ctx.createDynamicsCompressor(); compressor.threshold.setValueAtTime(-50, ctx.currentTime); compressor.knee.setValueAtTime(40, ctx.currentTime);
    compressor.ratio.setValueAtTime(12, ctx.currentTime); compressor.attack.setValueAtTime(0, ctx.currentTime); compressor.release.setValueAtTime(0.25, ctx.currentTime);
    const analyser = ctx.createAnalyser(); oscillator.connect(compressor); compressor.connect(analyser); analyser.connect(ctx.destination);
    oscillator.start(0);
    const audioBuffer = await ctx.startRendering(); oscillator.disconnect(); compressor.disconnect(); analyser.disconnect();
    const channelData = audioBuffer.getChannelData(0); const dataString = Array.from(channelData.slice(4500, 5000)).join(",");
    return { hash: await hashString(dataString), sampleRate: audioBuffer.sampleRate, length: audioBuffer.length, numberOfChannels: audioBuffer.numberOfChannels };
  } catch (error) { return { error: error.message }; }
}

async function getAudioFingerprintB() {
  try {
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new OfflineCtx(1, 44100, 44100);
    const osc1 = ctx.createOscillator(); osc1.type = "sine"; osc1.frequency.value = 3000;
    const osc2 = ctx.createOscillator(); osc2.type = "square"; osc2.frequency.value = 1000;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -40; comp.knee.value = 30; comp.ratio.value = 20; comp.attack.value = 0.01; comp.release.value = 0.1;
    osc1.connect(comp); osc2.connect(comp); comp.connect(ctx.destination); osc1.start(); osc2.start();
    const buf = await ctx.startRendering(); osc1.disconnect(); osc2.disconnect(); comp.disconnect();
    const dat = buf.getChannelData(0); return { hash: await hashString(Array.from(dat.slice(100, 200)).join(",")), sampleRate: buf.sampleRate };
  } catch (error) { return { error: error.message }; }
}

async function getAudioContextInfo() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const info = { sampleRate: ctx.sampleRate, state: ctx.state, baseLatency: ctx.baseLatency, outputLatency: ctx.outputLatency };
    if (ctx.destination) { info.destination = { maxChannelCount: ctx.destination.maxChannelCount, numberOfInputs: ctx.destination.numberOfInputs, numberOfOutputs: ctx.destination.numberOfOutputs }; }
    ctx.close(); return info;
  } catch (error) { return { error: error.message }; }
}

async function getWebGPUInfo() {
  try {
    if (!navigator.gpu) return { supported: false };
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter) return { supported: true, adapter: null };
    const info = { supported: true, limits: Object.fromEntries(Object.entries(adapter.limits)), features: Array.from(adapter.features) };
    if (adapter.info) { info.vendor = adapter.info.vendor; info.architecture = adapter.info.architecture; info.device = adapter.info.device; info.description = adapter.info.description; }
    return info;
  } catch (error) { return { supported: false, error: error.message }; }
}

async function getFontInfo() {
  try {
    const baseFonts = ["monospace", "sans-serif", "serif"]; const testString = "mmmmmmmmmmlli";
    const testSize = "72px"; const canvas = document.createElement("canvas"); const ctx = canvas.getContext("2d");
    if (!ctx) return null; const baselines = {}; for (const font of baseFonts) { ctx.font = testSize + " " + font; baselines[font] = { width: ctx.measureText(testString).width }; }
    const fontsToDetect = ["Arial", "Verdana", "Times New Roman", "Georgia", "Courier New", "Trebuchet MS", "Comic Sans MS", "Impact", "Tahoma", "Palatino", "Helvetica", "Garamond", "Bookman", "Avant Garde", "Consolas", "Segoe UI"];
    const detected = []; for (const font of fontsToDetect) { let isDifferent = false; for (const baseFont of baseFonts) { ctx.font = testSize + " '" + font + "', " + baseFont; const width = ctx.measureText(testString).width; if (width !== baselines[baseFont].width) { isDifferent = true; break; } } if (isDifferent) detected.push(font); }
    return { detected, count: detected.length };
  } catch (error) { return { error: error.message }; }
}

function getPlugins() {
  if (!navigator.plugins) return null;
  return Array.from(navigator.plugins).map((p) => ({ name: p.name, description: p.description, filename: p.filename, length: p.length }));
}

function getMimeTypes() {
  if (!navigator.mimeTypes) return null;
  return Array.from(navigator.mimeTypes).map((m) => ({ type: m.type, description: m.description, suffixes: m.suffixes }));
}

async function getUserAgentData() {
  try {
    if (!navigator.userAgentData) return null;
    const info = { brands: navigator.userAgentData.brands, mobile: navigator.userAgentData.mobile, platform: navigator.userAgentData.platform };
    if (typeof navigator.userAgentData.getHighEntropyValues === "function") { const highEntropy = await navigator.userAgentData.getHighEntropyValues(["architecture", "bitness", "fullVersionList", "model", "platformVersion", "uaFullVersion", "wow64", "formFactor"]); Object.assign(info, highEntropy); }
    return info;
  } catch (error) { return { error: error.message }; }
}

async function getStorageInfo() {
  const info = {}; try { if (navigator.storage && navigator.storage.estimate) { const estimate = await navigator.storage.estimate(); info.quota = estimate.quota; info.usage = estimate.usage; info.usageDetails = estimate.usageDetails; } } catch (e) { info.error = e.message; } return info;
}

async function getIndexedDBInfo() {
  try { const dbName = "test_" + Math.random(); const request = indexedDB.open(dbName, 1); const db = await new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); }); const info = { supported: true, name: db.name, version: db.version, objectStoreNames: Array.from(db.objectStoreNames) }; db.close(); indexedDB.deleteDatabase(dbName); return info; } catch (error) { return { supported: false, error: error.message }; }
}

function getCookieLimitEstimate() {
  try {
    const testPrefix = "ck_"; let count = 0; while (count < 200) { const name = testPrefix + count; document.cookie = name + "=1; path=/"; if (!document.cookie.includes(name + "=")) break; count++; }
    for (let i = 0; i < count; i++) document.cookie = testPrefix + i + "=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    return count;
  } catch (error) { return { error: error.message }; }
}

async function getBatteryInfo() {
  try { if (!navigator.getBattery) return null; const battery = await navigator.getBattery(); return { charging: battery.charging, chargingTime: battery.chargingTime, dischargingTime: battery.dischargingTime, level: battery.level }; } catch (error) { return { error: error.message }; }
}

async function getPermissions() {
  const toQuery = ["geolocation", "notifications", "camera", "microphone", "clipboard-read", "clipboard-write"]; const results = {};
  for (const perm of toQuery) { try { const result = await navigator.permissions.query({ name: perm }); results[perm] = result.state; } catch { results[perm] = "unavailable"; } } return results;
}

async function getMediaDevicesInfo() {
  try { if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return null; const devices = await navigator.mediaDevices.enumerateDevices(); const summary = { total: devices.length, audioinput: 0, audiooutput: 0, videoinput: 0 }; for (const d of devices) { if (summary[d.kind] !== undefined) summary[d.kind]++; } return summary; } catch (error) { return { error: error.message }; }
}

async function getMediaCapabilitiesInfo() {
  try {
    if (!navigator.mediaCapabilities || !navigator.mediaCapabilities.decodingInfo) return null;
    const videoConfig = { type: "file", video: { contentType: "video/mp4; codecs=\"avc1.42E01E\"", width: 1920, height: 1080, bitrate: 2000000, framerate: 30 } };
    const audioConfig = { type: "file", audio: { contentType: "audio/mp4; codecs=\"mp4a.40.2\"", channels: 2, bitrate: 132700, samplerate: 48000 } };
    const video = await navigator.mediaCapabilities.decodingInfo(videoConfig);
    const audio = await navigator.mediaCapabilities.decodingInfo(audioConfig);
    return { video, audio };
  } catch (error) { return { error: error.message }; }
}

function getBotSignals(nav) {
  return {
    webdriver: nav.webdriver,
    headlessUA: /HeadlessChrome|PhantomJS|Electron|Nightmare/i.test(nav.userAgent),
    pluginsZero: nav.plugins?.length === 0,
    languagesEmpty: nav.languages?.length === 0,
    platformInconsistent: nav.platform && nav.userAgent && !nav.userAgent.toLowerCase().includes(nav.platform.toLowerCase().split(" ")[0]),
  };
}

function getPointerSupport(nav) { return { maxTouchPoints: nav.maxTouchPoints, pointerEnabled: !!nav.pointerEnabled, msPointerEnabled: !!nav.msPointerEnabled }; }
function getSensorSupport() { return { gyroscope: typeof Gyroscope !== "undefined", accelerometer: typeof Accelerometer !== "undefined", magnetometer: typeof Magnetometer !== "undefined", linearAccelerationSensor: typeof LinearAccelerationSensor !== "undefined", gravitySensor: typeof GravitySensor !== "undefined" }; }
function getGamepadSummary() { try { const gp = navigator.getGamepads ? navigator.getGamepads() : []; return { count: Array.from(gp).filter(Boolean).length }; } catch { return null; } }
function getClipboardSupport() { return { readText: !!navigator.clipboard?.readText, writeText: !!navigator.clipboard?.writeText, read: !!navigator.clipboard?.read, write: !!navigator.clipboard?.write }; }
function getSharedArrayBufferInfo() { return { supported: typeof SharedArrayBuffer !== "undefined", crossOriginIsolated: window.crossOriginIsolated }; }

function getActivationInfo() { if (!navigator.userActivation) return null; return { hasBeenActive: navigator.userActivation.hasBeenActive, isActive: navigator.userActivation.isActive }; }
function getNavigationTiming() { if (!performance.timing) return null; const t = performance.timing; return { navigationStart: t.navigationStart, fetchStart: t.fetchStart, domainLookupStart: t.domainLookupStart, connectStart: t.connectStart, requestStart: t.requestStart, responseStart: t.responseStart, domLoading: t.domLoading, domInteractive: t.domInteractive, domContentLoadedEventStart: t.domContentLoadedEventStart, loadEventStart: t.loadEventStart }; }
function getPerformanceMemory() { return performance.memory ? { jsHeapSizeLimit: performance.memory.jsHeapSizeLimit, totalJSHeapSize: performance.memory.totalJSHeapSize, usedJSHeapSize: performance.memory.usedJSHeapSize } : null; }
function getPerformanceNowResolution() { const start = performance.now(); let count = 0; while (performance.now() === start && count < 1000) count++; return { probablyLowResolution: count === 1000 }; }
function getResourceTimingSummary() { const entries = performance.getEntriesByType("resource"); return { count: entries.length, totalDuration: entries.reduce((sum, e) => sum + e.duration, 0), averageDuration: entries.length > 0 ? entries.reduce((sum, e) => sum + e.duration, 0) / entries.length : 0 }; }
function getPaintTimings() { const paints = performance.getEntriesByType("paint"); return paints.map((p) => ({ name: p.name, startTime: p.startTime })); }

async function getStorageCounts() { const counts = {}; try { counts.localStorage = window.localStorage ? window.localStorage.length : null; } catch (e) { counts.localStorage = { error: e.message }; } try { counts.sessionStorage = window.sessionStorage ? window.sessionStorage.length : null; } catch (e) { counts.sessionStorage = { error: e.message }; } return counts; }

function getFeatureSupport() {
  return { deviceOrientationEvent: typeof window.DeviceOrientationEvent !== "undefined", deviceMotionEvent: typeof window.DeviceMotionEvent !== "undefined", geolocation: "geolocation" in navigator, bluetooth: !!navigator.bluetooth, usb: !!navigator.usb, serial: !!navigator.serial, hid: !!navigator.hid, mediaCapabilities: !!navigator.mediaCapabilities, gpu: !!navigator.gpu, vibrate: typeof navigator.vibrate === "function", gamepad: typeof navigator.getGamepads === "function", webShare: !!navigator.share, wakeLock: !!navigator.wakeLock, speechSynthesis: !!window.speechSynthesis, screenOrientation: !!screen.orientation, webgpu: !!navigator.gpu, serviceWorker: !!navigator.serviceWorker, notification: !!window.Notification };
}

function getNavigatorExtended() {
  try {
    return {
      oscpu: navigator.oscpu || null,
      buildID: navigator.buildID || null,
      productSub: navigator.productSub || null,
      appCodeName: navigator.appCodeName || null,
      appName: navigator.appName || null,
      appVersion: navigator.appVersion || null,
      product: navigator.product || null,
      onLine: navigator.onLine,
      credentials: !!navigator.credentials,
      keyboard: !!navigator.keyboard,
      locks: !!navigator.locks,
      managed: !!navigator.managed,
      scheduling: !!navigator.scheduling,
      mediaSession: !!navigator.mediaSession,
      presentation: !!navigator.presentation,
      xr: !!navigator.xr,
      virtualKeyboard: !!navigator.virtualKeyboard,
      windowControlsOverlay: !!navigator.windowControlsOverlay,
    };
  } catch (e) { return { error: e.message }; }
}

function getBrowserObjects() {
  try {
    const chromeObj = typeof chrome !== "undefined" ? {
      exists: true,
      runtime: !!chrome.runtime,
      loadTimes: typeof chrome.loadTimes === "function",
      csi: typeof chrome.csi === "function",
      app: !!chrome.app,
      keys: Object.keys(chrome),
    } : { exists: false };

    return {
      chrome: chromeObj,
      windowChrome: typeof window.chrome !== "undefined" ? Object.keys(window.chrome) : null,
      opr: typeof window.opr !== "undefined",
      opera: typeof window.opera !== "undefined",
      safari: typeof window.safari !== "undefined",
    };
  } catch (e) { return { error: e.message }; }
}

function getWindowUI() {
  try {
    return {
      locationbar: window.locationbar?.visible ?? null,
      menubar: window.menubar?.visible ?? null,
      personalbar: window.personalbar?.visible ?? null,
      scrollbars: window.scrollbars?.visible ?? null,
      statusbar: window.statusbar?.visible ?? null,
      toolbar: window.toolbar?.visible ?? null,
    };
  } catch (e) { return { error: e.message }; }
}

function getScreenExtended() {
  try {
    return {
      availLeft: screen.availLeft ?? null,
      availTop: screen.availTop ?? null,
      left: screen.left ?? null,
      top: screen.top ?? null,
      isExtended: screen.isExtended ?? null,
    };
  } catch (e) { return { error: e.message }; }
}

function getBotEnvironmentDetection() {
  try {
    return {
      phantom: {
        _phantom: typeof window._phantom !== "undefined",
        callPhantom: typeof window.callPhantom !== "undefined",
      },
      electron: {
        process: typeof window.process !== "undefined",
        require: typeof window.require !== "undefined",
        Buffer: typeof window.Buffer !== "undefined",
      },
      nodejs: typeof process !== "undefined" && process.versions ? !!process.versions.node : false,
      nightmare: typeof window.__nightmare !== "undefined",
      selenium: typeof window._Selenium_IDE_Recorder !== "undefined" || typeof window._selenium !== "undefined" || typeof window.__selenium_unwrapped !== "undefined" || typeof window.__selenium_evaluate !== "undefined" || typeof window.__driver_evaluate !== "undefined" || typeof window.__webdriver_evaluate !== "undefined" || typeof window.__driver_unwrapped !== "undefined" || typeof window.__webdriver_unwrapped !== "undefined",
      domAutomation: typeof window.domAutomation !== "undefined" || typeof window.domAutomationController !== "undefined",
    };
  } catch (e) { return { error: e.message }; }
}

function getErrorStackInfo() {
  try {
    const err = new Error();
    return {
      stackTraceLimit: Error.stackTraceLimit ?? null,
      hasStack: err.stack !== undefined,
      stackPreview: err.stack ? err.stack.split("\n").slice(0, 3).join("\n") : null,
    };
  } catch (e) { return { error: e.message }; }
}

function getNotificationInfo() {
  try {
    if (typeof Notification === "undefined") return null;
    return {
      permission: Notification.permission,
      maxActions: Notification.maxActions ?? null,
    };
  } catch (e) { return { error: e.message }; }
}

function getIntlExtended() {
  try {
    const apis = {
      Collator: typeof Intl.Collator !== "undefined",
      DateTimeFormat: typeof Intl.DateTimeFormat !== "undefined",
      DisplayNames: typeof Intl.DisplayNames !== "undefined",
      ListFormat: typeof Intl.ListFormat !== "undefined",
      NumberFormat: typeof Intl.NumberFormat !== "undefined",
      PluralRules: typeof Intl.PluralRules !== "undefined",
      RelativeTimeFormat: typeof Intl.RelativeTimeFormat !== "undefined",
      Segmenter: typeof Intl.Segmenter !== "undefined",
    };

    const formats = {
      number: new Intl.NumberFormat().format(1234567.89),
      date: new Intl.DateTimeFormat().format(new Date("2024-01-15T12:00:00Z")),
    };

    return { supportedAPIs: apis, formats };
  } catch (e) { return { error: e.message }; }
}

function getPerformanceExtended() {
  try {
    const timing = performance.timing ? {
      navigationStart: performance.timing.navigationStart,
      loadEventEnd: performance.timing.loadEventEnd,
      domContentLoadedEventEnd: performance.timing.domContentLoadedEventEnd,
      responseEnd: performance.timing.responseEnd,
      domComplete: performance.timing.domComplete,
    } : null;

    return {
      timeOrigin: performance.timeOrigin ?? null,
      timing,
    };
  } catch (e) { return { error: e.message }; }
}

function getMediaCodecSupport() {
  try {
    const video = document.createElement("video");
    const audio = document.createElement("audio");

    return {
      video: {
        mp4: video.canPlayType('video/mp4'),
        webm: video.canPlayType('video/webm'),
        ogg: video.canPlayType('video/ogg'),
        hevc: video.canPlayType('video/mp4; codecs="hvc1"'),
        vp8: video.canPlayType('video/webm; codecs="vp8"'),
        vp9: video.canPlayType('video/webm; codecs="vp9"'),
        av1: video.canPlayType('video/mp4; codecs="av01.0.08M.08"'),
        h264: video.canPlayType('video/mp4; codecs="avc1.42E01E"'),
      },
      audio: {
        mp3: audio.canPlayType('audio/mpeg'),
        aac: audio.canPlayType('audio/mp4; codecs="mp4a.40.2"'),
        opus: audio.canPlayType('audio/ogg; codecs="opus"'),
        vorbis: audio.canPlayType('audio/ogg; codecs="vorbis"'),
        flac: audio.canPlayType('audio/flac'),
        wav: audio.canPlayType('audio/wav'),
      },
    };
  } catch (e) { return { error: e.message }; }
}

function getWebRTCInfo() {
  try {
    if (typeof RTCPeerConnection === "undefined") return { supported: false };

    let capabilities = null;
    if (typeof RTCRtpSender !== "undefined" && RTCRtpSender.getCapabilities) {
      try {
        capabilities = {
          video: RTCRtpSender.getCapabilities("video"),
          audio: RTCRtpSender.getCapabilities("audio"),
        };
      } catch (e) { capabilities = { error: e.message }; }
    }

    return {
      supported: true,
      rtpCapabilities: capabilities,
    };
  } catch (e) { return { error: e.message }; }
}

async function getSpeechSynthesisInfo() {
  try {
    if (!window.speechSynthesis) return null;

    return new Promise((resolve) => {
      let voices = speechSynthesis.getVoices();
      if (voices.length > 0) {
        resolve({
          voiceCount: voices.length,
          voices: voices.map(v => ({
            name: v.name,
            lang: v.lang,
            localService: v.localService,
            default: v.default,
          })),
        });
      } else {
        speechSynthesis.onvoiceschanged = () => {
          voices = speechSynthesis.getVoices();
          resolve({
            voiceCount: voices.length,
            voices: voices.map(v => ({
              name: v.name,
              lang: v.lang,
              localService: v.localService,
              default: v.default,
            })),
          });
        };
        setTimeout(() => resolve({ voiceCount: 0, voices: [], timeout: true }), 500);
      }
    });
  } catch (e) { return { error: e.message }; }
}

function getTrustedTypesInfo() {
  try {
    if (typeof trustedTypes === "undefined") return null;
    return {
      supported: true,
      policyNames: trustedTypes.getPolicyNames ? trustedTypes.getPolicyNames() : null,
    };
  } catch (e) { return { error: e.message }; }
}

function getCSSSupport() {
  try {
    if (typeof CSS === "undefined" || !CSS.supports) return null;
    return {
      grid: CSS.supports("display", "grid"),
      flex: CSS.supports("display", "flex"),
      backdropFilter: CSS.supports("backdrop-filter", "blur(10px)"),
      colorMix: CSS.supports("color", "color-mix(in srgb, red, blue)"),
      containerQueries: CSS.supports("container-type", "inline-size"),
      subgrid: CSS.supports("grid-template-columns", "subgrid"),
      aspectRatio: CSS.supports("aspect-ratio", "16/9"),
      gap: CSS.supports("gap", "1rem"),
    };
  } catch (e) { return { error: e.message }; }
}

function getAutoplayPolicy() {
  try {
    if (typeof navigator.getAutoplayPolicy !== "function") return null;
    return {
      mediaelement: navigator.getAutoplayPolicy("mediaelement"),
      audiocontext: navigator.getAutoplayPolicy("audiocontext"),
    };
  } catch (e) { return { error: e.message }; }
}

function getMediaConstraints() {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getSupportedConstraints) return null;
    return navigator.mediaDevices.getSupportedConstraints();
  } catch (e) { return { error: e.message }; }
}

function getTimezoneDST() {
  try {
    const now = new Date();
    const year = now.getFullYear();
    const jan = new Date(year, 0, 1);
    const jul = new Date(year, 6, 1);

    return {
      offset: now.getTimezoneOffset(),
      offsetJan: jan.getTimezoneOffset(),
      offsetJul: jul.getTimezoneOffset(),
      hasDST: jan.getTimezoneOffset() !== jul.getTimezoneOffset(),
      isDST: now.getTimezoneOffset() < Math.max(jan.getTimezoneOffset(), jul.getTimezoneOffset()),
    };
  } catch (e) { return { error: e.message }; }
}

function getDocumentProperties() {
  try {
    return {
      characterSet: document.characterSet,
      compatMode: document.compatMode,
      contentType: document.contentType,
      documentURI: document.documentURI,
      domain: document.domain,
      lastModified: document.lastModified,
      readyState: document.readyState,
      hidden: document.hidden,
      hasFocus: document.hasFocus(),
      pictureInPictureEnabled: document.pictureInPictureEnabled,
    };
  } catch (e) { return { error: e.message }; }
}

function getNavigatorMisc() {
  try {
    return {
      javaEnabled: typeof navigator.javaEnabled === "function" ? navigator.javaEnabled() : null,
      taintEnabled: typeof navigator.taintEnabled === "function" ? navigator.taintEnabled() : null,
      cpuClass: navigator.cpuClass || null,
    };
  } catch (e) { return { error: e.message }; }
}

function getMathConstants() {
  try {
    return {
      E: Math.E,
      LN10: Math.LN10,
      LN2: Math.LN2,
      LOG10E: Math.LOG10E,
      LOG2E: Math.LOG2E,
      PI: Math.PI,
      SQRT1_2: Math.SQRT1_2,
      SQRT2: Math.SQRT2,
    };
  } catch (e) { return { error: e.message }; }
}

function getPermissionsPolicy() {
  try {
    const policy = document.permissionsPolicy || document.featurePolicy;
    if (!policy) return null;

    const features = [
      'camera', 'microphone', 'geolocation', 'payment', 'usb',
      'autoplay', 'fullscreen', 'picture-in-picture', 'accelerometer',
      'gyroscope', 'magnetometer', 'midi', 'clipboard-read', 'clipboard-write'
    ];

    const allowed = {};
    features.forEach(feature => {
      try {
        if (policy.allowsFeature) {
          allowed[feature] = policy.allowsFeature(feature);
        }
      } catch (e) {
        allowed[feature] = null;
      }
    });

    return { allowed };
  } catch (e) { return { error: e.message }; }
}

function getServiceWorkerInfo() {
  try {
    if (!navigator.serviceWorker) return null;
    return {
      controller: !!navigator.serviceWorker.controller,
      controllerURL: navigator.serviceWorker.controller ? navigator.serviceWorker.controller.scriptURL : null,
    };
  } catch (e) { return { error: e.message }; }
}

function getPerformanceObserverTypes() {
  try {
    if (typeof PerformanceObserver === "undefined" || !PerformanceObserver.supportedEntryTypes) return null;
    return PerformanceObserver.supportedEntryTypes;
  } catch (e) { return { error: e.message }; }
}

async function detectPasskeySupport() {
  const webauthn = !!(window.PublicKeyCredential && navigator.credentials);
  const result = { webauthn, platformAuthenticator: false, conditionalUI: false, secureContext: window.isSecureContext };
  if (!webauthn) return result;

  if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === "function") {
    try { result.platformAuthenticator = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); }
    catch (error) { result.platformError = error.message; }
  }
  if (typeof PublicKeyCredential.isConditionalMediationAvailable === "function") {
    try { result.conditionalUI = await PublicKeyCredential.isConditionalMediationAvailable(); }
    catch (error) { result.conditionalUIError = error.message; }
  }
  return result;
}

async function getMediaCapabilitiesInfoSafe() { try { return await getMediaCapabilitiesInfo(); } catch (e) { return { error: e.message }; } }

async function collectClientInfo() {
  const nav = navigator; const perfNav = performance.getEntriesByType("navigation"); const intl = Intl.DateTimeFormat().resolvedOptions();
  return {
    navigator: { userAgent: nav.userAgent, language: nav.language, languages: nav.languages, platform: nav.platform, vendor: nav.vendor, deviceMemory: nav.deviceMemory, hardwareConcurrency: nav.hardwareConcurrency, maxTouchPoints: nav.maxTouchPoints, doNotTrack: nav.doNotTrack, globalPrivacyControl: nav.globalPrivacyControl, cookieEnabled: nav.cookieEnabled, webdriver: nav.webdriver, pdfViewerEnabled: nav.pdfViewerEnabled, standalone: nav.standalone, userAgentData: await getUserAgentData() },
    navigatorExtended: getNavigatorExtended(),
    navigatorMisc: getNavigatorMisc(),
    timezone: { timeZone: intl.timeZone, locale: intl.locale, calendar: intl.calendar, numberingSystem: intl.numberingSystem, timeZoneOffsetMinutes: new Date().getTimezoneOffset() },
    timezoneDST: getTimezoneDST(),
    screen: { width: screen.width, height: screen.height, availWidth: screen.availWidth, availHeight: screen.availHeight, colorDepth: screen.colorDepth, pixelDepth: screen.pixelDepth, orientation: screen.orientation ? { type: screen.orientation.type, angle: screen.orientation.angle } : null },
    screenExtended: getScreenExtended(),
    viewport: { innerWidth: window.innerWidth, innerHeight: window.innerHeight, outerWidth: window.outerWidth, outerHeight: window.outerHeight, devicePixelRatio: window.devicePixelRatio, visualViewport: window.visualViewport ? { width: window.visualViewport.width, height: window.visualViewport.height, scale: window.visualViewport.scale, offsetLeft: window.visualViewport.offsetLeft, offsetTop: window.visualViewport.offsetTop } : null },
    preferences: { colorSchemeDark: matchMediaValue("(prefers-color-scheme: dark)"), colorSchemeLight: matchMediaValue("(prefers-color-scheme: light)"), reducedMotion: matchMediaValue("(prefers-reduced-motion: reduce)"), reducedTransparency: matchMediaValue("(prefers-reduced-transparency: reduce)"), prefersContrastMore: matchMediaValue("(prefers-contrast: more)"), prefersContrastLess: matchMediaValue("(prefers-contrast: less)"), forcedColors: matchMediaValue("(forced-colors: active)"), invertedColors: matchMediaValue("(inverted-colors: inverted)"), reducedData: matchMediaValue("(prefers-reduced-data: reduce)"), pointerFine: matchMediaValue("(pointer: fine)"), pointerCoarse: matchMediaValue("(pointer: coarse)"), anyPointerFine: matchMediaValue("(any-pointer: fine)"), hover: matchMediaValue("(hover: hover)"), anyHover: matchMediaValue("(any-hover: hover)"), displayModeStandalone: matchMediaValue("(display-mode: standalone)"), colorGamutP3: matchMediaValue("(color-gamut: p3)"), colorGamutRec2020: matchMediaValue("(color-gamut: rec2020)") },
    connection: nav.connection ? { downlink: nav.connection.downlink, effectiveType: nav.connection.effectiveType, rtt: nav.connection.rtt, saveData: nav.connection.saveData, type: nav.connection.type } : null,
    storage: await getStorageInfo(), storageCounts: await getStorageCounts(), indexedDB: await getIndexedDBInfo(), cookieLimit: getCookieLimitEstimate(),
    battery: await getBatteryInfo(), permissions: await getPermissions(), mediaDevices: await getMediaDevicesInfo(), mediaConstraints: getMediaConstraints(), mediaCapabilities: await getMediaCapabilitiesInfoSafe(),
    webgl: getWebGLInfo(), webgpu: await getWebGPUInfo(), fonts: await getFontInfo(), pointerSupport: getPointerSupport(nav), sensors: getSensorSupport(),
    canvasFingerprint: await getCanvasFingerprint(), audioFingerprint: await getAudioFingerprint(), audioFingerprintB: await getAudioFingerprintB(), audioContext: await getAudioContextInfo(),
    features: getFeatureSupport(), plugins: getPlugins(), mimeTypes: getMimeTypes(), botSignals: getBotSignals(nav), gamepads: getGamepadSummary(), clipboard: getClipboardSupport(), sharedArrayBuffer: getSharedArrayBufferInfo(),
    webauthn: await detectPasskeySupport(),
    document: { referrer: document.referrer, visibilityState: document.visibilityState, fullscreenEnabled: document.fullscreenEnabled }, documentProperties: getDocumentProperties(), activation: getActivationInfo(), navigationTiming: getNavigationTiming(), performanceEntry: perfNav && perfNav.length > 0 ? perfNav[0].toJSON() : null, performanceMemory: getPerformanceMemory(), performanceNowResolution: getPerformanceNowResolution(), performanceObserverTypes: getPerformanceObserverTypes(), resourceTiming: getResourceTimingSummary(), paintTimings: getPaintTimings(),
    browserObjects: getBrowserObjects(),
    windowUI: getWindowUI(),
    botEnvironment: getBotEnvironmentDetection(),
    errorStack: getErrorStackInfo(),
    mathConstants: getMathConstants(),
    notification: getNotificationInfo(),
    intlExtended: getIntlExtended(),
    performanceExtended: getPerformanceExtended(),
    mediaCodecs: getMediaCodecSupport(),
    webrtc: getWebRTCInfo(),
    speechSynthesis: await getSpeechSynthesisInfo(),
    trustedTypes: getTrustedTypesInfo(),
    cssSupport: getCSSSupport(),
    autoplayPolicy: getAutoplayPolicy(),
    permissionsPolicy: getPermissionsPolicy(),
    serviceWorker: getServiceWorkerInfo(),
  };
}

function withTimeout(promise, ms, label) { let timer; const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(label + " timed out after " + ms + "ms")), ms); }); return Promise.race([promise.finally(() => clearTimeout(timer)), timeout]); }

async function main() {
  try {
    const clientInfo = await withTimeout(collectClientInfo(), 5000, "Client collection");
    try {
      await fetch("/api/client-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(clientInfo),
      });
    } catch (sendError) {
      console.warn("Failed to send client data:", sendError);
    }
  } catch (error) {
    console.warn("Data collection error:", error);
  }
}

main();
