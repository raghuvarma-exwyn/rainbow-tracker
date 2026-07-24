const admin = require('./../config/firebase');
const schedule = require('node-schedule');
const commonService = require('../services/commonService');
const FcmToken = require('../models').fcm_tokens;
const sendPushNotification = async (
  tokens,
  title,
  body,
  data = {},
  sound = 'default',
  withButtons = true
) => {
  try {
    // 🔥 HANDLE STRING TOKEN
    if (typeof tokens === "string") {
      tokens = [tokens];
    }

    // 🔥 HANDLE EMPTY
    if (!Array.isArray(tokens) || tokens.length === 0) {
      return { success: false, message: "No tokens available" };
    }

    const message = {
      notification: {
        title,
        body
      },
      data: {
        ...data,
        withButtons: withButtons ? "true" : "false",
      },
      android: {
        notification: {
          channel_id: sound,
          sound: 'alert3',
        },
      },
      apns: {
        payload: {
          aps: {
            sound: sound === 'critical' ? 'alert3.wav' : 'default',
          },
        },
      },
      tokens // ✅ always array now
    };

    const response = await admin.messaging().sendEachForMulticast(message);

    console.log("Success:", response.successCount);
    console.log("Failure:", response.failureCount);

    // 🔥 Handle invalid tokens
    const invalidTokens = [];
    response.responses.forEach((resp, idx) => {
      if (!resp.success) {
        console.error("Error:", resp.error);

        if (
          resp.error.code === 'messaging/registration-token-not-registered' ||
          resp.error.code === 'messaging/invalid-registration-token'
        ) {
          invalidTokens.push(tokens[idx]);
        }
      }
    });

    // 👉 Remove invalid tokens from DB
    if (invalidTokens.length > 0) {
      await FcmToken.destroy({
        where: { fcm_token: invalidTokens }
      });
    }

    return { success: true, response };

  } catch (error) {
    console.error(error);
    return { success: false, error: error.message };
  }
};
// type, title, message, date(when to send), token, data, sound
async function sendRemainderNotification(
  type,
  title,
  message,
  date,
  token,
  data = {},
  sound = "default"
) {
  if (!date || !(date instanceof Date) || isNaN(date.getTime())) {
    console.error("❌ Invalid date passed to sendRemainderNotification");
    return;
  }

  if (!token) {
    console.error("❌ No FCM token provided to sendRemainderNotification");
    return;
  }

  const now = new Date();

  // If reminder time already passed → send immediately
  if (date <= now) {
    console.log("⏱ Reminder time already passed — sending immediately!");
    sendPushNotification(token, title, message, { type, ...data }, sound, false);
    return;
  }

  // Convert date → IST parts for cron
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour12: false,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric"
  })
    .formatToParts(date)
    .reduce((acc, p) => {
      if (p.type !== "literal") acc[p.type] = Number(p.value);
      return acc;
    }, {});

  const cronExp = `${parts.second} ${parts.minute} ${parts.hour} ${parts.day} ${parts.month} *`;

  console.log("📅 Scheduling reminder at IST:", date, "Cron:", cronExp);

  schedule.scheduleJob(
    { rule: cronExp, tz: "Asia/Kolkata" },
    () => {
      console.log("🔔 Sending scheduled reminder:", title);
      sendPushNotification(token, title, message, { type, ...data }, sound, false);
    }
  );
}

module.exports = { sendPushNotification, sendRemainderNotification };
