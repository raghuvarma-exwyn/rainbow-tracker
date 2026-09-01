process.env.TZ = "Asia/Kolkata";
const express = require("express");
const path = require("path");
const cookieParser = require("cookie-parser");
const cors = require("cors");

const swaggerDocs = require("./swagger");
const authenticateToken = require("./middleware/auth");
const tokenContext = require("./middleware/tokenContext");
const logger = require("./middleware/logger");
const errorHandler = require("./middleware/error.middleware");
const masterRoutes = require("./routes/master");
const apiRoutes = require("./routes/api");
const adminRoutes = require("./routes/admin");

const app = express();

/* ---------- GLOBAL ---------- */
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(cors({ origin: "*" }));

/* ---------- STATIC ---------- */
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use(express.static(path.join(__dirname, "public")));

/* ---------- CONTEXT + LOGGING ---------- */
app.use(tokenContext);
app.use(logger);

/* ---------- HEALTH ---------- */
app.get("/", (_req, res) => {
  res.json({ status: "Rainbow Daily Tracker API running" });
});

/* ---------- SWAGGER ---------- */
swaggerDocs(app);

/* ---------- PROTECTED ROUTES ---------- */
app.use("/api/admin", adminRoutes);
app.use("/api", apiRoutes);
app.use("/api", masterRoutes);

/* ---------- REACT ---------- */
app.use(express.static(path.join(__dirname, "build")));
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.get("*", (req, res) => {
  if (req.path.startsWith("/api")) {
    return res.status(404).json({ error: "API route not found" });
  }
  res.sendFile(path.join(__dirname, "build", "index.html"));
});
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));
/* ---------- ERRORS ---------- */
app.use(errorHandler);

module.exports = app;
