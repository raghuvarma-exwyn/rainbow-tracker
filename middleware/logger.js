const fs = require("fs");
const path = require("path");
const morgan = require("morgan");

const getDate = () => new Date().toISOString().split("T")[0];

const getRouteName = (req) =>
  req.path.split("/").filter(Boolean).join("_") || "root";

const STATIC_EXT_RE =
  /\.(png|jpe?g|gif|webp|svg|ico|css|js|map|woff2?|ttf|eot|mp4|webm|pdf|txt|html)$/i;

/** Reuse one append stream per log file to avoid EMFILE. */
const openStreams = new Map();
let streamsDate = getDate();

function closeAllStreams() {
  for (const stream of openStreams.values()) {
    try {
      stream.end();
    } catch (_) {
      /* ignore */
    }
  }
  openStreams.clear();
}

function getLogStream(filePath) {
  const date = getDate();
  if (date !== streamsDate) {
    closeAllStreams();
    streamsDate = date;
  }

  let stream = openStreams.get(filePath);
  if (stream && !stream.destroyed && stream.writable) {
    return stream;
  }

  stream = fs.createWriteStream(filePath, { flags: "a" });
  stream.on("error", (err) => {
    console.error("Log stream error:", err.message, filePath);
    openStreams.delete(filePath);
  });
  stream.on("close", () => {
    openStreams.delete(filePath);
  });

  openStreams.set(filePath, stream);
  return stream;
}

morgan.token("req-body", (req) => {
  try {
    return JSON.stringify(req.body ?? {});
  } catch (_) {
    return "[unserializable]";
  }
});
morgan.token("res-body", (_req, res) => {
  if (res.body == null) return "";
  return typeof res.body === "string" ? res.body : JSON.stringify(res.body);
});
morgan.token("timestamp", () => new Date().toISOString());

module.exports = (req, res, next) => {
  // Skip noisy / high-volume static asset requests
  if (
    req.path.startsWith("/uploads") ||
    req.path.startsWith("/static") ||
    STATIC_EXT_RE.test(req.path)
  ) {
    return next();
  }

  const date = getDate();
  const role = req.logContext?.role || "system";
  const userId = req.logContext?.id || "anonymous";
  const route = getRouteName(req);

  const logDir = path.join(__dirname, "..", "logs", date, role, String(userId));
  fs.mkdirSync(logDir, { recursive: true });

  const logStream = getLogStream(path.join(logDir, `${route}.log`));

  const originalSend = res.send;
  res.send = function (body) {
    res.body = body;
    return originalSend.call(this, body);
  };

  morgan(
    '[:timestamp] ":method :url" :status :response-time ms | Req: :req-body | Res: :res-body',
    { stream: logStream }
  )(req, res, next);
};
