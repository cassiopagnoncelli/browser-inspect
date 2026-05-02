const http = require("http");
const { URL } = require("url");
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { DatabaseSync } = require("node:sqlite");

const PORT = Number.parseInt(process.env.PORT, 10) || 3000;
const NODE_ENV = process.env.NODE_ENV || "development";
const VALID_ENVS = new Set(["development", "test", "production"]);
assert(
  VALID_ENVS.has(NODE_ENV),
  `Invalid NODE_ENV "${NODE_ENV}". Expected one of: development, test, production.`,
);
const SQLITE_DB_PATH =
  process.env.SQLITE_DB_PATH || path.join(__dirname, `sqlite-${NODE_ENV}.sqlite3`);

const ACCEPT_CH = [
  "Sec-CH-UA",
  "Sec-CH-UA-Arch",
  "Sec-CH-UA-Bitness",
  "Sec-CH-UA-Full-Version",
  "Sec-CH-UA-Full-Version-List",
  "Sec-CH-UA-Mobile",
  "Sec-CH-UA-Model",
  "Sec-CH-UA-Platform",
  "Sec-CH-UA-Platform-Version",
  "Sec-CH-UA-WoW64",
  "Sec-CH-UA-Form-Factors",
  "Sec-CH-Viewport-Width",
  "Sec-CH-Viewport-Height",
  "Sec-CH-DPR",
  "Sec-CH-Device-Memory",
  "Sec-CH-RTT",
  "Sec-CH-Downlink",
  "Sec-CH-ECT",
  "Sec-CH-Save-Data",
  "Sec-CH-Prefers-Color-Scheme",
  "Sec-CH-Prefers-Reduced-Motion",
  "Sec-CH-Prefers-Reduced-Transparency",
  "Sec-CH-Prefers-Contrast",
  "Sec-CH-Forced-Colors",
].join(", ");

const PUBLIC_DIR = path.join(__dirname, "..", "public");
const INDEX_TEMPLATE_FILE = path.join(__dirname, "templates", "index.html");
const INSPECT_JS_FILE = path.join(PUBLIC_DIR, "inspect.js");
const LOGS_TEMPLATE_FILE = path.join(__dirname, "templates", "logs.html");
const LOGS_CSS_FILE = path.join(PUBLIC_DIR, "logs.css");
const LOGS_JS_FILE = path.join(PUBLIC_DIR, "logs.js");

const CAPTURE_SCRIPT_TAG = '<script src="/inspect.js"></script>';
const sqliteState = {
  enabled: true,
  connected: false,
  environment: NODE_ENV,
  path: SQLITE_DB_PATH,
  lastError: null,
};
let sqliteDb = null;

const CRITICAL_CH = [
  "Sec-CH-UA",
  "Sec-CH-UA-Platform",
  "Sec-CH-UA-Platform-Version",
  "Sec-CH-UA-Arch",
  "Sec-CH-UA-Bitness",
  "Sec-CH-UA-Model",
  "Sec-CH-UA-Full-Version-List",
  "Sec-CH-Viewport-Width",
  "Sec-CH-Viewport-Height",
  "Sec-CH-DPR",
  "Sec-CH-Device-Memory",
].join(", ");

const VARY_CH = [
  "Sec-CH-UA",
  "Sec-CH-UA-Arch",
  "Sec-CH-UA-Bitness",
  "Sec-CH-UA-Full-Version-List",
  "Sec-CH-UA-Mobile",
  "Sec-CH-UA-Model",
  "Sec-CH-UA-Platform",
  "Sec-CH-UA-Platform-Version",
  "Sec-CH-UA-WoW64",
  "Sec-CH-UA-Form-Factors",
  "Sec-CH-Viewport-Width",
  "Sec-CH-Viewport-Height",
  "Sec-CH-DPR",
  "Sec-CH-Device-Memory",
  "Sec-CH-RTT",
  "Sec-CH-Downlink",
  "Sec-CH-ECT",
  "Sec-CH-Save-Data",
  "Sec-CH-Prefers-Color-Scheme",
  "Sec-CH-Prefers-Reduced-Motion",
  "Sec-CH-Prefers-Reduced-Transparency",
  "Sec-CH-Prefers-Contrast",
  "Sec-CH-Forced-Colors",
].join(", ");

