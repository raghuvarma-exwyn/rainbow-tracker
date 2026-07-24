'use strict';

const { Op, fn, col, where } = require('sequelize');
const httpClient = require('../utils/httpClient'); // adjust path if needed
const {
  patients : Patient,
  appointments : Appointment,
  appointment_status_history: AppointmentStatusHistory,
  doctors : Doctor
} = require('../models');
const { HIS_URL, IMG_URL } = require('../config/config');
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");
const { generateJitsiRoomId, encrypt } = require('../utils/utils');

dayjs.extend(utc);
dayjs.extend(timezone);

const IST_TZ = "Asia/Kolkata";
/* -------------------------------------------------------------------------- */
/*                               PATIENT HELPER                               */
/* -------------------------------------------------------------------------- */

/**
 * Ensure patient exists locally.
 * If not, fetch from HIS and create.
 */
const ensurePatientExists = async (mrn) => {
  if (!mrn) return null;

  let patient = await Patient.findOne({ where: { mrn },attributes: ["id", "mrn", "first_name", "last_name","user_id", "mobile_no"], });
  if (patient) return patient;

  const payload = { mrn };
  const response = await httpClient.post(
    `${HIS_URL}/GetPortalPatientData`,
    payload
  );

  const hisPatient = response.data?.[0];
  if (!hisPatient) return null;

  const patientPayload = {
    PatientUID: hisPatient.PatientUID || '',
    mrn: hisPatient.PatientID || '',
    title: hisPatient.Title || '',
    first_name: hisPatient.PatientName?.split(' ')[0] || '',
    middle_name: hisPatient.PatientName?.split(' ')[1] || '',
    last_name: hisPatient.PatientName?.split(' ').slice(2).join(' ') || '',
    gender: hisPatient.Sex || '',
    dob: hisPatient.DateOfBirth || new Date(),
    phone_no: hisPatient.PhoneNumber || '',
    mobile_no: hisPatient.MobileNumber || '',
    email_id: hisPatient.EmailAddress || '',
    blood_group: hisPatient.BloodGroup || '',
    status: 1,
    createdby: 'system',
    isDeleted: 0
  };

  return await Patient.create(patientPayload);
};

/* -------------------------------------------------------------------------- */
/*                   CREATE OR UPDATE APPOINTMENT (SAFE)                      */
/* -------------------------------------------------------------------------- */

const createOrUpdateAppointment = async (payload, transaction) => {
  let appointment = await Appointment.findOne({
    where: { his_booking_id: payload.his_booking_id },
    transaction,
    lock: transaction?.LOCK.UPDATE
  });

  // 🆕 CREATE
  if (!appointment) {
    appointment = await Appointment.create(payload, { transaction });

    await AppointmentStatusHistory.create(
      {
        appointment_id: appointment.id,
        status: payload.status,
        comments: payload.comments || "",
        createdby: payload.createdby || "system"
      },
      { transaction }
    );

    return appointment;
  }

  // 🔁 UPDATE
  const statusChanged = (appointment.status || "").toLowerCase() !== (payload.status || "").toLowerCase();
  const payloadd = {
    status : payload.status
  }

  await appointment.update(payloadd, { transaction });

  if (statusChanged) {
    await AppointmentStatusHistory.create(
      {
        appointment_id: appointment.id,
        status: payload.status,
        comments: payload.comments || "",
        createdby: payload.createdby || "system"
      },
      { transaction }
    );
  }

  return appointment;
};

/* -------------------------------------------------------------------------- */
/*                  ENSURE APPOINTMENT EXISTS (API USE)                       */
/* -------------------------------------------------------------------------- */

const ensureAppointmentExists = async (item, sequelize, source = "HIS") => {
  if (!item?.BookingUID) return null;

  const start = item.SlotStartDttm
    ? dayjs(item.SlotStartDttm).tz(IST_TZ)
    : dayjs(`${item.AppointmentDate} ${item.AppointmentTime}`).tz(IST_TZ);

  return await sequelize.transaction(async (t) => {
    const payload = {
      his_booking_id: item.BookingUID,
      careprovider_code: item.CareProviderCode,
      mrn: item.PatientID,
      date: start.format("YYYY-MM-DD"),
      time: start.format("hh:mm A"),
      status: item.BookingStatus || "Booked",
      consultation_type: item.AppointmentType || "Physical",

      transaction_id: null,
      price: "0",

      room_id:
        item.AppointmentType === "Video"
          ? encrypt(
              generateJitsiRoomId(
                item.AppointmentNo,
                item.PatientID,
                item.CareProviderCode
              )
            )
          : null,

      payment_type: item.PaymentMode || source,
      payment_status: "NA",
      reference_number: null,
      comments: item.Comments || source,
      payu_response: null,
      request_body: JSON.stringify(item),

      createdby: source,
      updatedby: source
    };

    return await createOrUpdateAppointment(payload, t);
  });
};


/* -------------------------------------------------------------------------- */
/*                               EXPORTS                                      */
/* -------------------------------------------------------------------------- */

module.exports = {
  ensurePatientExists,
  ensureAppointmentExists
};
