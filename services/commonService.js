const httpClient = require('../utils/httpClient');
const axios = require("axios");
const { HIS_URL, HIS_IMG_URL, IMG_URL } = require('../config/config');
const { categories: Category, specialities: Speciality, regions: Region, branches: Branch, organisations: Organisation, fcm_tokens: FcmToken, doctors: Doctor, doctor_categories: DoctorCategory, doctor_specialities: DoctorSpeciality, doctor_branch_speciality_fees: DoctorBranchSpecialityFees, doctor_branches: DoctorBranch, notifications: Notification, video_call_logs: VideoCallLog, Sequelize } = require('../models');
const AppointmentChat = require('..//models').appointment_chats;
const { Op, fn, col, where } = require('sequelize');
const Appointment = require('../models').appointments;
const Patient = require('../models').patients;
const Slider = require('../models').sliders;
const Banner = require('../models').banners;
const PatientSpeciality = require('../models').patient_specialities;
const LsqLeads = require('../models').lsq_leads;
const { decrypt } = require("../utils/utils"); // your file
const moment = require('moment-timezone');
// SDK ENV → DB ENV
const PAYU_DB_ENV_MAP = {
  TEST: "sandbox",
  PROD: "live"
};
// ================= GET ALL SLIDERS =================
exports.getSliders = async () => {
  try {
    const sliders = await Slider.findAll({
      attributes: [
        'id',
        'coe_id',
        'title',
        'sub_title',
        'mobile_image',
        'desktop_image',
        'status',
        'createdAt',
      ],
      where: {
        status: 1,
        isDeleted: 0
      },
      order: [['createdAt', 'DESC']],
    });

    return sliders;
  } catch (error) {
    console.error('Error fetching sliders:', error.message);
    throw error;
  }
};

exports.getBanners = async () => {
  try {
    const banners = await Banner.findAll({
      attributes: [
        'id',
        'title',
        'sub_title',
        'mobile_image',
        'desktop_image',
        'status',
        'createdAt',
      ],
      where: {
        status: 1,
        isDeleted: 0
      },
      order: [['createdAt', 'DESC']],
    });

    return banners;
  } catch (error) {
    console.error('Error fetching banners:', error.message);
    throw error;
  }
};

exports.getCategories = async () => {
  return await Category.findAll({ where: { isDeleted: 0 } });
  // const response = await httpClient.get(`${CMS_URL}/v1/getAllCoes`);
  // return response.data;
};

exports.getSpecialities = async (coe_id, mrn) => {
  const whereClause = {};
  whereClause.isDeleted = 0;
  if(coe_id){
    whereClause.coe_id = coe_id;
  }
  
  // 🔍 Base query options
  const queryOptions = {
    where: whereClause,
    include: [
      {
        model: Category,
        as: 'category',
        attributes: ['coe_id', 'name'],
      },
    ],
    order: [['order_number', 'ASC']],
    raw: true,
    nest: true,
  };
  const specialities = await Speciality.findAll(queryOptions);
  // 🧠 Optional: Post-process image paths (your existing logic)
  const updated = specialities.map((s) => {
    const iconPath = s.icon_image;
    if (!iconPath) {
      s.icon_image = null;
      return s;
    }

    if (iconPath.startsWith('speciality/icon_images/')) {
      s.icon_image = `${HIS_IMG_URL}${iconPath}`;
    } else if (iconPath.startsWith('uploads/specialities/')) {
      s.icon_image = `${IMG_URL}${iconPath}`;
    } else {
      s.icon_image = `${HIS_IMG_URL}${iconPath}`;
    }

    return s;
  });

  return updated;
};



exports.getRegions = async () => {
  return await Region.findAll({ where: { isDeleted: 0 }, include: [{ model: Branch, as: 'branches' }] });
  // const response = await httpClient.get(`${CMS_URL}/v1/getRegions`);
  // return response.data;
};