function parseCookies(cookieHeader) {
  if (!cookieHeader) return {};
  return cookieHeader
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((acc, part) => {
      const eqIndex = part.indexOf("=");
      if (eqIndex === -1) {
        acc[part] = true;
        return acc;
      }
      const key = part.slice(0, eqIndex).trim();
      const value = part.slice(eqIndex + 1).trim();
      acc[key] = value;
      return acc;
    }, {});
}

function parseAcceptLanguage(headerValue) {
  if (!headerValue) return [];
  return headerValue
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [lang, ...params] = part.split(";").map((s) => s.trim());
      const qParam = params.find((p) => p.startsWith("q="));
      const q = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
      return {
        tag: lang,
        quality: Number.isFinite(q) ? q : 1,
      };
    })
    .sort((a, b) => b.quality - a.quality);
}

function collectQuery(searchParams) {
  const query = {};
  for (const [key, value] of searchParams) {
    if (Object.prototype.hasOwnProperty.call(query, key)) {
      const current = query[key];
      query[key] = Array.isArray(current) ? [...current, value] : [current, value];
    } else {
      query[key] = value;
    }
  }
  return query;
}

function parseForwardedFor(headerValue) {
  if (!headerValue) return [];
  return headerValue
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function parseForwardedHeader(headerValue) {
  if (!headerValue) return [];
  return headerValue
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const params = entry.split(";").map((part) => part.trim());
      const parsed = {};
      for (const part of params) {
        if (!part) continue;
        const eqIndex = part.indexOf("=");
        if (eqIndex === -1) continue;
        const key = part.slice(0, eqIndex).trim();
        let value = part.slice(eqIndex + 1).trim();
        if (value.startsWith('"') && value.endsWith('"')) {
          value = value.slice(1, -1);
        }
        parsed[key] = value;
      }
      return parsed;
    })
    .filter((entry) => Object.keys(entry).length > 0);
}

function wantsHtml(req, url) {
  const format = url.searchParams.get("format");
  if (format === "json") return false;
  if (format === "html") return true;
  const accept = req.headers.accept || "";
  return accept.includes("text/html");
}

function serveIndex(res) {
  fs.readFile(INDEX_TEMPLATE_FILE, "utf8", (err, template) => {
    if (err) {
      res.statusCode = 500;
      res.setHeader("content-type", "text/plain; charset=utf-8");
      res.end("Failed to load index template");
      return;
    }
    const html = template.replace("{{captureScript}}", CAPTURE_SCRIPT_TAG);
    res.statusCode = 200;
    res.setHeader("content-type", "text/html; charset=utf-8");
    res.end(html);
  });
}

