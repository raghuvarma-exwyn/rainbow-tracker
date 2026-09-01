const crypto = require("crypto");
const dayjs = require("dayjs");
const duration = require("dayjs/plugin/duration");
const utc = require("dayjs/plugin/utc");
dayjs.extend(duration);
dayjs.extend(utc);
const fs = require('fs');
const path = require('path');
const handlebars = require("handlebars");
const schedule = require("node-schedule");
const { sendWhatsappTemplate } = require("../services/whatsapp.service");
// Settings
const iv = crypto.randomBytes(16); // Random IV
const algorithm = "aes-256-cbc";
const secretKey = crypto
  .createHash("sha256")
  .update(process.env.CRYPTO_SECRET) // keep safe in env
  .digest();

// Encrypt
function encrypt(text) {
  const iv = crypto.randomBytes(16); // unique per encryption
  const cipher = crypto.createCipheriv(algorithm, secretKey, iv);
  let encrypted = cipher.update(text, "utf8", "base64");
  encrypted += cipher.final("base64");

  // URL-safe Base64 (remove +, /, =)
  const safeEncrypted = encrypted
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const safeIv = iv.toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  return `${safeIv}.${safeEncrypted}`;
}

// Decrypt
function decrypt(encryptedText) {
  const [ivBase64, encryptedBase64] = encryptedText.split(".");

  const iv = Buffer.from(
    ivBase64.replace(/-/g, "+").replace(/_/g, "/"),
    "base64"
  );

  let encrypted = encryptedBase64.replace(/-/g, "+").replace(/_/g, "/");
  while (encrypted.length % 4) encrypted += "="; // pad

  const decipher = crypto.createDecipheriv(algorithm, secretKey, iv);
  let decrypted = decipher.update(encrypted, "base64", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}
function generateEmployeeCode(length = 7) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = 'EMP';
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function generateJitsiRoomId(hisBookingId, mrn, careproviderCode) {
  const randomNumber = Math.floor(10000 + Math.random() * 90000); // 5-digit random
  return `${hisBookingId}_${mrn}_${careproviderCode}_${randomNumber}`;
}
function generateSessionDefinitionUID({
  doctor_id,
  date,
  org_code
}) {
  const raw = `${doctor_id}_${date}_${org_code}`;

  return crypto
    .createHash("sha1")
    .update(raw)
    .digest("hex")
    .substring(0, 24); // 24-char like HIS
}
function getJitsiLinkWithRoomId(roomId) {
  const randomNumber = Math.floor(10000 + Math.random() * 90000); // 5-digit random
  return `${hisBookingId}_${mrn}_${careproviderCode}_${randomNumber}`;
}
const generateTxnId = () => {
  const prefix = 'TXN';
  const timestamp = Date.now(); // milliseconds since epoch
  const random = Math.floor(100 + Math.random() * 900); // 3-digit random number
  return `${prefix}_${timestamp}${random}`;
};

function generateOTP(isTest = false) {
  if (isTest) return "123456";
  return Math.floor(100000 + Math.random() * 900000).toString();
}
function validatePayload(body) {
  const requiredFieldsBooking = [
    'status', 'slotid', 'mrn', 'OrganisationUID',
    'AppointmentType', 'Visittype', 'careprovider_code',
    'date', 'time'
  ];

  const requiredFieldsReschedule = [
    'status', 'appointmentnumber', 'slotid', 'mrn',
    'OrganisationUID', 'AppointmentType', 'date', 'time'
  ];

  const requiredFieldsCancel = ['status', 'appointmentnumber'];

  const requiredBankFields = [
    // 'bank_name', 'account_number', 'ifsc_code',
    // 'account_holder_name', 'branch_name'
  ];

  if (!body.status) return 'Missing "status" in request body.';

  // ✅ BOOKING
  if (body.status === 'BLOCK') {
    for (const field of requiredFieldsBooking) {
      if (!body[field]) {
        return `Missing field "${field}" for BOOKING.`;
      }
    }
  }

  // ✅ RESCHEDULE
  if (body.status === 'RESCHEDULE') {
    for (const field of requiredFieldsReschedule) {
      if (!body[field]) {
        return `Missing field "${field}" for RESCHEDULE.`;
      }
    }
  }

  // ✅ CANCEL
  if (body.status === 'CANCEL') {
    for (const field of requiredFieldsCancel) {
      if (!body[field]) {
        return `Missing field "${field}" for CANCEL.`;
      }
    }

    if (!body.bank_details || typeof body.bank_details !== 'object') {
      //return 'Missing or invalid "bank_details" object for CANCEL.';
    }

    // for (const field of requiredBankFields) {
    //   const value = body.bank_details[field];
    //   if (typeof value !== 'string' || value.trim() === '') {
    //     return `Missing or empty "${field}" in bank_details for CANCEL.`;
    //   }
    // }
  }

  return null; // ✅ All good
}

function calculateAge(dob) {
  if (!dob) return "N/A";
  const birthDate = dayjs(dob);
  const now = dayjs();
  const years = now.diff(birthDate, "year");
  const months = now.diff(birthDate.add(years, "year"), "month");
  const days = now.diff(birthDate.add(years, "year").add(months, "month"), "day");
  return `${years} Y ${months} M ${days} D`;
}
function scheduleWhatsappReminder(runAt, payload) {
  schedule.scheduleJob(runAt, async () => {
    try {
      await sendWhatsappTemplate(payload);
      console.log("✅ WhatsApp reminder sent");
    } catch (error) {
      console.error("❌ WhatsApp reminder failed:", error.message);
    }
  });
}
async function generateUserCreationEmail(data) {
  const html = fs.readFileSync(
    "./utils/email-templates/user-creation.hbs",
    "utf8"
  );

  const template = handlebars.compile(html);

  return template({
    name: data.name,
    username: data.username,
    password: data.password,
    login_url: data.login_url
  });
}
async function generateUserCancellationEmail(data) {
  const html = fs.readFileSync("./utils/email-templates/user-appointment-cancel.hbs", "utf8");

  const template = handlebars.compile(html);
  return template({
    patient_name: data.patient_name,
    appointment_date: data.appointment_date,
    doctor_name: data.doctor_name,
    appointment_id: data.appointment_id,
    payment_type: data.payment_type,
    refund_form_url: data.refund_form_url,
    showRefund: data.payment_type === "PayU"
  });
}
async function generateTrackerReminderEmail(data) {
  const html = fs.readFileSync(
    "./utils/email-templates/tracker-reminder.hbs",
    "utf8"
  );
  const template = handlebars.compile(html);
  return template({
    name: data.name,
    date: data.date,
    branchName: data.branchName,
    filled: data.filled,
    total: data.total,
    pendingCount: data.pendingCount,
    fillPercentage: data.fillPercentage,
    login_url: data.login_url,
  });
}

async function generateAdminCancellationEmail(data) {
  const html = fs.readFileSync("./utils/email-templates/admin-appointment-cancel.hbs", "utf8");

  const template = handlebars.compile(html);
  return template({
    // Source
    source: data.source || "Website",

    // Patient & Appointment
    booking_number: data.booking_number,
    patient_name: data.patient_name,
    phone_number: data.phone_number,
    email_id: data.email_id,
    doctor_name: data.doctor_name,
    hospital_location: data.hospital_location,
    cancellation_reason: data.cancellation_reason,

    // Payment
    amount_paid: data.amount_paid,
    payment_mode: data.payment_mode,
    transaction_id: data.transaction_id,
    transaction_date: data.transaction_date,

    // Bank (used inside {{#if account_number}})
    account_holder_name: data.account_holder_name,
    account_number: data.account_number,
    ifsc_code: data.ifsc_code,

    // Meta
    refund_processing_time: data.refund_processing_time || "3–21"
  });
}
async function cleanText(text = "") {
  return String(text)
    .replace(/<\/?[^>]+>/g, "")  // remove HTML tags
    .replace(/'/g, "")           // remove single quotes
    .replace(/\s+/g, " ")        // normalize spaces
    .trim();
}
// Convert "11:50 AM" → { hour: 11, minute: 50 }
function parse12HourTime(timeStr) {
  const [time, modifier] = timeStr.split(" ");  // "11:50", "AM"
  let [hours, minutes] = time.split(":").map(Number);

  if (modifier === "PM" && hours !== 12) hours += 12;
  if (modifier === "AM" && hours === 12) hours = 0;

  return { hours, minutes };
}
const mapBy = (arr, key) =>
  Object.fromEntries(arr.map(i => [i[key], i]));

const groupBy = (arr, key) =>
  arr.reduce((acc, item) => {
    acc[item[key]] = acc[item[key]] || [];
    acc[item[key]].push(item);
    return acc;
  }, {});

const mapCount = (rows) =>
  rows.reduce((acc, r) => {
    acc[r.booking_id] = Number(r.count);
    return acc;
  }, {});

module.exports = { encrypt, decrypt,generateUserCreationEmail, generateTrackerReminderEmail, scheduleWhatsappReminder, generateEmployeeCode, generateOTP, generateJitsiRoomId, generateSessionDefinitionUID, validatePayload, generateTxnId, calculateAge, generateUserCancellationEmail, generateAdminCancellationEmail, cleanText, parse12HourTime, mapBy, mapCount, groupBy }