exports.getBranches = async (id) => {
  if (id) {
    return await Branch.findAll({ where: { region_id: id, isDeleted: 0 }, include: [{ model: Region, as: 'region', attributes: ['region_id', 'name'] }, { model: Organisation, as: 'organisation', attributes: ['code', 'organisationid', 'city', 'name'] }] });
  } else {
    return await Branch.findAll({ where: { isDeleted: 0 }, include: [{ model: Region, as: 'region', attributes: ['region_id', 'name'] }, { model: Organisation, as: 'organisation', attributes: ['code', 'organisationid', 'city', 'name'] }] });
  }

  // const response = await httpClient.get(`${CMS_URL}/v1/getBranchesByRegionId/`+id);
  // return response.data;
};

exports.getOrganisations = async (payload) => {
  const response = await httpClient.post(`${HIS_URL}/GetOrganisation`, payload);
  return response.data;
};

exports.getPatientVisits = async (payload) => {
  const response = await httpClient.post(`${HIS_URL}/GetPatientVisit`, payload);
  return response.data;
};

exports.getFamilyDetails = async (payload) => {
  const response = await httpClient.post(`${HIS_URL}/GetFamilyDetails`, payload);
  return response.data;
};
exports.getConsultationFee = async (payload) => {
  // ✅ Always fetch HIS response
  const response = await httpClient.post(
    `${HIS_URL}/getautochargecodes`,
    payload
  );

  const hisData = response.data;

  // ✅ Check doctor custom fee setting
  const doctor = await Doctor.findOne({
    where: {
      new_doctor_UID: payload.DoctorId,
      isDeleted: 0
    }
  });

  // ✅ If custom fee is not required → return HIS response
  if (!doctor?.isCustomFeeRequired) {
    return {
      ...hisData,
      source: "HIS_API"
    };
  }
  // ✅ Fetch custom consultation fee
  const fee = await DoctorBranchSpecialityFees.findOne({
    where: {
      doctor_id: doctor.id,
      organisation_uid: payload.OrganisationUID,
      orgcode: payload.orgcode,
      speciality_id: payload.specialityId,
      status: 1
    }
  });

  // ✅ If no custom fee record found → return HIS response
  if (!fee) {
    return {
      ...hisData,
      source: "HIS_API"
    };
  }
  // ✅ Get consultation fee based on appointment type
  const customConsultationFee = payload.appointmentType === "Video" ? Number(fee.video_consultation_fee > 0 ? fee.video_consultation_fee : hisData?.ConsultationFee) : Number(fee.physical_consultation_fee > 0 ? fee.physical_consultation_fee : hisData?.ConsultationFee);
  const registrationFee = Number(hisData?.RegistrationFee || 0);

  // ✅ Return response with overridden consultation fee
  return {
    ...hisData,
    ConsultationFee: customConsultationFee,
    // Keep HIS registration fee
    RegistrationFee: registrationFee,
    TotalAmount: customConsultationFee + registrationFee,
    source: "CUSTOM_DB"
  };
};
exports.sendPushNotification = async (payload) => {
  const response = await httpClient.post(`${HIS_URL}/getautochargecodes`, payload);
  return response.data;
};
exports.addVideoCallLog = async (payload) => {
  try {
    const { booking_uid, user_type, joining_id, name, platform, start_time, end_time } = payload;
    const newLog = await VideoCallLog.create({
      booking_uid: booking_uid,
      user_type: user_type,
      joining_id: joining_id,
      name: name,
      platform: platform,
      createdby: ''
    });

    return {
      data: newLog,
      message: 'Log added successfully',
      success: true,
      status: 200,
    };
  } catch (error) {
    console.error('Error adding log', error);
    return {
      data: [],
      message: 'Failed to add log',
      success: false,
      status: 500,
    };
  }
};
exports.updateVideoCallLog = async (payload) => {
  try {
    const end_time = moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");
    let updated;
    if (payload?.joining_id) {
      updated = await VideoCallLog.update(
        { end_time: end_time },
        { where: { joining_id: payload.joining_id } }
      );
    }
    if (payload?.booking_uid) {
      updated = await VideoCallLog.update(
        { end_time: end_time },
        { where: { booking_uid: payload.booking_uid, end_time: null } }
      );
    }


    return {
      data: updated,
      message: 'End time updated successfully',
      success: true,
      status: 200,
    };
  } catch (error) {
    console.error('Error updating end time', error);
    return {
      data: [],
      message: 'Failed to update end time',
      success: false,
      status: 500,
    };
  }
};
exports.userStatistics = async (payload) => {
  try {
    const { id, role } = payload;

    // 🔹 Common: Notification count (for all roles)
    const notificationCount = await Notification.count({
      where: { user_id: id, user_type: role, isRead: false, isDeleted: 0 },
    });

    let statistics = [
      { label: 'Notification Count', key: 'notificationCount', value: notificationCount },
    ];

    // 🔹 Role-based statistics
    switch (role) {
      case 'patient': {
        //const wallet = await Wallet.findOne({ where: { user_id: id } });
        // const appointmentCount = await Appointment.count({ where: { patient_id: id } });

        // statistics.push(
        //   { label: 'Wallet Balance', key: 'walletBalance', value: wallet?.balance || 0 },
        //   { label: 'Total Appointments', key: 'appointmentCount', value: appointmentCount }
        // );
        break;
      }

      case 'doctor': {
        // const totalPatients = await Appointment.count({ where: { doctor_id: id, isDeleted: false } });
        // const upcomingAppointments = await Appointment.count({
        //   where: { doctor_id: id, status: 'Scheduled', isDeleted: false },
        // });

        // statistics.push(
        //   { label: 'Total Patients', key: 'totalPatients', value: totalPatients },
        //   { label: 'Upcoming Appointments', key: 'upcomingAppointments', value: upcomingAppointments }
        // );
        break;
      }

      default:
        // Unknown role fallback
        break;
    }

    return {
      data: statistics,
      message: 'Statistics fetched successfully',
      success: true,
      status: 200,
    };
  } catch (error) {
    console.error('Error fetching user statistics:', error);
    return {
      data: [],
      message: 'Failed to fetch user statistics',
      success: false,
      status: 500,
    };
  }
};