function servePublicFile(res, filePath, contentType) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.statusCode = 500;
      res.setHeader("content-type", "text/plain; charset=utf-8");
      res.end(`Failed to load ${path.basename(filePath)}`);
      return;
    }
    res.statusCode = 200;
    res.setHeader("content-type", contentType);
    res.end(data);
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatDateTime(value) {
  if (!value) return "Unknown date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = (num) => String(num).padStart(2, "0");
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

function ensureSqliteSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date_time TEXT NOT NULL,
      user_agent TEXT,
      data_json TEXT NOT NULL,
      client_data_json TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_logs_date_time ON logs (date_time DESC);
  `);
}

function parseStoredJson(value) {
  if (typeof value !== "string") return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function renderLogsPage(logs, { clearError = null } = {}) {
  const rows = logs
    .map((log) => {
      const dateTime = escapeHtml(formatDateTime(log.date_time));
      const userAgent = escapeHtml(log.user_agent || "");
      const serverData = escapeHtml(JSON.stringify(log.data ?? null, null, 2));
      const clientData = escapeHtml(JSON.stringify(log.client_data ?? null, null, 2));
      const hasClientData = log.client_data !== null;

      return `<tr>
  <td>${dateTime}</td>
  <td class="ua-cell">${userAgent}</td>
  <td>
    <details>
      <summary>View Server JSON</summary>
      <pre>${serverData}</pre>
    </details>
  </td>
  <td>
    <details${hasClientData ? "" : " open"}>
      <summary>View Client JSON (300+ pontos)</summary>
      ${hasClientData ? `<pre>${clientData}</pre>` : '<p style="color: #999; padding: 10px;">Dados do cliente não disponíveis</p>'}
    </details>
  </td>
</tr>`;
    })
    .join("\n");

  const hasLogs = logs.length > 0;
  const feedback = clearError && hasLogs
    ? `<p class="flash error" role="alert">Failed to clear logs: ${escapeHtml(clearError)}</p>`
    : "";
  const logsSection = hasLogs
    ? `<div class="table-wrap">
      <table aria-label="Stored request logs">
        <thead>
          <tr>
            <th scope="col">Date and Time</th>
            <th scope="col">User Agent</th>
            <th scope="col">Server Data</th>
            <th scope="col">Client Data (Browser Fingerprint)</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>`
    : '<p class="empty-message">No logs available.</p>';

  const template = fs.readFileSync(LOGS_TEMPLATE_FILE, "utf8");
  return template
    .replace("{{feedback}}", feedback)
    .replace("{{logsSection}}", logsSection);
}

function buildClientInfo(req, url) {
  const socket = req.socket;
  const forwardedHeader = req.headers.forwarded;
  const parsedForwarded = parseForwardedHeader(forwardedHeader);
  const xForwardedFor = req.headers["x-forwarded-for"];
  const parsedXForwardedFor = parseForwardedFor(xForwardedFor);

  return {
    timestamp: new Date().toISOString(),
    request: {
      method: req.method,
      url: req.url,
      path: url.pathname,
      query: collectQuery(url.searchParams),
      httpVersion: req.httpVersion,
      httpVersionMajor: req.httpVersionMajor,
      httpVersionMinor: req.httpVersionMinor,
      complete: req.complete,
      aborted: req.aborted,
      upgrade: req.upgrade,
    },
    headers: req.headers,
    rawHeaders: req.rawHeaders,
    userAgent: req.headers["user-agent"],
    language: {
      acceptLanguage: req.headers["accept-language"],
      parsed: parseAcceptLanguage(req.headers["accept-language"]),
    },
    content: {
      type: req.headers["content-type"],
      length: req.headers["content-length"],
      encoding: req.headers["content-encoding"],
    },
    accept: {
      accept: req.headers.accept,
      encoding: req.headers["accept-encoding"],
      charset: req.headers["accept-charset"],
      language: req.headers["accept-language"],
    },
    cache: {
      cacheControl: req.headers["cache-control"],
      pragma: req.headers.pragma,
      expires: req.headers.expires,
    },
    privacy: {
      doNotTrack: req.headers.dnt,
      globalPrivacyControl: req.headers["sec-gpc"],
    },
    clientHints: {
      ua: req.headers["sec-ch-ua"],
      uaFullVersion: req.headers["sec-ch-ua-full-version"],
      uaFullVersionList: req.headers["sec-ch-ua-full-version-list"],
      uaPlatform: req.headers["sec-ch-ua-platform"],
      uaPlatformVersion: req.headers["sec-ch-ua-platform-version"],
      uaMobile: req.headers["sec-ch-ua-mobile"],
      uaArch: req.headers["sec-ch-ua-arch"],
      uaBitness: req.headers["sec-ch-ua-bitness"],
      uaModel: req.headers["sec-ch-ua-model"],
      uaWow64: req.headers["sec-ch-ua-wow64"],
      uaFormFactors: req.headers["sec-ch-ua-form-factors"],
      dpr: req.headers["sec-ch-dpr"] || req.headers.dpr,
      viewportWidth: req.headers["sec-ch-viewport-width"] || req.headers["viewport-width"],
      viewportHeight: req.headers["sec-ch-viewport-height"],
      width: req.headers["sec-ch-width"] || req.headers.width,
      saveData: req.headers["sec-ch-save-data"] || req.headers["save-data"],
      deviceMemory: req.headers["sec-ch-device-memory"] || req.headers["device-memory"],
      rtt: req.headers["sec-ch-rtt"] || req.headers.rtt,
      downlink: req.headers["sec-ch-downlink"] || req.headers.downlink,
      ect: req.headers["sec-ch-ect"] || req.headers.ect,
      prefersColorScheme: req.headers["sec-ch-prefers-color-scheme"],
      prefersReducedMotion: req.headers["sec-ch-prefers-reduced-motion"],
      prefersReducedTransparency: req.headers["sec-ch-prefers-reduced-transparency"],
      prefersContrast: req.headers["sec-ch-prefers-contrast"],
      forcedColors: req.headers["sec-ch-forced-colors"],
    },
    security: {
      origin: req.headers.origin,
      referer: req.headers.referer,
      secFetchSite: req.headers["sec-fetch-site"],
      secFetchMode: req.headers["sec-fetch-mode"],
      secFetchDest: req.headers["sec-fetch-dest"],
      secFetchUser: req.headers["sec-fetch-user"],
      upgradeInsecureRequests: req.headers["upgrade-insecure-requests"],
      priority: req.headers.priority,
    },
    cookies: parseCookies(req.headers.cookie),
    forwarded: {
      forwarded: forwardedHeader,
      parsed: parsedForwarded,
      xForwardedFor,
      parsedXForwardedFor,
      xForwardedProto: req.headers["x-forwarded-proto"],
      xForwardedHost: req.headers["x-forwarded-host"],
      xForwardedPort: req.headers["x-forwarded-port"],
      xForwardedServer: req.headers["x-forwarded-server"],
      xRealIp: req.headers["x-real-ip"],
      cfConnectingIp: req.headers["cf-connecting-ip"],
      trueClientIp: req.headers["true-client-ip"],
      fastlyClientIp: req.headers["fastly-client-ip"],
      akamaiClientIp: req.headers["true-client-ip"],
      flyClientIp: req.headers["fly-client-ip"],
    },
    geo: {
      cfCountry: req.headers["cf-ipcountry"],
      cfRegion: req.headers["cf-region"],
      cfRegionCode: req.headers["cf-region-code"],
      cfCity: req.headers["cf-city"],
      cfMetro: req.headers["cf-metro-code"],
      cfPostal: req.headers["cf-postal-code"],
      cfTimezone: req.headers["cf-timezone"],
      cfLatitude: req.headers["cf-latitude"],
      cfLongitude: req.headers["cf-longitude"],
      cfRay: req.headers["cf-ray"],
      fastlyGeo: req.headers["fastly-geo"],
      fastlyCountryCode: req.headers["fastly-country-code"],
      vercelIpCity: req.headers["x-vercel-ip-city"],
      vercelIpCountry: req.headers["x-vercel-ip-country"],
      vercelIpRegion: req.headers["x-vercel-ip-country-region"],
      vercelIpLatitude: req.headers["x-vercel-ip-latitude"],
      vercelIpLongitude: req.headers["x-vercel-ip-longitude"],
      flyRegion: req.headers["fly-region"],
    },
    connection: {
      protocol: socket.encrypted ? "https" : "http",
      remoteAddress: socket.remoteAddress,
      remoteFamily: socket.remoteFamily,
      remotePort: socket.remotePort,
    },
    database: {
      engine: "sqlite3",
      enabled: sqliteState.enabled,
      connected: sqliteState.connected,
      environment: sqliteState.environment,
      path: sqliteState.path,
      lastError: sqliteState.lastError,
    },
    tls: socket.encrypted
      ? {
          authorized: socket.authorized,
          authorizationError: socket.authorizationError,
          cipher: socket.getCipher ? socket.getCipher() : null,
          alpnProtocol: socket.alpnProtocol,
          servername: socket.servername,
          peerCertificate: socket.getPeerCertificate
            ? socket.getPeerCertificate(true)
            : null,
        }
      : null,
  };
}

function pickPrimaryIp(info) {
  const forwarded = info.forwarded || {};
  const connection = info.connection || {};
  const candidates = [
    forwarded.cfConnectingIp,
    forwarded.trueClientIp,
    forwarded.xRealIp,
    forwarded.parsedXForwardedFor && forwarded.parsedXForwardedFor[0],
    forwarded.xForwardedFor,
    connection.remoteAddress,
  ].filter(Boolean);
  return candidates[0] || null;
}

function buildResponsePayload(info) {
  return {
    data: {
      ip: {
        primary: pickPrimaryIp(info),
        forwarded: info.forwarded,
        geo: info.geo,
        connection: info.connection,
      },
      user_info: {
        timestamp: info.timestamp,
        request: info.request,
        headers: info.headers,
        rawHeaders: info.rawHeaders,
        userAgent: info.userAgent,
        language: info.language,
        content: info.content,
        accept: info.accept,
        cache: info.cache,
        privacy: info.privacy,
        clientHints: info.clientHints,
        security: info.security,
        cookies: info.cookies,
        database: info.database,
        tls: info.tls,
      },
    },
  };
}

async function insertLogEntry(req, payload) {
  if (!sqliteDb) {
    throw new Error("SQLite database is not connected.");
  }

  sqliteDb
    .prepare(`
      INSERT INTO logs (date_time, user_agent, data_json)
      VALUES (?, ?, ?)
    `)
    .run(
      new Date().toISOString(),
      req.headers["user-agent"] || null,
      JSON.stringify(payload.data ?? null),
    );
}

async function listLogEntries() {
  if (!sqliteDb) {
    throw new Error("SQLite database is not connected.");
  }

  const rows = sqliteDb
    .prepare(`
      SELECT date_time, user_agent, data_json, client_data_json
      FROM logs
      ORDER BY date_time DESC
    `)
    .all();

  return rows.map((row) => ({
    date_time: row.date_time,
    user_agent: row.user_agent,
    data: parseStoredJson(row.data_json),
    client_data: parseStoredJson(row.client_data_json),
  }));
}

async function updateLogWithClientData(userAgent, clientData) {
  if (!sqliteDb) {
    throw new Error("SQLite database is not connected.");
  }

  sqliteDb
    .prepare(`
      UPDATE logs
      SET client_data_json = ?
      WHERE user_agent = ?
      AND id = (
        SELECT id FROM logs
        WHERE user_agent = ?
        ORDER BY date_time DESC
        LIMIT 1
      )
    `)
    .run(JSON.stringify(clientData), userAgent, userAgent);
}

async function clearLogEntries() {
  if (!sqliteDb) {
    throw new Error("SQLite database is not connected.");
  }

  sqliteDb
    .prepare(`
      DELETE FROM logs
    `)
    .run();
}

async function connectSqlite({ required = false } = {}) {
  if (!sqliteState.enabled) {
    const message = "SQLite is disabled.";
    sqliteState.connected = false;
    sqliteState.lastError = message;
    if (required) {
      throw new Error(message);
    }
    return;
  }
  if (sqliteDb) return;
  try {
    fs.mkdirSync(path.dirname(sqliteState.path), { recursive: true });
    const db = new DatabaseSync(sqliteState.path);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA synchronous = NORMAL;");
    ensureSqliteSchema(db);
    sqliteDb = db;
    sqliteState.connected = true;
    sqliteState.lastError = null;
    console.log(`SQLite connected (${sqliteState.path}) [${sqliteState.environment}]`);
  } catch (error) {
    sqliteState.connected = false;
    sqliteState.lastError = error instanceof Error ? error.message : String(error);
    console.error(`SQLite connection failed: ${sqliteState.lastError}`);
    if (required) {
      throw error;
    }
  }
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 60;
const rateBuckets = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip) || { count: 0, windowStart: now };
  if (now - bucket.windowStart > RATE_LIMIT_WINDOW_MS) {
    bucket.count = 0;
    bucket.windowStart = now;
  }
  bucket.count += 1;
  rateBuckets.set(ip, bucket);
  return bucket.count > RATE_LIMIT_MAX;
}

function requestHandler(req, res) {
  if (!req.url) {
    res.statusCode = 400;
    res.end("Missing URL");
    return;
  }

  const host = req.headers.host || "localhost";
  const url = new URL(req.url, `http://${host}`);
  const pathname = url.pathname;
  const info = buildClientInfo(req, url);
  const responsePayload = buildResponsePayload(info);

  res.setHeader("accept-ch", ACCEPT_CH);
  res.setHeader("critical-ch", CRITICAL_CH);
  res.setHeader("vary", VARY_CH);

  if (pathname === "/inspect.json" && req.method === "GET") {
    res.statusCode = 200;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.end(JSON.stringify(responsePayload, null, 2));
    return;
  }

  if (pathname === "/inspect" && req.method === "GET") {
    insertLogEntry(req, responsePayload).catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Failed to insert log entry: ${message}`);
    });
    serveIndex(res);
    return;
  }

  if (pathname === "/logs.css" && req.method === "GET") {
    servePublicFile(res, LOGS_CSS_FILE, "text/css; charset=utf-8");
    return;
  }

  if (pathname === "/logs.js" && req.method === "GET") {
    servePublicFile(res, LOGS_JS_FILE, "application/javascript; charset=utf-8");
    return;
  }

  if (pathname === "/inspect.js" && req.method === "GET") {
    servePublicFile(res, INSPECT_JS_FILE, "application/javascript; charset=utf-8");
    return;
  }

  if (pathname === "/logs" && req.method === "GET") {
    listLogEntries()
      .then((logs) => {
        const clearError = url.searchParams.get("clear_error");
        res.statusCode = 200;
        res.setHeader("content-type", "text/html; charset=utf-8");
        res.end(renderLogsPage(logs, { clearError }));
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        res.statusCode = 500;
        res.setHeader("content-type", "text/plain; charset=utf-8");
        res.end(`Failed to load logs: ${message}`);
      });
    return;
  }

  if (pathname === "/logs/clear" && req.method === "POST") {
    clearLogEntries()
      .then(() => {
        res.statusCode = 303;
        res.setHeader("location", "/logs");
        res.end();
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        res.statusCode = 303;
        res.setHeader("location", `/logs?clear_error=${encodeURIComponent(message)}`);
        res.end();
      });
    return;
  }

  if (pathname === "/logs.json" && req.method === "GET") {
    listLogEntries()
      .then((logs) => {
        res.statusCode = 200;
        res.setHeader("content-type", "application/json; charset=utf-8");
        res.end(JSON.stringify(logs, null, 2));
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        res.statusCode = 500;
        res.setHeader("content-type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ error: `Failed to load logs: ${message}` }));
      });
    return;
  }

  if (pathname === "/logs/download.json" && req.method === "GET") {
    listLogEntries()
      .then((logs) => {
        const stamp = new Date().toISOString().replace(/:/g, "-");
        res.statusCode = 200;
        res.setHeader("content-type", "application/json; charset=utf-8");
        res.setHeader("content-disposition", `attachment; filename="browser-profiler-logs-${stamp}.json"`);
        res.end(JSON.stringify(logs, null, 2));
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        res.statusCode = 500;
        res.setHeader("content-type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ error: `Failed to download logs: ${message}` }));
      });
    return;
  }

  if (pathname === "/api/client-data" && req.method === "POST") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
    });
    req.on("end", () => {
      try {
        const clientData = JSON.parse(body);
        const userAgent = req.headers["user-agent"];

        updateLogWithClientData(userAgent, clientData)
          .then(() => {
            res.statusCode = 200;
            res.setHeader("content-type", "application/json; charset=utf-8");
            res.end(JSON.stringify({ success: true }));
          })
          .catch((error) => {
            const message = error instanceof Error ? error.message : String(error);
            res.statusCode = 500;
            res.setHeader("content-type", "application/json; charset=utf-8");
            res.end(JSON.stringify({ success: false, error: message }));
          });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        res.statusCode = 400;
        res.setHeader("content-type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ success: false, error: `Invalid JSON: ${message}` }));
      }
    });
    return;
  }

  if (pathname === "/" && req.method === "GET") {
    insertLogEntry(req, responsePayload).catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Failed to insert log entry: ${message}`);
    });
    serveIndex(res);
    return;
  }

  res.statusCode = 404;
  res.setHeader("content-type", "text/plain; charset=utf-8");
  res.end("Not Found");
}

const server = http.createServer(requestHandler);

async function start() {
  try {
    await connectSqlite({ required: true });
    assert(sqliteState.connected, "SQLite must be connected before server startup.");
    server.listen(PORT, () => {
      console.log(`Customer info server listening on http://localhost:${PORT}`);
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Startup failed: ${message}`);
    process.exit(1);
  }
}

async function shutdown() {
  if (sqliteDb) {
    sqliteDb.close();
    sqliteDb = null;
  }
  process.exit(0);
}

if (require.main === module) {
  start();

  process.on("SIGINT", () => {
    shutdown().catch(() => process.exit(1));
  });

  process.on("SIGTERM", () => {
    shutdown().catch(() => process.exit(1));
  });
}

module.exports = {
  requestHandler,
  start,
  shutdown,
  sqliteState,
};
