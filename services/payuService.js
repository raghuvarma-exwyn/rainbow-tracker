const PayU = require("payu-websdk");
const { generateTxnId } = require("../utils/utils");
const { payment_logs: PaymentLog, payments: Payment, appointments: Appointment,appointment_status_history : AppointmentStatusHistory } = require('../models');
const axios = require("axios");
const crypto = require("crypto");
const dayjs = require("dayjs");

const normalizePayuEnv = (env) => {
  if (env === "PROD") return "PROD";
  return "TEST"; // default fallback
};
const createPayUClient = (key, salt, env) => {
  const safeEnv = normalizePayuEnv(env);

  if (!key || !salt) {
    throw new Error("PayU key/salt missing");
  }

  return new PayU({ key, salt }, safeEnv);
};

// Initiate Payment (dynamic)
const initiatePayment = async (paymentData, credentials) => {
  try {
    const { PAYU_KEY, PAYU_SALT, PAYU_ENV } = credentials;
    const payuClient = createPayUClient(
      PAYU_KEY,
      PAYU_SALT,
      PAYU_ENV
    );

    return await payuClient.paymentInitiate(paymentData);
  } catch (error) {
    console.error("Payment initiation failed:", error.message);
    throw error;
  }
};

// Verify Payment (dynamic)
const verifyPayment = async (txnid, credentials) => {
  try {
    const { PAYU_KEY, PAYU_SALT, PAYU_ENV } = credentials;
    
    const payuClient = createPayUClient(
      PAYU_KEY,
      PAYU_SALT,
      PAYU_ENV
    );

    return await payuClient.verifyPayment(txnid);
  } catch (error) {
    console.error("Payment verification failed:", error.message);
    throw error;
  }
};
// Generate TXN ID
const createPayment = async (payload) => {
  try {
    // 1️⃣ Fetch appointment first
    const appointment = await Appointment.findOne({
      where: { transaction_id: payload.txnid }
    });

    if (!appointment) {
      console.error(`Appointment not found for txnid: ${payload.txnid}`);
    }

    // 2️⃣ Prepare appointment update payload
    const appointmentUpdate = {};

    if (payload.status === 'success') {
      appointmentUpdate.payment_status = 'success';

      // 🔥 Only convert BLOCK → BOOKED
      if ((appointment.status || '').trim().toLowerCase() === 'block') {
        appointmentUpdate.status = 'BOOKED';
      }
    }

    // 3️⃣ Update appointment if needed
    if (Object.keys(appointmentUpdate).length > 0) {
      await Appointment.update(appointmentUpdate, {
        where: { transaction_id: payload.txnid }
      });
      await AppointmentStatusHistory.create({
        appointment_id: appointment.id,
        status: appointmentUpdate.status,
        comments: payload.comments || '',
        createdby: payload.createdby || 'Payment Gateway'
      });
    }

    // 4️⃣ Create payment log
    const paymentLog = await Payment.create(payload);

    return paymentLog;

  } catch (error) {
    console.error(`Payment log failed: ${error.message}`);
    throw error; // important so caller knows it failed
  }
};

// Generate TXN ID
const generateTransactionId = async () => {
  try {
    const result = await generateTxnId();
    if (!result) {
      throw new Error("Failed to generate transaction ID");
    }
    return result;
  } catch (error) {
    console.error(`Transaction ID generation failed: ${error.message}`);
  }
};
async function getPayUTransactions(credentials, fromDate, toDate) {
  const { PAYU_KEY, PAYU_SALT, PAYU_ENV } = credentials;

  const key = PAYU_KEY;
  const salt = PAYU_SALT;
  const command = "verify_payment"; // ✅ ONLY VALID COMMAND

  // 🚨 PayU requires DATE ONLY (NO TIME, NO ISO)
  const from = dayjs(fromDate).format("YYYY-MM-DD");
  const to = dayjs(toDate).format("YYYY-MM-DD");

  const hashString = `${key}|${command}|${from}|${to}|${salt}`;

  const hash = crypto
    .createHash("sha512")
    .update(hashString)
    .digest("hex");

  const baseURL =
    PAYU_ENV === "PROD"
      ? "https://info.payu.in"
      : "https://test.payu.in";

  const payload = {
    key,
    command,
    hash,
    var1: from,
    var2: to
  };

  const response = await axios.post(
    `${baseURL}/merchant/postservice.php?form=2`,
    payload,
    { timeout: 30000 }
  );

  console.log(response);

  return response.data;
};
const addAppointmentPaymentLog = async (payload) => {
  try {
    const log = await PaymentLog.create(payload);
    return log;
  } catch (error) {
    console.error(`Payment log failed: ${error.message}`);
  }
};

module.exports = {
  initiatePayment,
  verifyPayment,
  generateTransactionId,
  createPayment,
  getPayUTransactions,
  addAppointmentPaymentLog
};