exports.patientDashboardByMRN = async (mrn) => {
  try {
    if (!mrn) {
      return {
        data: {},
        message: 'MRN is required',
        success: false,
        status: 400
      };
    }

    /* ================= COUNTS ================= */
    const [
      totalAppointments,
      upcomingAppointments,
      videoCalls,
      physicalVisits
    ] = await Promise.all([
      // Total booked appointments
      Appointment.count({
        where: {
          mrn,
          [Op.and]: [
            where(fn("LOWER", col("status")), "booked")
          ]
        }
      }),

      // Future booked appointments
      Appointment.count({
        where: {
          mrn,
          date: {
            [Op.gte]: new Date()
          },
          [Op.and]: [
            where(fn("LOWER", col("status")), "booked")
          ]
        }
      }),

      // Video booked appointments
      Appointment.count({
        where: {
          mrn,
          consultation_type: "Video",
          [Op.and]: [
            where(fn("LOWER", col("status")), "booked")
          ]
        }
      }),

      // Physical booked appointments
      Appointment.count({
        where: {
          mrn,
          consultation_type: "Physical",
          [Op.and]: [
            where(fn("LOWER", col("status")), "booked")
          ]
        }
      })
    ]);



    /* ================= LAST 5 DOCTORS ================= */
    const lastFiveDoctorsRaw = await Appointment.findAll({
      where: { mrn },
      attributes: [],
      include: [
        {
          model: Doctor,
          as: 'doctor',
          attributes: ['id', 'name', 'designation', 'small_image']
        }
      ],
      group: ['doctor.id'],
      order: [[Sequelize.fn('MAX', Sequelize.col('appointments.date')), 'DESC']],
      limit: 5,
      raw: true,
      nest: true
    });

    const lastFiveDoctors = lastFiveDoctorsRaw.map(d => ({
      id: d.doctor.id,
      name: d.doctor.name,
      designation: d.doctor.designation,
      small_image: d.doctor.small_image
    }));

    /* ================= LATEST REPORTS ================= */
    const latestReportsRaw = await Appointment.findAll({
      where: {
        mrn,
        prescription_file: { [Op.ne]: null }
      },
      attributes: ['prescription_file', 'date'],
      order: [['date', 'DESC']],
      limit: 5
    });
    const latestReports = latestReportsRaw.map(d => ({
      name: "Prescription",
      date: d.date,
      prescription_file: d.prescription_file
    }));

    /* ================= RECENT APPOINTMENTS ================= */
    const recentAppointments = await Appointment.findAll({
      where: { mrn, status: 'Booked' },
      attributes: ['id', 'date', 'consultation_type', 'price', 'status'],
      include: [
        {
          model: Doctor,
          as: 'doctor',
          attributes: ['name', 'designation']
        }
      ],
      order: [['date', 'DESC']],
      limit: 5
    });
    /* ================= FINAL RESPONSE ================= */
    return {
      data: {
        counts: {
          totalAppointments,
          upcomingAppointments,
          videoCalls,
          physicalVisits
        },
        lastFiveDoctors,
        latestReports,
        recentAppointments
      },
      message: 'Patient dashboard data fetched successfully',
      success: true,
      status: 200
    };

  } catch (error) {
    console.error('Patient dashboard service error:', error);

    return {
      data: {},
      message: 'Failed to fetch patient dashboard data',
      success: false,
      status: 500
    };
  }
};
exports.updateAppointmentChatStatus = async (payload) => {
  const updateChat = await AppointmentChat.update(
    { isRead: true },
    {
      where: {
        booking_id: payload.BookingID,
        [Op.and]: [
          where(fn('LOWER', col('sender')), { [Op.eq]: payload.from.toLowerCase() })
        ], // not sent by the current user
        isDeleted: 0,
        isRead: false
      }
    }
  );
  return updateChat;
};
exports.addNotification = async (user_id, user_type, title, message) => {
  try {
    const newNotification = await Notification.create({
      user_id: user_id,
      user_type: user_type,
      title: title,
      message: message || '',
      status: 1,
      createdby: ''
    });

    return newNotification;
  } catch (error) {
    console.error("Error creating global setting:", error.message);
    throw error;
  }
};
exports.getPayuCredentials = async (
  branchId,
  sdkEnv = "TEST",
  type = "domestic"
) => {
  const branch = await Branch.findOne({
    where: { branch_id: branchId },
    attributes: ["id", "name", "payu_config"]
  });

  if (!branch) throw new Error("Branch not found");

  const safeSdkEnv = sdkEnv === "PROD" ? "PROD" : "TEST";
  const dbEnv = PAYU_DB_ENV_MAP[safeSdkEnv];

  const key = branch.payu_config?.[type]?.[dbEnv]?.key;
  const salt = branch.payu_config?.[type]?.[dbEnv]?.salt;

  if (!key || !salt) {
    throw new Error(
      `PayU creds missing: branch=${branchId}, type=${type}, env=${dbEnv}`
    );
  }

  return {
    key,
    salt,
    sdk_env: safeSdkEnv
  };
};
exports.verifyVideoRoom = async (payload) => {
  try {
    const { roomId, role } = payload;

    /* =====================
       VALIDATION
    ===================== */
    if (!roomId) {
      throw { status: 400, message: "roomId is required" };
    }

    let decrypted;
    try {
      decrypted = decrypt(roomId);
    } catch {
      throw { status: 401, message: "Invalid or tampered meeting link" };
    }

    // HIS12345_MRN001_DR987_54321
    const [hisBookingId, mrn, doctorCode] = decrypted.split("_");

    if (!hisBookingId || !mrn || !doctorCode) {
      throw { status: 401, message: "Invalid meeting payload" };
    }
    //return decrypted;
    /* =====================
       FETCH APPOINTMENT
    ===================== */
    const appointment = await Appointment.findOne({
      where: {
        his_booking_id: hisBookingId,
        consultation_type: "Video"
      },
      include: [
        { model: Patient, as: "patient" }
      ]
    });

    if (!appointment) {
      throw { status: 404, message: "Appointment not found" };
    }

    if (role === "patient" && !appointment.patient) {
      throw { status: 403, message: "Patient not allowed" };
    }

    if (role === "doctor" && appointment.careprovider_code !== doctorCode) {
      throw { status: 403, message: "Doctor not allowed" };
    }

    return {
      appointment_id: appointment.id,
      roomName: decrypted,                    // 🔓 actual Jitsi room
      bookingUid: appointment.his_booking_id,
      displayName:
        role === "doctor"
          ? appointment.doctor_name || "Doctor"
          : appointment.patient.first_name,
      email:
        role === "doctor"
          ? "doctor@hospital.com"
          : appointment.patient.email || "",
      role
    };

  } catch (err) {
    console.error("verifyVideoRoom error:", err);
    throw err;
  }
};

