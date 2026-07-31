const axios = require("axios");

const SMS_URL = "https://sms.sendmsg.in/datasend";

function getSmsHeaders() {
    return {
        Authorization:
            "Basic " +
            Buffer.from(
                `${process.env.SMS_USERNAME}:${process.env.SMS_PASSWORD}`
            ).toString("base64"),
        "Content-Type": "application/json",
    };
}

function normalizeMobile(mobile) {
    const digits = String(mobile || "").replace(/\D/g, "");
    if (digits.length === 10) return digits;
    if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
    if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
    return null;
}

/**
 * ICS / sendmsg often returns HTTP 200 with an error payload.
 * Treat known failure shapes as send failures.
 */
function assertSmsAccepted(data) {
    if (data == null) return;

    const asText = typeof data === "string" ? data : JSON.stringify(data);
    const lower = asText.toLowerCase();
    const failureHints = [
        "error",
        "fail",
        "invalid",
        "reject",
        "denied",
        "unauthor",
        "dlt",
        "template",
        "insufficient",
        "balance",
    ];
    const successHints = ["success", "accepted", "queued", "submitted", "ok"];

    if (typeof data === "object") {
        const status = String(
            data.status ?? data.Status ?? data.result ?? data.Result ?? ""
        ).toLowerCase();
        if (status && (status.includes("fail") || status.includes("error") || status === "0" || status === "false")) {
            throw new Error(`SMS gateway rejected message: ${asText}`);
        }
        if (data.error || data.Error || data.errors || data.Errors) {
            throw new Error(`SMS gateway rejected message: ${asText}`);
        }
    }

    const looksFailed = failureHints.some((h) => lower.includes(h));
    const looksOk = successHints.some((h) => lower.includes(h));
    if (looksFailed && !looksOk) {
        throw new Error(`SMS gateway rejected message: ${asText}`);
    }
}

/**
 * Send a plain SMS to a 10-digit Indian mobile number.
 * @param {string} mobile
 * @param {string} smstext Must match the DLT-registered template text (variables filled in).
 * @param {object} [options]
 * @param {string} [options.templateId] DLT template id (defaults to SMS_TEMPLATE_ID)
 */
async function sendSMS(mobile, smstext, options = {}) {
    const normalized = normalizeMobile(mobile);
    if (!normalized) {
        throw new Error("Invalid mobile number");
    }
    if (!smstext || !String(smstext).trim()) {
        throw new Error("SMS text is required");
    }
    if (!process.env.SMS_USERNAME || !process.env.SMS_PASSWORD) {
        throw new Error("SMS credentials are not configured");
    }
    if (!process.env.SMS_SENDER_ID) {
        throw new Error("SMS_SENDER_ID is not configured");
    }

    const templateId = options.templateId || process.env.SMS_TEMPLATE_ID || null;

    const message = {
        to: `91${normalized}`,
        from: process.env.SMS_SENDER_ID,
        smstext: String(smstext).trim(),
    };
    // Required for India DLT delivery when using ICS / sendmsg.in
    if (templateId) {
        message.template_id = String(templateId);
    }

    const payload = {
        allowunicode: false,
        smstosend: [message],
    };

    try {
        const response = await axios.post(SMS_URL, payload, {
            headers: getSmsHeaders(),
            timeout: 20000,
        });
        console.log("SMS gateway response:", JSON.stringify(response.data));
        assertSmsAccepted(response.data);
        return response.data;
    } catch (error) {
        if (error.message && error.message.startsWith("SMS gateway rejected")) {
            throw error;
        }
        console.error("SMS send failed:", error?.response?.data || error.message);
        throw new Error(
            `Failed to send SMS: ${JSON.stringify(error?.response?.data || error.message)}`
        );
    }
}

async function sendOtpSMS(mobile, otp) {
    const smstext =
        `Dear user , Welcome to Rainbow Children's Hospital and Birthright. Your OTP for verifying your number is ${otp}. Team Rainbow`;
    try {
        return await sendSMS(mobile, smstext, {
            templateId: process.env.SMS_OTP_TEMPLATE_ID || process.env.SMS_TEMPLATE_ID,
        });
    } catch (error) {
        console.error(error);
        throw new Error("Failed to send OTP SMS");
    }
}

/**
 * Reminder SMS to fill today's tracker data.
 *
 * DLT template to register (Transactional / Service Implicit):
 *   Dear {#var#}, please fill the Daily Performance Tracker for {#var#} dated {#var#}. Pending metrics: {#var#}. - Rainbow Children's Hospital
 *
 * Example filled message:
 *   Dear Raghu, please fill the Daily Performance Tracker for Banjara Hills dated 2026-07-31. Pending metrics: 3. - Rainbow Children's Hospital
 */
async function sendTodayDataReminderSMS(mobile, {
    name,
    date,
    pendingCount,
    fillPercentage,
    branchName,
} = {}) {
    const userName = (name || "user").trim() || "user";
    const pending = String(Number(pendingCount) || 0);
    const location = (branchName || "your branch").trim() || "your branch";
    const entryDate = String(date || "").trim();

    // Must match the registered DLT template character-for-character (variables only).
    const smstext =
        `Dear ${userName}, please fill the Daily Performance Tracker for ${location} dated ${entryDate}. Pending metrics: ${pending}. - Rainbow Children's Hospital`;

    return sendSMS(mobile, smstext, {
        templateId:
            process.env.SMS_REMINDER_TEMPLATE_ID || process.env.SMS_TEMPLATE_ID,
    });
}

module.exports = {
    normalizeMobile,
    sendSMS,
    sendOtpSMS,
    sendTodayDataReminderSMS,
};
