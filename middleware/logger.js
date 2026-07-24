const fs = require("fs");
const path = require("path");
const morgan = require("morgan");

const getDate = () => new Date().toISOString().split("T")[0];

const getRouteName = (req) =>
  req.path.split("/").filter(Boolean).join("_") || "root";

module.exports = (req, res, next) => {
  const date = getDate();

  const role = req.logContext?.role || "system";
  const userId = req.logContext?.id || "anonymous";
  const route = getRouteName(req);

  const logDir = path.join(__dirname, "..", "logs", date, role, String(userId));
  fs.mkdirSync(logDir, { recursive: true });

  const logStream = fs.createWriteStream(
    path.join(logDir, `${route}.log`),
    { flags: "a" }
  );

  // Capture response body
  const originalSend = res.send;
  res.send = function (body) {
    res.body = body;
    return originalSend.call(this, body);
  };

  morgan.token("req-body", req => JSON.stringify(req.body));
  morgan.token("res-body", (_req, res) => res.body);
  morgan.token("timestamp", () => new Date().toISOString());

  morgan(
    '[:timestamp] ":method :url" :status :response-time ms | Req: :req-body | Res: :res-body',
    { stream: logStream }
  )(req, res, next);
};