exports.saveFcmToken = async ({ user_id, role, token, device_id, device_type }) => {
  try {
    await FcmToken.upsert({
      user_id,
      role,
      fcm_token: token,
      device_id,
      device_type
    });

    return { success: true };
  } catch (err) {
    console.error(err);
    return { success: false };
  }
};
exports.getTokens = async (user_id, role) => {
  const tokens = await FcmToken.findAll({
    where: { user_id: String(user_id), role },
    attributes: ['fcm_token']
  });

  return tokens.map(t => t.fcm_token);
};
exports.slotsEnquiry = async (payload) => {

  // Save request payload before API call
  const lead = await LsqLeads.create({
    email: payload?.LeadDetails?.find(x => x.Attribute === "EmailAddress")?.Value,
    patient_name: payload?.LeadDetails?.find(x => x.Attribute === "FirstName")?.Value,
    phone: payload?.LeadDetails?.find(x => x.Attribute === "Phone")?.Value,
    activity_note: payload?.Activity?.ActivityNote,
    message_query: payload?.Activity?.Fields?.find(
      x => x.SchemaName === "mx_Custom_1"
    )?.Value,
    appointment_id: payload?.Activity?.Fields?.find(
      x => x.SchemaName === "mx_Custom_10"
    )?.Value,
    appointment_date_time: payload?.Activity?.Fields?.find(
      x => x.SchemaName === "mx_Custom_2"
    )?.Value,

    appointment_type: payload?.Activity?.Fields?.find(
      x => x.SchemaName === "mx_Custom_3"
    )?.Value,

    city: `${payload?.Activity?.Fields?.find(
      x => x.SchemaName === "mx_Custom_8"
    )?.Value || ""
      }-${payload?.Activity?.Fields?.find(
        x => x.SchemaName === "mx_Custom_9"
      )?.Value || ""
      }`,

    speciality: payload?.Activity?.Fields?.find(
      x => x.SchemaName === "mx_Custom_4"
    )?.Value,

    careprovider_name: payload?.Activity?.Fields?.find(
      x => x.SchemaName === "mx_Custom_5"
    )?.Value,

    careprovider_code: payload?.Activity?.Fields?.find(
      x => x.SchemaName === "mx_Custom_6"
    )?.Value,

    device_type: payload?.Activity?.Fields?.find(
      x => x.SchemaName === "mx_Custom_7"
    )?.Value || "Mobile",

    lead_status: "PENDING",
    lead_response: payload,
    payload: payload,

  });

  // mx_Custom_8
  const custom8 = payload?.Activity?.Fields?.find(
    x => x.SchemaName === "mx_Custom_8"
  );
  
  if (
    !custom8 || 
    custom8?.Value === undefined || custom8?.value === 'undefined',
    custom8?.Value === null ||
    custom8?.Value.toString().trim() === ""
  ) {
    if (custom8) {
      custom8.Value = "";
    } else {
      payload.Activity.Fields.push({
        SchemaName: "mx_Custom_8",
        Value: ""
      });
    }
  }

  try {

    const response = await axios.post(
      process.env.LEAD_SQUARE_URL,
      payload,
      {
        headers: {
          "x-LSQ-AccessKey":
            process.env.LEAD_SQUARE_ACCESS_KEY,
          "x-LSQ-SecretKey":
            process.env.LEAD_SQUARE_SECRET_KEY,
          "Content-Type": "application/json"
        }
      }
    );

    // Update success response
    await lead.update({
      lead_status: "SUCCESS",
      lead_response: response.data
    });

    return response.data;

  } catch (error) {

    // Update failed response
    await lead.update({
      lead_status: "FAILED",
      lead_response: error.response?.data || {
        message: error.message
      }
    });

    //throw error;
  }
};
