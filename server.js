const http = require("http");
const app = require("./app");
const scheduler = require("./schedules");

const PORT = process.env.PORT || 3000;

const server = http.createServer(app);

server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);

  // ✅ Start schedulers ONLY ONCE
  if (
    process.env.NODE_ENV !== "test" &&
    (!process.env.NODE_APP_INSTANCE || process.env.NODE_APP_INSTANCE === "0")
  ) {
    scheduler.start();
  }
});
