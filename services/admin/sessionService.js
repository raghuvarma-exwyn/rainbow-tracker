const dayjs = require("dayjs");
const crypto = require("crypto");
const { sequelize, doctor_sessions, doctor_session_slots, doctors, branches, appointments } = require("../../models");
const { Op, fn, col, literal } = require('sequelize');
const { generateSessionDefinitionUID } = require("../../utils/utils")
const httpClient = require('../../utils/httpClient');
const { HIS_URL, CMS_URL, STG_URL } = require('../../config/config');
const Patient = require('../../models').patients;
const Doctor = require('../../models').doctors;
const Branch = require('../../models').branches;
const Region = require('../../models').regions;
const Category = require('../../models').categories;
const Speciality = require('../../models').specialities;

const parseDateTime = (value) => {
  if (!value) return null;

  // ✅ Try native first
  let d = new Date(value);
  if (!isNaN(d)) return d;

  // ✅ Handle formats manually
  const parts = value.trim().split(" ");

  // Case 1: only time like "24:00"
  if (parts.length === 1 && value.includes(":")) {
    let [hours, minutes] = value.split(":").map(Number);

    const dateObj = new Date(); // today fallback

    if (hours === 24) {
      dateObj.setDate(dateObj.getDate() + 1);
      dateObj.setHours(0, minutes, 0, 0);
    } else {
      dateObj.setHours(hours, minutes, 0, 0);
    }

    return dateObj;
  }

  // Case 2: "DD-MM-YYYY HH:mm"
  if (parts.length === 2) {
    const [datePart, timePart] = parts;
    let [day, month, year] = datePart.split("-");
    let [hours, minutes] = timePart.split(":").map(Number);

    let dateObj = new Date(`${year}-${month}-${day}T00:00`);

    if (hours === 24) {
      dateObj.setDate(dateObj.getDate() + 1);
      dateObj.setHours(0, minutes, 0, 0);
    } else {
      dateObj.setHours(hours, minutes, 0, 0);
    }

    return dateObj;
  }

  return null;
};
module.exports = {
  async getDoctorHISTimings(payload) {
    const datePayload = {
      CareproviderCode: payload.CareproviderCode,
      OrganisationUID: payload.OrganisationUID,
      AppointmentType: payload.AppointmentType,
      noofdays: "300"
    };

    // 👉 Get sessions
    const dateResponse = await httpClient.post(
      `${HIS_URL}/GetSessionsByDoctor`,
      datePayload
    );

    const sessions = dateResponse.data || [];
    const apiDate = payload.AppointmentDate;

    // 👉 Normalize date (important)
    const normalizeDate = (date) =>
      new Date(date).toISOString().split("T")[0];

    // 👉 Find session for selected date
    const isAvailable = sessions.find(
      (item) =>
        normalizeDate(item.SessionDate) === normalizeDate(apiDate)
    );

    if (!isAvailable) {
      return {
        sessionMin: null,
        sessionMax: null,
        minBooked: null,
        maxBooked: null,
        slots: []
      };
    }

    // 👉 Prepare payloads
    const videoSlotsPayload = {
      SessionDefinitionUID: isAvailable.SessionDefinitionUID1,
      AppointmentDate: payload.AppointmentDate,
      OrganisationUID: payload.OrganisationUID,
      AppointmentType: "Video"
    };

    const physicalSlotsPayload = {
      SessionDefinitionUID: isAvailable.SessionDefinitionUID1,
      AppointmentDate: payload.AppointmentDate,
      OrganisationUID: payload.OrganisationUID,
      AppointmentType: "Physical"
    };

    // 👉 Fetch both in parallel (faster 🚀)
    const [presponse, vresponse] = await Promise.all([
      httpClient.post(`${HIS_URL}/GetSlotsBySession`, physicalSlotsPayload),
      httpClient.post(`${HIS_URL}/GetSlotsBySession`, videoSlotsPayload)
    ]);

    const physicalSlots = presponse.data || [];
    const videoSlots = vresponse.data || [];

    // 👉 Merge slots
    const slotsResponse = [...physicalSlots, ...videoSlots];

    // 👉 Format time helper

    // ============================================================
    // ✅ 1. SESSION RANGE (for creating new slots)
    // ============================================================
    // 👉 SESSION RANGE
    const sessionStart = parseDateTime(isAvailable.SessionStartDttm);
    const sessionEnd = parseDateTime(isAvailable.SessionEndDttm);

    const selectedDate = new Date(payload.AppointmentDate);

    // clone end
    let adjustedEnd = new Date(sessionEnd);

    // 👉 if session goes to next day (midnight case)
    if (
      adjustedEnd.getDate() !== selectedDate.getDate() ||
      adjustedEnd.getMonth() !== selectedDate.getMonth() ||
      adjustedEnd.getFullYear() !== selectedDate.getFullYear()
    ) {
      // set to end of selected day → 23:59
      adjustedEnd = new Date(selectedDate);
      adjustedEnd.setHours(23, 59, 0, 0);
    }
    // 👉 EXISTING SLOTS RANGE
    let minBooked = null;
    let maxBooked = null;

    if (slotsResponse.length > 0) {
      minBooked = new Date(
        Math.min(...slotsResponse.map(d => new Date(d.SessionStartDttm)))
      );

      maxBooked = new Date(
        Math.max(...slotsResponse.map(d => new Date(d.SessionEndDttm)))
      );
    }

    // ============================================================
    // ✅ NEW SLOT CREATION WINDOW
    // ============================================================

    // 👉 if slots exist → start AFTER last booking
    const effectiveStart = maxBooked ? maxBooked : sessionStart;

    // 👉 always end at session end
    const effectiveEnd = adjustedEnd;

    // ============================================================
    // ✅ FORMAT
    // ============================================================
    const formatTimeIST = (date, isEnd = false) => {
      if (!date) return null;

      const hours = date.getHours();
      const minutes = date.getMinutes();

      // ✅ Convert midnight (next day) → 23:59
      // if (isEnd && hours === 0 && minutes === 0) {
      //   return "23:59";
      // }
      console.log(date);
      // 👉 return 12-hour format for UI
      return date.toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      });
    };

    return {
      sessionMin: formatTimeIST(effectiveStart),
      sessionMax: formatTimeIST(effectiveEnd),
      minBooked: minBooked ? formatTimeIST(minBooked) : null,
      maxBooked: maxBooked ? formatTimeIST(maxBooked) : null,
    };
  },
  async createDoctorSessionWithSlots(payload) {
    const {
      doctor_id,
      date,
      start_time,
      end_time,
      time_interval,
      organisation_uid,
      org_code,
      appointment_type
    } = payload;

    const transaction = await sequelize.transaction();

    try {

      /* ==============================
         1️⃣ Validate Doctor
      ============================== */

      const doctor = await doctors.findOne({
        where: { new_doctor_UID: doctor_id }
      });

      if (!doctor) {
        throw new Error("Doctor not found");
      }

      if (!doctor.available_time) {
        throw new Error("Doctor available time not configured");
      }

      /* ==============================
         2️⃣ Validate Date & Time
      ============================== */

      const startDateTime = dayjs(`${date} ${start_time}`);
      const endDateTime = dayjs(`${date} ${end_time}`);

      if (!startDateTime.isValid() || !endDateTime.isValid()) {
        throw new Error("Invalid date or time format");
      }

      if (!startDateTime.isBefore(endDateTime)) {
        throw new Error("Start time must be before end time");
      }

      if (!time_interval || time_interval <= 0) {
        throw new Error("Invalid time interval");
      }

      /* ==============================
         2️⃣.1 Parse Doctor Available Time
         Example: "MON-SAT 09:00 A.M - 06:30"
      ============================== */

      const availableTime = doctor.available_time;

      // Extract only time part
      const timePart = availableTime.split(" ").slice(1).join(" ");
      let [startStr, endStr] = timePart.split(" - ");

      // Normalize to 24hr manually
      const convertTo24 = (time) => {
        time = time.replace("A.M", "AM").replace("P.M", "PM").trim();

        // If AM/PM exists → parse properly
        if (time.includes("AM") || time.includes("PM")) {
          return dayjs(time, "hh:mm A").format("HH:mm");
        }

        // If no AM/PM → assume PM for end time (common case)
        return dayjs(time, "HH:mm").format("HH:mm");
      };

      const availableStartTime24 = convertTo24(startStr);
      const availableEndTime24 = convertTo24(endStr);

      // Convert input times also to 24hr
      const startTime24 = dayjs(start_time, ["HH:mm", "hh:mm A"]).format("HH:mm");
      const endTime24 = dayjs(end_time, ["HH:mm", "hh:mm A"]).format("HH:mm");

      console.log({ startTime24, endTime24, availableStartTime24, availableEndTime24 });

      /* ==============================
        2️⃣.2 STRICT: Allow ONLY outside
      ============================== */

      // Overlap condition (string compare works in HH:mm)
      const isOverlapping =
        startTime24 < availableEndTime24 &&
        endTime24 > availableStartTime24;

      if (isOverlapping) {
        throw new Error(
          `Session must be completely outside doctor's available time (${availableStartTime24} - ${availableEndTime24})`
        );
      }

      /* ==============================
         3️⃣ Overlapping Session Check
      ============================== */

      const overlappingSession = await doctor_sessions.findOne({
        where: {
          doctor_id,
          session_date: date,
          isDeleted: 0,
          is_active: true,
          [Op.and]: [
            sequelize.literal(`
            (
              (split_part(slot_time1, ' - ', 1)::time < '${end_time}'::time)
              AND
              (split_part(slot_time1, ' - ', 2)::time > '${start_time}'::time)
            )
          `)
          ]
        }
      });

      if (overlappingSession) {
        throw new Error("Session time overlaps with existing session");
      }

      /* ==============================
         4️⃣ Generate SessionDefinitionUID
      ============================== */

      const session_definition_uid = generateSessionDefinitionUID({
        doctor_id,
        date,
        org_code
      });

      /* ==============================
         5️⃣ Create Session
      ============================== */

      const docSession = await doctor_sessions.create({
        session_definition_uid,
        doctor_id,
        organisation_uid,
        appointment_type,
        clinic_code: "CUSTOM-SESSION",
        clinic_name: "CUSTOM-SESSION",
        dep_code: org_code,
        session_date: date,
        slot_time1: `${start_time} - ${end_time}`,
        session_name1: doctor.name,
        organisation_name1: "Rainbow Hospital",
        org_code1: org_code,
        weekday: dayjs(date).format("dddd"),
        apmtypuid: appointment_type === "Video" ? 2 : 1
      }, { transaction });

      /* ==============================
         6️⃣ Generate Slots
      ============================== */

      let current = startDateTime.clone();
      const slotsToCreate = [];

      while (current.isBefore(endDateTime)) {

        const next = current.add(time_interval, "minute");

        if (next.isAfter(endDateTime)) break;

        const slot_id =
          `D_${org_code}` +
          `_C_${doctor.doctor_id}` +
          `_A_${dayjs(date).format("YYYYMMDD0000")}` +
          `_S_${current.format("YYYYMMDDHHmm")}` +
          `_E_${next.format("YYYYMMDDHHmm")}` +
          `_SS_${session_definition_uid}`;

        slotsToCreate.push({
          session_id: docSession.id,
          session_definition_uid,
          slot_id,
          doctor_id,
          careprovider_code: doctor.new_doctor_UID,
          careprovider_name: doctor.name,
          organisation_uid,
          org_code,
          session_start_dttm: current.toDate(),
          session_end_dttm: next.toDate(),
          appointment_type,
          apmtypuid: appointment_type === "Video" ? 2 : 1,
          booking_status: "FREE"
        });

        current = next;
      }

      if (slotsToCreate.length === 0) {
        throw new Error("No slots generated. Check interval/time.");
      }

      await doctor_session_slots.bulkCreate(slotsToCreate, { transaction });

      await transaction.commit();

      return {
        session_definition_uid,
        total_slots: slotsToCreate.length
      };

    } catch (error) {

      await transaction.rollback();
      throw error;

    }
  },
  async getDoctorSessions(doctor_id) {
    const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
    const whereCondition = {
      isDeleted: 0,
      // session_date: {
      //     [Op.gte]: today
      // }
    };

    // ✅ Apply only if doctor_id is provided
    if (doctor_id) {
      whereCondition.doctor_id = doctor_id;
    }
    const sessions = await doctor_sessions.findAll({
      where: whereCondition,

      attributes: [
        "id",
        "session_definition_uid",
        "doctor_id",
        "session_date",
        "slot_time1",
        "session_name1",
        "organisation_name1",
        "weekday",
        "appointment_type"
      ],

      include: [
        {
          model: doctor_session_slots,
          as: "slots",
          where: {
            isDeleted: 0
          },
          attributes: [
            "id",
            "slot_id",
            "session_start_dttm",
            "session_end_dttm",
            "booking_status"
          ],
          include: [
            {
              model: appointments,
              as: "appointment",
              required: false, // LEFT JOIN
              attributes: [
                "id",
                "his_booking_id",
                "mrn",
                "consultation_type",
                "status"
              ],
              include: [
                {
                  model: Patient,
                  as: 'patient',
                  attributes: ['id', 'mrn', 'first_name', 'last_name', 'mobile_no'],
                  required: false
                },
                {
                  model: Branch,
                  as: 'branch',
                  attributes: ['id', 'name',],
                  required: false,
                  include: [{ model: Region, as: 'region', attributes: ['region_id', 'name'] }]
                },
                {
                  model: Speciality,
                  as: 'speciality',
                  attributes: ['id', 'name',],
                  required: false,
                  include: [{ model: Category, as: 'category', attributes: ['coe_id', 'name'] }],
                },
                {
                  model: Doctor,
                  as: 'doctor',
                  attributes: ['id', 'name', 'designation', 'small_image'],
                  required: false
                }

              ]
            }
          ],
          order: [["session_start_dttm", "DESC"]]
        },
        {
          model: Doctor,
          as: 'doctor',
          attributes: ['id', 'name', 'designation', 'small_image'],
          required: false
        },
        {
          model: branches,
          as: "branch",
          attributes: [
            "name"
          ]
        }
      ],

      order: [["session_date", "ASC"]]
    });

    return sessions.map(session => {

      const slots = session.slots || [];

      return {
        ...session.toJSON(),
        total_slots: slots.length,
        free_slots: slots.filter(s => s.booking_status === "FREE").length,
        booked_slots: slots.filter(s => s.booking_status === "BOOKED").length,
        blocked_slots: slots.filter(s => s.booking_status === "BLOCK").length
      };
    });
  },
  // ================= DELETE SLOT =================
  async deleteSession(sessionId) {
    try {
      // 🔍 Step 1: Check if any slot is BOOKED
      const bookedSlot = await doctor_session_slots.findOne({
        where: {
          session_id: sessionId,
          booking_status: "BOOKED",
          isDeleted: 0
        }
      });

      // ❌ If booked slot exists → stop
      if (bookedSlot) {
        return {
          success: false,
          message: "Cannot delete session. Some slots are already booked."
        };
      }

      // ✅ Step 2: Delete all slots of this session
      await doctor_session_slots.update(
        { isDeleted: 1 },
        {
          where: { session_id: sessionId }
        }
      );

      // ✅ Step 3: Delete session
      await doctor_sessions.update(
        { isDeleted: 1 },
        {
          where: { id: sessionId }
        }
      );

      return {
        success: true,
        message: "Session and slots deleted successfully"
      };

    } catch (error) {
      console.error("Error deleting session:", error.message);
      throw error;
    }
  },
  // ================= DELETE SLOT =================
  async deleteSlot(slotId) {
    try {
      await doctor_session_slots.update(
        {
          isDeleted: 1
        },
        {
          where: { id: slotId },
        });

      return true;
    } catch (error) {
      console.error('Error deleting slot:', error.message);
      throw error;
    }
  }
};
