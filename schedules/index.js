const schedule = require("node-schedule");
const dbBackupSchedule = require("./dbBackup.schedule");
const masterSyncSchedule = require("./masterSync.schedule");

module.exports.start = () => {
  console.log("🕒 Initializing schedulers...");
  dbBackupSchedule.start();
  masterSyncSchedule.start();
  console.log("✅ All schedulers started");
  console.log("📋 Active jobs:", Object.keys(schedule.scheduledJobs));
};
