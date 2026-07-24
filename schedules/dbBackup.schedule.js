/**
 * PostgreSQL Backup Scheduler (Windows-safe)
 */

const schedule = require("node-schedule");
const { exec } = require("child_process");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { nowInTz, nowInTzForDb } = require("../utils/performanceTracker.helper");

const env = process.env.NODE_ENV || "development";
const config = require(__dirname + "/../config/db.js")[env];

const IST_TZ = "Asia/Kolkata";

const { scheduler_logs: SchedulerLog } = require("../models");

/* ======================================================
   CONFIG
====================================================== */
const BACKUP_DIR = path.join(process.cwd(), "uploads", "db_backups");
const RETENTION_DAYS = 7;
function getPgDumpPath() {
    const platform = os.platform(); // win32 | linux | darwin

    // 🪟 WINDOWS
    if (platform === "win32") {
        const possiblePaths = [
            "C:\\Program Files\\PostgreSQL\\16\\bin\\pg_dump.exe",
            "C:\\Program Files\\PostgreSQL\\17\\bin\\pg_dump.exe",
            "C:\\Program Files\\PostgreSQL\\18\\bin\\pg_dump.exe",
        ];

        for (const p of possiblePaths) {
            if (fs.existsSync(p)) {
                return `"${p}"`; // wrap because of spaces
            }
        }

        throw new Error("pg_dump not found on Windows. Check PostgreSQL installation.");
    }

    // 🐧 LINUX / 🍎 MAC
    return "pg_dump"; // resolved via PATH
}
// 🔴 FIX: Correct PostgreSQL version
//const PG_DUMP_PATH = `"C:\\Program Files\\PostgreSQL\\18\\bin\\pg_dump.exe"`;
const PG_DUMP_PATH = getPgDumpPath();

/* ======================================================
   ENSURE BACKUP DIRECTORY
====================================================== */
if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

/* ======================================================
   RUN BACKUP (WINDOWS SAFE)
====================================================== */
async function runPostgresBackup() {
    const timestamp = nowInTz().format("YYYY-MM-DD_HH-mm");
    const fileName = `backup_${config.database}_${timestamp}.backup`;
    const filePath = path.join(BACKUP_DIR, fileName);

    // 🔴 FIX: SINGLE-LINE COMMAND
    const command =
        `${PG_DUMP_PATH} ` +
        `-h "${config.host}" ` +
        `-p ${config.port || 5432} ` +
        `-U "${config.username}" ` +
        `-F c -b ` +
        `-f "${filePath}" ` +
        `"${config.database}"`;

    console.log("Running pg_dump:", command);

    return new Promise((resolve, reject) => {
        exec(
            command,
            {
                env: {
                    ...process.env,
                    PGPASSWORD: config.password, // ✅ correct way on Windows
                },
            },
            (error, stdout, stderr) => {
                console.log("STDERR:", stderr);
                console.log("STDOUT:", stdout);

                if (error) {
                    return reject(stderr || error.message);
                }

                if (!fs.existsSync(filePath)) {
                    return reject(`Backup file not created at ${filePath}`);
                }

                resolve(filePath);
            }
        );
    });
}

/* ======================================================
   CLEAN OLD BACKUPS
====================================================== */
function cleanupOldBackups() {
    const files = fs.readdirSync(BACKUP_DIR);

    files.forEach((file) => {
        const fullPath = path.join(BACKUP_DIR, file);
        const stats = fs.statSync(fullPath);

        const ageDays =
            (Date.now() - stats.mtime.getTime()) / (1000 * 60 * 60 * 24);

        if (ageDays > RETENTION_DAYS) {
            fs.unlinkSync(fullPath);
        }
    });
}

/* ======================================================
   SCHEDULER ENTRY
====================================================== */
module.exports.start = () => {
    const JOB_NAME = "POSTGRES_DB_BACKUP";

    schedule.scheduleJob(
        JOB_NAME,
        {
            //rule: "* * * * *", // ⏱ Every 1 minute (IST)
            rule: "0 2 * * *", // 🕑 Daily at 2 AM IST
            tz: IST_TZ,
        },
        async () => {
            const startNow = nowInTz();
            const startTime = nowInTzForDb();
            let log;

            try {
                console.log("🗄️ PostgreSQL backup scheduler started");

                log = await SchedulerLog.create({
                    job_name: JOB_NAME,
                    status: "STARTED",
                    started_at: startTime,
                });

                const backupPath = await runPostgresBackup();
                cleanupOldBackups();

                const endNow = nowInTz();
                const endTime = nowInTzForDb();

                await log.update({
                    status: "SUCCESS",
                    finished_at: endTime,
                    duration_ms: endNow.valueOf() - startNow.valueOf(),
                    meta: { backupPath },
                });

                console.log("✅ DB backup completed:", backupPath);
            } catch (err) {
                const endNow = nowInTz();
                const endTime = nowInTzForDb();

                if (log) {
                    await log.update({
                        status: "FAILED",
                        finished_at: endTime,
                        duration_ms: endNow.valueOf() - startNow.valueOf(),
                        error_message: err.toString(),
                    });
                }

                console.error("❌ DB backup scheduler failed:", err);
            }
        }
    );
};
