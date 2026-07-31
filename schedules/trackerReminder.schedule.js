/**
 * Daily tracker data reminder — SMS + email users with pending entries for today.
 * Runs every day at 4:00 PM IST.
 */

const schedule = require("node-schedule");
const { nowInTz, nowInTzForDb } = require("../utils/performanceTracker.helper");
const trackerReminderService = require("../services/admin/trackerReminderService");
const { scheduler_logs: SchedulerLog } = require("../models");

const IST_TZ = "Asia/Kolkata";

module.exports.start = () => {
  const JOB_NAME = "TRACKER_TODAY_DATA_REMINDER";

  schedule.scheduleJob(
    JOB_NAME,
    {
      rule: "* * * * *", // ⏱ Every 1 minute (IST)
      //rule: "0 16 * * *", // 4:00 PM daily
      tz: IST_TZ,
    },
    async () => {
      const startNow = nowInTz();
      const startTime = nowInTzForDb();
      let log;

      try {
        console.log("📩 Tracker today-data reminder started (IST)");

        log = await SchedulerLog.create({
          job_name: JOB_NAME,
          status: "STARTED",
          started_at: startTime,
        });

        const summary = await trackerReminderService.sendTodayDataReminders();

        const endNow = nowInTz();
        const endTime = nowInTzForDb();

        await log.update({
          status: "SUCCESS",
          finished_at: endTime,
          duration_ms: endNow.valueOf() - startNow.valueOf(),
        });

        console.log(
          `✅ Tracker reminder completed — sent=${summary.sent}, failed=${summary.failed}, skipped=${summary.skipped}, smsSent=${summary.smsSent}, emailSent=${summary.emailSent}`,
          summary
        );
      } catch (error) {
        const endNow = nowInTz();
        const endTime = nowInTzForDb();

        if (log) {
          await log.update({
            status: "FAILED",
            finished_at: endTime,
            duration_ms: endNow.valueOf() - startNow.valueOf(),
            error_message: error.message,
          });
        }

        console.error("❌ Tracker today-data reminder failed:", error.message);
      }
    }
  );

  console.log("🗓️ Scheduled TRACKER_TODAY_DATA_REMINDER daily at 16:00 IST");
};
