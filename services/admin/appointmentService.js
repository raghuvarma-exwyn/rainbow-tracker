const ExcelJS = require("exceljs");
const { Op, fn, col, where, literal } = require("sequelize");
const Appointment = require('../../models').appointments;
const AppointmentStatusHistory = require('../../models').appointment_status_history;
const AppointmentRefund = require('../../models').appointment_refunds;
const Patient = require('../../models').patients;
const Payment = require('../../models').payments;
const PaymentLog = require('../../models').payment_logs;
const User = require('../../models').users;
const Doctor = require('../../models').doctors;
const patientVital = require('../../models').patientvitals;
const Branch = require('../../models').branches;
const Region = require('../../models').regions;
const Category = require('../../models').categories;
const Speciality = require('../../models').specialities;
const dayjs = require('dayjs');

const resolvePaymentStatus = (appointment) => {
  const paymentType = appointment.payment_type;
  const appointmentStatus = appointment.status;

  const payment = appointment.payment || null;
  const logs = appointment.payment_logs || [];

  /* =========================
     1️⃣ PAY AT HOSPITAL
     ========================= */
  if (paymentType === 'PAYATHOSPITAL') {
    return {
      new_payment_status: appointment.payment_status,
      payment_failure_reason: null
    };
  }

  /* =========================
     2️⃣ PayU — Logs have highest priority
     ========================= */
  if (logs.length > 0) {
    const latestLog = logs[0]; // already ordered DESC

    // In-progress states
    if (['INITIATED', 'PROCESSING', 'TIMEOUT'].includes(latestLog.status)) {
      return {
        new_payment_status: latestLog.status,
        payment_failure_reason: null
      };
    }

    // Failure
    if (latestLog.status === 'FAILED') {
      return {
        new_payment_status: 'FAILED',
        payment_failure_reason:
          latestLog.error_message ||
          latestLog.raw_response?.error_Message ||
          'Payment failed'
      };
    }

    // Success
    if (latestLog.status === 'SUCCESS') {
      return {
        new_payment_status: 'SUCCESS',
        payment_failure_reason: null
      };
    }
  }

  /* =========================
     3️⃣ PayU — Payments table fallback
     ========================= */
  if (payment) {
    if (payment.status === 'failure') {
      return {
        new_payment_status: 'FAILED',
        payment_failure_reason:
          payment.error_message ||
          payment.payu_response?.error_Message ||
          payment.error ||
          'Payment failed'
      };
    }

    if (payment.status === 'success') {
      return {
        new_payment_status: 'SUCCESS',
        payment_failure_reason: null
      };
    }
  }

  /* =========================
     4️⃣ Default fallback
     ========================= */
  return {
    payment_status: 'PENDING',
    payment_failure_reason: null
  };
};


