const schedule = require("node-schedule");

function destroyAllSchedulers() {
  const jobs = schedule.scheduledJobs;

  Object.keys(jobs).forEach(jobName => {
    jobs[jobName].cancel();
    console.log(`🛑 Scheduler destroyed: ${jobName}`);
  });

  console.log("✅ All schedulers destroyed");
}

module.exports = { destroyAllSchedulers };
