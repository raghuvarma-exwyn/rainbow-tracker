/**
 * Master Data Sync Scheduler
 * - Runs once every 2 days
 * - Syncs data one after another (sequential)
 */

const schedule = require("node-schedule");
const { nowInTz, nowInTzForDb } = require("../utils/performanceTracker.helper");

const IST_TZ = "Asia/Kolkata";

const {
    syncRegions,
    syncBranches,
    syncCOEs,
    syncSpecialities,
    syncDoctors,
    syncOrganisations
} = require("../services/masterService");

const { scheduler_logs: SchedulerLog } = require("../models");

module.exports.start = () => {
    const JOB_NAME = "MASTER_DATA_SYNC";

    schedule.scheduleJob(
        JOB_NAME,
        {   
            //rule: "* * * * *", // ⏱ Every 1 minute (IST)
            rule: "0 * * * *", // Every hour at minute 0 
            tz: IST_TZ
        },
        async () => {
            const startNow = nowInTz();
            const startTime = nowInTzForDb();
            let log;

            try {
                console.log("🔄 Master Sync started (IST)");

                // START LOG
                log = await SchedulerLog.create({
                    job_name: JOB_NAME,
                    status: "STARTED",
                    started_at: startTime
                });

                /* ================= SEQUENTIAL SYNC ================= */
                console.log("➡️ Sync Regions");
                await syncRegions();

                console.log("➡️ Sync Branches");
                await syncBranches();

                console.log("➡️ Sync COEs");
                await syncCOEs();

                console.log("➡️ Sync Specialities");
                await syncSpecialities();

                console.log("➡️ Sync Doctors");
                await syncDoctors();

                // console.log("➡️ Sync Organisations");
                // await syncOrganisations();

                const endNow = nowInTz();
                const endTime = nowInTzForDb();

                // SUCCESS LOG
                await log.update({
                    status: "SUCCESS",
                    finished_at: endTime,
                    duration_ms: endNow.valueOf() - startNow.valueOf()
                });

                console.log("✅ Master Sync completed successfully");
            } catch (error) {
                const endNow = nowInTz();
                const endTime = nowInTzForDb();

                if (log) {
                    await log.update({
                        status: "FAILED",
                        finished_at: endTime,
                        duration_ms: endNow.valueOf() - startNow.valueOf(),
                        error_message: error.message
                    });
                }

                console.error("❌ Master Sync failed:", error.message);
            }
        }
    );
};