/* ================= GET APPOINTMENT BY ID ================= */
exports.getAppointmentById = async (appointmentId) => {
  try {
    return await Appointment.findOne({
      where: { id: appointmentId },

      include: [
        {
          model: Patient,
          as: 'patient',
          attributes: ['id', 'mrn', 'first_name', 'last_name', 'mobile_no'],
          required: false
        },
        {
          model: PaymentLog,
          as: 'payment_logs',
          required: false,
          separate: true,
          order: [['createdAt', 'DESC']]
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
        },
        {
          model: patientVital,
          as: 'vitals',
          attributes: [
            'height',
            'weight',
            'blood_pressure_systolic',
            'blood_pressure_diastolic'
          ],
          required: false
        },
        {
          model: AppointmentRefund,
          as: 'appointment_refunds',
          required: false
        },
        {
          model: AppointmentStatusHistory,
          as: 'appointment_satus_history',
          attributes: ['status', 'createdAt'],
          separate: true,
          order: [['createdAt', 'DESC']]
        },

        // 💰 PAYMENT
        {
          model: Payment,
          as: 'payment',
          required: false,
          attributes: [
            'txnid',
            'amount',
            'status',
            'phone',
            'email',
            'bank_ref_num',
            'source'
          ],
          include: [
            {
              model: PaymentLog,
              as: 'payment_logs',
              required: false,
              separate: true,
              order: [['createdAt', 'DESC']]
            }
          ]
        }
      ]
    });
  } catch (error) {
    console.error('Error fetching appointment by id:', error.message);
    throw error;
  }
};
exports.getAppointments = async (filters) => {

  const {
    startDate,
    endDate,
    contact,
    regionId,
    branchId,
    doctorId,
    patientName,
    mrn,
    bookingUID,
    bookingStatus,
    paymentStatus,
    appointmentType,
    source,
    page = 1,
    pageSize = 10
  } = filters;

  const whereClause = {};
  const patientWhere = {};
  const doctorWhere = {};
  const branchWhere = {};
  const regionWhere = {};
  /* =========================
     BASIC FILTERS
  ========================= */

  whereClause.createdby = 'mobile_app';

  if (bookingUID) {
    whereClause.his_booking_id = { [Op.iLike]: `%${bookingUID}%` };
  }
  if (source) {
    whereClause.source = source;
  }
  if (mrn) {
    whereClause.mrn = { [Op.iLike]: `%${mrn}%` };
  }
  if (branchId) {
    whereClause.branch_id = branchId;
  }
  if (!branchId && regionId) {
    regionWhere.region_id = regionId;
  }
  if (startDate && endDate) {
    whereClause.date = { [Op.between]: [startDate, endDate] };
  } else if (startDate) {
    whereClause.date = { [Op.gte]: startDate };
  } else if (endDate) {
    whereClause.date = { [Op.lte]: endDate };
  }

  if (appointmentType) {
    whereClause[Op.and] = [
      where(
        fn("LOWER", col("appointments.consultation_type")),
        appointmentType.toLowerCase()
      )
    ];
  }
  if (paymentStatus) {
    // 🔹 Scenario 1: user selected payment status
    whereClause.payment_status = {
      [Op.iLike]: paymentStatus.toLowerCase()
    };
  } else {
    // 🔹 Scenario 2: default behavior
    // whereClause.payment_status = {
    //   [Op.or]: [
    //     { [Op.iLike]: 'success' },
    //     { [Op.iLike]: 'payathospital' }
    //   ]
    // };
  }
  if (bookingStatus) {
    // 🔹 Scenario 1: user selected booking status
    whereClause.status = {
      [Op.iLike]: bookingStatus.toLowerCase()
    };
  } else {
    //🔹 Scenario 2: default behavior → exclude BLOCK
    // whereClause.status = {
    //   [Op.notILike]: 'block'
    // };
  }
  if (patientName) {
    const nameParts = patientName.trim().split(/\s+/);

    patientWhere[Op.or] = [
      { first_name: { [Op.iLike]: `%${patientName}%` } },
      { last_name: { [Op.iLike]: `%${patientName}%` } },
      ...(nameParts.length > 1
        ? [{
          [Op.and]: [
            { first_name: { [Op.iLike]: `%${nameParts[0]}%` } },
            { last_name: { [Op.iLike]: `%${nameParts[1]}%` } }
          ]
        }]
        : [])
    ];
  }

  if (contact) {
    patientWhere.mobile_no = { [Op.iLike]: `%${contact}%` };
  }

  const isPatientFilterApplied = Object.keys(patientWhere).length > 0;

  if (doctorId) {
    whereClause.careprovider_code = doctorId;
  }

  const offset = (page - 1) * pageSize;

  const { rows: appointments, count: total } =
    await Appointment.findAndCountAll({
      where: whereClause,
      limit: pageSize,
      offset,
      distinct: true,
      subQuery: false,
      order: [
        [
          literal(`
            CASE 
              WHEN LOWER("appointments"."createdby") = 'mobile_app'
              THEN 0 ELSE 1
            END
          `),
          "ASC"
        ],
        ["createdAt", "DESC"]
      ],

      include: [
        {
          model: Branch,
          as: "branch",
          attributes: ["id", "name"],
          required: !!regionId && !branchId, // 🔥 join only when region filter is active
          include: [
            {
              model: Region,
              as: "region",
              attributes: ["region_id", "name"],
              where: Object.keys(regionWhere).length ? regionWhere : undefined,
              required: !!regionId && !branchId
            }
          ]
        },
        {
          model: Speciality,
          as: "speciality",
          attributes: ["id", "name"],
          required: false,
          include: [
            {
              model: Category,
              as: "category",
              attributes: ["id", "name"],
              required: true
            }
          ]
        },
        {
          model: Payment,
          as: "payment",
          required: false,
        },
        {
          model: PaymentLog,
          as: "payment_logs",
          required: false,
          separate: true,
          order: [["createdAt", "DESC"]]
        },
        {
          model: Patient,
          as: "patient",
          attributes: ["id", "mrn", "first_name", "last_name", "mobile_no"],
          where: Object.keys(patientWhere).length ? patientWhere : undefined,
          required: isPatientFilterApplied
        },
        {
          model: Doctor,
          as: "doctor",
          attributes: ["id", "name", "designation", "small_image"],
          where: Object.keys(doctorWhere).length ? doctorWhere : undefined,
          required: false
        },
        {
          model: patientVital,
          as: "vitals",
          attributes: [
            "height",
            "weight",
            "blood_pressure_systolic",
            "blood_pressure_diastolic"
          ],
          required: false
        },
        {
          model: AppointmentRefund,
          as: "appointment_refunds",
          attributes: ["bank_name", "status"],
          required: false
        },
        {
          model: AppointmentStatusHistory,
          as: "appointment_satus_history",
          attributes: ["status", "createdAt"],
          separate: true,
          order: [["createdAt", "DESC"]]
        }
      ]
    });
  const resolvedAppointments = appointments.map(appt => {
    const resolvedPayment = resolvePaymentStatus(appt);

    return {
      ...appt.toJSON(),
      ...resolvedPayment
    };
  });
  return {
    appointments: resolvedAppointments,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize)
    }
  };
};
/* ================= EXPORT APPOINTMENTS ===================== */
exports.exportAppointmentsToExcel = async (filters) => {
  const {
    startDate,
    endDate,
    contact,
    regionId,
    branchId,
    doctorId,
    patientName,
    mrn,
    bookingUID,
    bookingStatus,
    paymentStatus,
    appointmentType,
    page = 1,
    pageSize = 10
  } = filters;

  const whereClause = {};
  const patientWhere = {};
  const doctorWhere = {};
  const branchWhere = {};
  const regionWhere = {};
  /* =========================
     BASIC FILTERS
  ========================= */

  whereClause.createdby = 'mobile_app';

  if (bookingUID) {
    whereClause.his_booking_id = { [Op.iLike]: `%${bookingUID}%` };
  }

  if (mrn) {
    whereClause.mrn = { [Op.iLike]: `%${mrn}%` };
  }
  if (branchId) {
    whereClause.branch_id = branchId;
  }
  if (!branchId && regionId) {
    regionWhere.region_id = regionId;
  }
  if (startDate || endDate) {
    whereClause.createdAt = {};
    if (startDate) {
      whereClause.createdAt[Op.gte] =
            dayjs.tz(startDate, 'Asia/Kolkata').startOf('day').toDate();
    }
    if (endDate) {
      whereClause.createdAt[Op.lte] =
            dayjs.tz(endDate, 'Asia/Kolkata').endOf('day').toDate();
    }
}
  if (appointmentType) {
    whereClause[Op.and] = [
      where(
        fn("LOWER", col("appointments.consultation_type")),
        appointmentType.toLowerCase()
      )
    ];
  }
  if (paymentStatus) {
    // 🔹 Scenario 1: user selected payment status
    whereClause.payment_status = {
      [Op.iLike]: paymentStatus.toLowerCase()
    };
  } else {
    // 🔹 Scenario 2: default behavior
    whereClause.payment_status = {
      [Op.or]: [
        { [Op.iLike]: 'success' },
        { [Op.iLike]: 'payathospital' }
      ]
    };
  }
  if (bookingStatus) {
    // 🔹 Scenario 1: user selected booking status
    whereClause.status = {
      [Op.iLike]: bookingStatus.toLowerCase()
    };
  } else {
    // 🔹 Scenario 2: default behavior → exclude BLOCK
    whereClause.status = {
      [Op.notILike]: 'block'
    };
  }
  if (patientName) {
    const nameParts = patientName.trim().split(/\s+/);

    patientWhere[Op.or] = [
      { first_name: { [Op.iLike]: `%${patientName}%` } },
      { last_name: { [Op.iLike]: `%${patientName}%` } },
      ...(nameParts.length > 1
        ? [{
          [Op.and]: [
            { first_name: { [Op.iLike]: `%${nameParts[0]}%` } },
            { last_name: { [Op.iLike]: `%${nameParts[1]}%` } }
          ]
        }]
        : [])
    ];
  }

  if (contact) {
    patientWhere.mobile_no = { [Op.iLike]: `%${contact}%` };
  }

  const isPatientFilterApplied = Object.keys(patientWhere).length > 0;

  if (doctorId) {
    whereClause.careprovider_code = doctorId;
  }

  const offset = (page - 1) * pageSize;

  const { rows: appointments, count: total } =
    await Appointment.findAndCountAll({
      where: whereClause,
      limit: pageSize,
      offset,
      distinct: true,

      order: [
        [
          literal(`
            CASE 
              WHEN LOWER("appointments"."createdby") = 'mobile_app'
              THEN 0 ELSE 1
            END
          `),
          "ASC"
        ],
        ["createdAt", "DESC"]
      ],

      include: [
        {
          model: Branch,
          as: "branch",
          attributes: ["id", "name"],
          required: !!regionId && !branchId, // 🔥 join only when region filter is active
          include: [
            {
              model: Region,
              as: "region",
              attributes: ["region_id", "name"],
              where: Object.keys(regionWhere).length ? regionWhere : undefined,
              required: !!regionId && !branchId
            }
          ]
        },
        {
          model: Speciality,
          as: "speciality",
          attributes: ["id", "name"],
          required: false,
          include: [
            {
              model: Category,
              as: "category",
              attributes: ["id", "name"],
              required: true
            }
          ]
        },
        {
          model: Payment,
          as: "payment",
          required: false,

        },
        {
          model: PaymentLog,
          as: "payment_logs",
          required: false,
          separate: true,
          order: [["createdAt", "DESC"]]
        },
        {
          model: Patient,
          as: "patient",
          attributes: ["id", "mrn", "first_name", "last_name", "mobile_no"],
          where: Object.keys(patientWhere).length ? patientWhere : undefined,
          required: isPatientFilterApplied
        },
        {
          model: Doctor,
          as: "doctor",
          attributes: ["id", "name", "designation", "small_image"],
          where: Object.keys(doctorWhere).length ? doctorWhere : undefined,
          required: false
        },
        {
          model: patientVital,
          as: "vitals",
          attributes: [
            "height",
            "weight",
            "blood_pressure_systolic",
            "blood_pressure_diastolic"
          ],
          required: false
        },
        {
          model: AppointmentRefund,
          as: "appointment_refunds",
          attributes: ["bank_name", "status"],
          required: false
        },
        {
          model: AppointmentStatusHistory,
          as: "appointment_satus_history",
          attributes: ["status", "createdAt"],
          separate: true,
          order: [["createdAt", "DESC"]]
        }
      ]
    });
  const resolvedAppointments = await appointments.map(appt => {
    const resolvedPayment = resolvePaymentStatus(appt);

    return {
      ...appt.toJSON(),
      ...resolvedPayment
    };
  });

  //return resolvedAppointments;
  // 📘 Create Excel Workbook
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Appointments");

  // 🧾 Column Definition
  sheet.columns = [
    /* ================= BOOKING ================= */
    { header: "Booking Number", key: "booking_no", width: 22 },
    /* ================= PATIENT ================= */
    { header: "Patient", key: "patient", width: 22 },
    { header: "MRN", key: "mrn", width: 15 },
    { header: "Contact", key: "contact", width: 15 },
    { header: "Booking status", key: "booking_status", width: 20 },
    { header: "Doctor", key: "doctor", width: 22 },
    { header: "COE", key: "coe", width: 15 },
    { header: "Speciality", key: "speciality", width: 22 },
    /* ================= OPS (LOCATION FIRST) ================= */
    { header: "Region", key: "region", width: 15 },
    { header: "Branch", key: "branch", width: 15 },

    /* ================= APPOINTMENT ================= */
    { header: "Consultation Type", key: "consultation_type", width: 18 }, // Video / Physical
    { header: "Preferred date", key: "date", width: 25 },

    /* ================= FINANCE (IMMEDIATE) ================= */
    { header: "Fee", key: "fee", width: 10 },
    { header: "Payment status", key: "payment_status", width: 15 },
    { header: "Payment Mode", key: "payment_mode", width: 15 },
    { header: "TXN ID", key: "txnid", width: 25 },
    { header: "Bank Ref Number", key: "payu_id", width: 25 },
    { header: "PG Message", key: "pg_message", width: 20 },
    { header: "Created at", key: "created_at", width: 20 },
    /* ================= ATTRIBUTION ================= */
    { header: "Country code", key: "country", width: 12 },
    { header: "UTM source", key: "utm_source", width: 15 },
    { header: "UTM medium", key: "utm_medium", width: 15 },
    { header: "UTM campaign", key: "utm_campaign", width: 15 },
    { header: "Booking Message", key: "booking_message", width: 25 },
    /* ================= SYSTEM ================= */

  ];


  // 🧮 Populate Rows
  resolvedAppointments.forEach((a, index) => {
    const patient = a.patient || {};
    const user = patient.user || {};
    const doctor = a.doctor || {};
    const branch = a.branch || {};
    const region = branch.region || {};
    const speciality = a.speciality || {};
    const category = speciality.category || {};

    sheet.addRow({
      id: index + 1,
      patient: `${patient.first_name ?? ""} ${patient.last_name ?? ""}`.trim(),
      mrn: patient.mrn ?? "",
      country: patient.country ?? "India",
      contact: user.mobile_no ?? patient.mobile_no ?? "",
      email: user.email_id ?? patient.email_id ?? "",
      region: region.name,
      coe: category.name,
      speciality: speciality.name,
      branch: branch.name,
      doctor: doctor.name ?? "",
      date: a.date+' '+a.time,
      fee: a.price,
      booking_no: a.his_booking_id,
      booking_status: a.status,
      booking_message: a.comments,
      consultation_type: a.consultation_type,
      payment_status: a.payment_status,
      txnid: a.transaction_id,
      payu_id: a.reference_number,
      payment_mode: a.payment_type,
      created_at: dayjs(a.createdAt).toDate(),
      utm_source: a.createdby,
      utm_medium: null,
      utm_campaign: null,
      pg_message: a.payment_failure_reason
    });
    sheet.getColumn("created_at").numFmt = "dd-mmm-yyyy hh:mm AM/PM";
  });
  sheet.views = [{ state: "frozen", xSplit: 5, ySplit: 1 }];
  sheet.getRow(1).font = { bold: true };

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return; // skip header

    const bookingStatus = String(
      row.getCell("booking_status").value || ""
    ).toLowerCase();

    let fillColor = null;

    /* ===== STATUS → COLOR MAP ===== */
    if (bookingStatus.includes("cancel")) {
      fillColor = "FFFFE5B4"; // light orange
    } else if (bookingStatus.includes("reschedule")) {
      fillColor = "FFDDEBF7"; // light blue
    } else if (bookingStatus.includes("block")) {
      fillColor = "FFE7E6E6"; // light grey
    } else if (
      bookingStatus.includes("booked") ||
      bookingStatus.includes("completed")
    ) {
      fillColor = "FFC6EFCE"; // light green
    }

    /* ===== APPLY COLOR + BORDERS ===== */
    row.eachCell({ includeEmpty: true }, cell => {
      /* Row fill */
      if (fillColor) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: fillColor }
        };
      }

      /* Cell borders */
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" }
      };
    });
  });



  return workbook;
},
  /* ================= GET ALL APPOINTMENT PAYMENTS (PAGINATED) ================= */
  exports.getAllAppointmentPayments = async (filters) => {
    const {
      txnid,
      status,
      mrn,
      gateway,
      date,
      page = 1,
      pageSize = 10
    } = filters;
  
    const limit = parseInt(pageSize, 10) || 10;
    const pageNum = parseInt(page, 10) || 1;
    const offset = (pageNum - 1) * limit;
  
    /* ---------------- PAYMENT WHERE ---------------- */
  
    const paymentWhere = {};
  
    if (txnid) {
      paymentWhere.txnid = {
        [Op.iLike]: `%${txnid}%`
      };
    }
  
    if (status) {
      paymentWhere.status = status;
    }
  
    if (date) {
      paymentWhere.createdAt = {
        [Op.between]: [
          dayjs(date).startOf("day").toDate(),
          dayjs(date).endOf("day").toDate()
        ]
      };
    }
  
    /* ---------------- APPOINTMENT WHERE ---------------- */
  
    const appointmentWhere = {};
  
    if (mrn) {
      appointmentWhere.mrn = mrn;
    }
  
    /* ---------------- PAYMENT LOG WHERE ---------------- */
  
    const paymentLogWhere = {};
  
    if (gateway) {
      paymentLogWhere.gateway = gateway;
    }
  
    /* =========================================================
       MAIN DATA
    ========================================================== */
  
    const { rows: payments, count: total } =
      await Payment.unscoped().findAndCountAll({
        where: paymentWhere,
        limit,
        offset,
        distinct: true,
        subQuery: false,
        order: [["createdAt", "DESC"]],
  
        include: [
          {
            model: Appointment,
            as: "appointment",
            required: !!mrn,
            where: appointmentWhere,
            attributes: [
              "id",
              "his_booking_id",
              "mrn",
              "price",
              "payment_status",
              "payment_type",
              "consultation_type",
              "createdby",
              "createdAt"
            ]
          },
          {
            model: PaymentLog,
            as: "payment_logs",
            required: false,
            separate: true,
            where: paymentLogWhere,
            order: [["createdAt", "ASC"]],
            attributes: [
              "id",
              "txnid",
              "status",
              "amount",
              "gateway",
              "payu_status",
              "error_message",
              "source",
              "createdAt"
            ]
          }
        ]
      });
  
    /* =========================================================
       OVERALL ANALYTICS
    ========================================================== */
  
    const analytics = await Payment.unscoped().findOne({
      where: paymentWhere,
  
      attributes: [
        [fn("COUNT", col("payments.id")), "total_transactions"],
  
        [
          fn(
            "COUNT",
            literal(`CASE WHEN payments.status = 'success' THEN 1 END`)
          ),
          "success_count"
        ],
  
        [
          fn(
            "COUNT",
            literal(`CASE WHEN payments.status = 'failure' THEN 1 END`)
          ),
          "failure_count"
        ],
  
        [
          fn(
            "COUNT",
            literal(`CASE WHEN payments.status = 'pending' THEN 1 END`)
          ),
          "pending_count"
        ],
  
        [
          fn(
            "COALESCE",
            fn(
              "SUM",
              literal(`
                CASE
                  WHEN payments.status = 'success'
                  THEN CAST(payments.amount AS NUMERIC)
                  ELSE 0
                END
              `)
            ),
            0
          ),
          "success_amount"
        ],
  
        [
          fn(
            "COALESCE",
            fn(
              "SUM",
              literal(`
                CASE
                  WHEN payments.status = 'failure'
                  THEN CAST(payments.amount AS NUMERIC)
                  ELSE 0
                END
              `)
            ),
            0
          ),
          "failure_amount"
        ],
  
        [
          fn(
            "COALESCE",
            fn(
              "SUM",
              literal(`CAST(payments.amount AS NUMERIC)`)
            ),
            0
          ),
          "total_amount"
        ],
  
        [
          fn(
            "AVG",
            literal(`CAST(payments.amount AS NUMERIC)`)
          ),
          "average_transaction_amount"
        ]
      ],
  
      raw: true
    });
  
    /* =========================================================
       GATEWAY ANALYTICS
    ========================================================== */
  
    const gatewayAnalytics = await PaymentLog.findAll({
      attributes: [
        "gateway",
  
        [fn("COUNT", col("id")), "transactions"],
  
        [
          fn(
            "COALESCE",
            fn(
              "SUM",
              literal(`CAST(amount AS NUMERIC)`)
            ),
            0
          ),
          "total_amount"
        ]
      ],
  
      where: paymentLogWhere,
  
      group: ["gateway"],
      raw: true
    });
  
    /* =========================================================
       STATUS ANALYTICS
    ========================================================== */
  
    const statusAnalytics = await Payment.findAll({
      attributes: [
        "status",
  
        [fn("COUNT", col("id")), "count"],
  
        [
          fn(
            "COALESCE",
            fn(
              "SUM",
              literal(`CAST(amount AS NUMERIC)`)
            ),
            0
          ),
          "amount"
        ]
      ],
  
      where: paymentWhere,
  
      group: ["status"],
      raw: true
    });
  
    /* =========================================================
       DATE-WISE ANALYTICS
    ========================================================== */
  
    const dateWiseAnalytics = await Payment.findAll({
      attributes: [
        [
          fn("DATE", col("createdAt")),
          "date"
        ],
  
        [fn("COUNT", col("id")), "transactions"],
  
        [
          fn(
            "COALESCE",
            fn(
              "SUM",
              literal(`CAST(amount AS NUMERIC)`)
            ),
            0
          ),
          "amount"
        ]
      ],
  
      where: paymentWhere,
  
      group: [fn("DATE", col("createdAt"))],
  
      order: [[fn("DATE", col("createdAt")), "DESC"]],
  
      raw: true
    });
  
    /* =========================================================
       PAYMENT TYPE ANALYTICS
    ========================================================== */
  
    const paymentTypeAnalytics = await Appointment.findAll({
      attributes: [
        "payment_type",
  
        [fn("COUNT", col("appointments.id")), "count"],
  
        [
          fn(
            "COALESCE",
            fn(
              "SUM",
              literal(`CAST(price AS NUMERIC)`)
            ),
            0
          ),
          "amount"
        ]
      ],
  
      group: ["payment_type"],
  
      raw: true
    });
  
    /* =========================================================
       CONSULTATION TYPE ANALYTICS
    ========================================================== */
  
    const consultationAnalytics = await Appointment.findAll({
      attributes: [
        "consultation_type",
  
        [fn("COUNT", col("appointments.id")), "count"]
      ],
  
      group: ["consultation_type"],
  
      raw: true
    });
  
    /* =========================================================
       SOURCE ANALYTICS
    ========================================================== */
  
    const sourceAnalytics = await Payment.findAll({
      attributes: [
        "source",
  
        [fn("COUNT", col("id")), "count"],
  
        [
          fn(
            "COALESCE",
            fn(
              "SUM",
              literal(`CAST(amount AS NUMERIC)`)
            ),
            0
          ),
          "amount"
        ]
      ],
  
      group: ["source"],
  
      raw: true
    });
  
    return {
      analytics: {
        overview: analytics,
        gatewayAnalytics,
        statusAnalytics,
        dateWiseAnalytics,
        paymentTypeAnalytics,
        consultationAnalytics,
        sourceAnalytics
      },
  
      transactions: payments,
  
      pagination: {
        total,
        page: pageNum,
        pageSize: limit,
        totalPages: Math.ceil(total / limit)
      }
    };
  };



