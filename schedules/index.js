const schedule = require("node-schedule");
const dbBackupSchedule = require("./dbBackup.schedule");
const masterSyncSchedule = require("./masterSync.schedule");
const trackerReminderSchedule = require("./trackerReminder.schedule");

module.exports.start = () => {
  console.log("🕒 Initializing schedulers...");
  dbBackupSchedule.start();
  masterSyncSchedule.start();
  //trackerReminderSchedule.start();
  console.log("✅ All schedulers started");
  console.log("📋 Active jobs:", Object.keys(schedule.scheduledJobs));
};
