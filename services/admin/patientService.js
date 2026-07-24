const { Op } = require("sequelize");

const Patient = require("../../models").patients;
const User = require("../../models").users;
const Appointment = require("../../models").appointments;
const AppointmentStatusHistory = require("../../models").appointment_status_history;
const AppointmentRefund = require("../../models").appointment_refunds;
const Doctor = require("../../models").doctors;
const Branch = require("../../models").branches;
const Region = require("../../models").regions;
const Speciality = require("../../models").specialities;
const Category = require("../../models").categories;
const Payment = require("../../models").payments;
const PaymentLog = require("../../models").payment_logs;
const patientVital = require("../../models").patientvitals;

/* ======================================================
   COMMON INCLUDES
====================================================== */

const patientInclude = [
  {
    model: User,
    as: "user",
    attributes: ["id", "email_id", "mobile_no"]
  }
];

const appointmentInclude = [
  {
    model: Branch,
    as: "branch",
    attributes: ["id", "name"],
    include: [
      {
        model: Region,
        as: "region",
        attributes: ["region_id", "name"]
      }
    ]
  },
  {
    model: Doctor,
    as: "doctor",
    attributes: ["id", "name", "designation", "small_image"]
  },
  {
    model: Speciality,
    as: "speciality",
    attributes: ["id", "name"],
    include: [
      {
        model: Category,
        as: "category",
        attributes: ["coe_id", "name"]
      }
    ]
  },
  {
    model: patientVital,
    as: "vitals",
    required: false
  },
  {
    model: AppointmentRefund,
    as: "appointment_refunds",
    required: false
  },
  {
    model: AppointmentStatusHistory,
    as: "appointment_satus_history",
    separate: true,
    order: [["createdAt", "DESC"]]
  },
  {
    model: Payment,
    as: "payment",
    required: false,
    include: [
      {
        model: PaymentLog,
        as: "payment_logs",
        separate: true,
        order: [["createdAt", "DESC"]]
      }
    ]
  }
];

const patientAppoitments = [
    { 
        model: Appointment, 
        as: 'appointments',
        include : appointmentInclude
    }
]
/* ======================================================
   GET ALL PATIENTS (ADMIN)
====================================================== */

exports.getAllPatients = async (filters) => {
  const {
    search,
    status,
    page = 1,
    pageSize = 20
  } = filters;

  const whereClause = {};

  if (search) {
    whereClause[Op.or] = [
      { mrn: { [Op.iLike]: `%${search}%` } },
      { first_name: { [Op.iLike]: `%${search}%` } },
      { last_name: { [Op.iLike]: `%${search}%` } },
      { mobile_no: { [Op.iLike]: `%${search}%` } }
    ];
  }

  if (status !== undefined) {
    whereClause.status = status;
  }

  const offset = (page - 1) * pageSize;

  const { rows, count } = await Patient.findAndCountAll({
    where: whereClause,
    limit: pageSize,
    offset,
    order: [["createdAt", "ASC"]],
    // include: patientAppoitments
  });

  return {
    patients: rows,
    pagination: {
      total: count,
      page,
      pageSize,
      totalPages: Math.ceil(count / pageSize)
    }
  };
};

/* ======================================================
   GET PATIENT BY ID
====================================================== */

exports.getPatientById = async (id) => {
  return await Patient.findOne({
    where: { id },
    include: [
      ...patientInclude,
      {
        model: Appointment,
        as: "appointments",
        include: appointmentInclude,
        order: [["createdAt", "DESC"]]
      }
    ]
  });
};

/* ======================================================
   GET PATIENT BY MRN
====================================================== */

exports.getPatientByMRN = async (mrn) => {
  return await Patient.findOne({
    where: { mrn },
    include: [
      ...patientInclude,
      {
        model: Appointment,
        as: "appointments",
        include: appointmentInclude,
        order: [["createdAt", "DESC"]]
      }
    ]
  });
};

/* ======================================================
   GET PATIENT BY USER ID
====================================================== */

exports.getPatientByUserId = async (userId) => {
  return await Patient.findOne({
    where: { user_id: userId },
    include: [
      ...patientInclude,
      {
        model: Appointment,
        as: "appointments",
        include: appointmentInclude,
        order: [["createdAt", "DESC"]]
      }
    ]
  });
};

/* ======================================================
   GET PATIENT APPOINTMENTS (PAGINATED)
====================================================== */

exports.getPatientAppointments = async (mrn, filters = {}) => {
  const {
    startDate,
    endDate,
    bookingStatus,
    paymentStatus,
    appointmentType,
    page = 1,
    pageSize = 10
  } = filters;

  const whereClause = { mrn };

  if (bookingStatus) {
    whereClause.status = { [Op.iLike]: bookingStatus.toLowerCase() };
  }

  if (paymentStatus) {
    whereClause.payment_status = { [Op.iLike]: paymentStatus.toLowerCase() };
  }

  if (appointmentType) {
    whereClause.consultation_type = {
      [Op.iLike]: appointmentType.toLowerCase()
    };
  }

  if (startDate && endDate) {
    whereClause.date = { [Op.between]: [startDate, endDate] };
  }

  const offset = (page - 1) * pageSize;

  const { rows, count } = await Appointment.findAndCountAll({
    where: whereClause,
    limit: pageSize,
    offset,
    order: [["createdAt", "DESC"]],
    include: appointmentInclude
  });

  return {
    appointments: rows,
    pagination: {
      total: count,
      page,
      pageSize,
      totalPages: Math.ceil(count / pageSize)
    }
  };
};

/* ======================================================
   GET PATIENT PAYMENTS
====================================================== */

exports.getPatientPayments = async (mrn, filters = {}) => {
  const {
    status,
    from,
    to,
    page = 1,
    limit = 10
  } = filters;

  const paymentWhere = {};
  const appointmentWhere = { mrn };

  if (status) paymentWhere.status = status;

  if (from || to) {
    paymentWhere.createdAt = {};
    if (from) paymentWhere.createdAt[Op.gte] = new Date(from);
    if (to) paymentWhere.createdAt[Op.lte] = new Date(to);
  }

  const offset = (page - 1) * limit;

  const total = await Payment.count({
    where: paymentWhere,
    include: [
      {
        model: Appointment,
        as: "appointment",
        required: true,
        where: appointmentWhere
      }
    ],
    distinct: true
  });

  const payments = await Payment.findAll({
    where: paymentWhere,
    limit,
    offset,
    order: [["createdAt", "DESC"]],
    include: [
      {
        model: Appointment,
        as: "appointment",
        required: true,
        where: appointmentWhere
      },
      {
        model: PaymentLog,
        as: "payment_logs",
        separate: true,
        order: [["createdAt", "DESC"]]
      }
    ]
  });

  return {
    payments,
    total
  };
};
