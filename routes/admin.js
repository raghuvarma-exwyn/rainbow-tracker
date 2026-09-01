const express = require('express');
const router = express.Router();
const authController = require('../controllers/admin/authController');
const sliderController = require('../controllers/admin/sliderController');
const bannerController = require('../controllers/admin/bannerController');
const categoryController = require('../controllers/admin/categoryController');
const specialityController = require('../controllers/admin/specialityController');
const branchController = require('../controllers/admin/branchController');
const roleController = require('../controllers/admin/roleController');
const leadController = require('../controllers/admin/leadController');
const settingController = require('../controllers/admin/settingController');
const doctorController = require('../controllers/admin/doctorController');
const appointmentController = require('../controllers/admin/appointmentController');
const patientController = require('../controllers/admin/patientController');
const userController = require('../controllers/admin/userController');
const dashboardController = require('../controllers/admin/dashboardController');
const sessionController = require('../controllers/admin/sessionController');
const auth = require('./../middleware/auth');
const authorizeRoles = require('./../middleware/role');
const upload = require('./../middleware/upload');
const checkPermission = require('./../middleware/checkPermission');
const checkTrackerPermission = require('./../middleware/checkTrackerPermission');
const { TRACKER_MODULES } = require('../constants/trackerPermissions');
const feedbackController = require('../controllers/admin/feedbackController');
const metricCategoryController = require('../controllers/admin/metricCategoryController');
const metricController = require('../controllers/admin/metricController');
const targetController = require('../controllers/admin/targetController');
const dailyEntryController = require('../controllers/admin/dailyEntryController');
const trackerDashboardController = require('../controllers/admin/trackerDashboardController');
const trackerReportController = require('../controllers/admin/trackerReportController');

// ================= AUTH =================
router.post('/login', authController.login);
router.post('/resetPassword', authController.resetPassword);
router.post('/changePassword', authController.changePassword);


// ================= SLIDER =================
router.post('/slider', auth, checkPermission('slider', 'create'),
  upload.fields([{ name: 'mobile_image', maxCount: 1 }, { name: 'desktop_image', maxCount: 1 }]),
  sliderController.addSlider
);
router.get('/slider', auth, checkPermission('slider', 'view'), sliderController.getSliders);
router.get('/slider/:id', auth, checkPermission('slider', 'view'), sliderController.getSliderById);
router.put('/slider/:id', auth, checkPermission('slider', 'edit'),
  upload.fields([{ name: 'mobile_image', maxCount: 1 }, { name: 'desktop_image', maxCount: 1 }]),
  sliderController.updateSlider
);
router.delete('/slider/:id', auth, checkPermission('slider', 'delete'), sliderController.deleteSlider);

// ================= WELCOME BANNERS =================
router.post('/banner', auth, checkPermission('banner', 'create'),
  upload.fields([{ name: 'mobile_image', maxCount: 1 }, { name: 'desktop_image', maxCount: 1 }]),
  bannerController.addBanner
);
router.get('/banner', auth, checkPermission('banner', 'view'), bannerController.getBanners);
router.get('/banner/:id', auth, checkPermission('banner', 'view'), bannerController.getBannerById);
router.put('/banner/:id', auth, checkPermission('banner', 'edit'),
  upload.fields([{ name: 'mobile_image', maxCount: 1 }, { name: 'desktop_image', maxCount: 1 }]),
  bannerController.updateBanner
);
router.delete('/banner/:id', auth, checkPermission('banner', 'delete'), bannerController.deleteBanner);


// ================= CATEGORY =================
router.post('/category', auth, checkPermission('category', 'create'),
  upload.fields([{ name: 'mobile_image', maxCount: 1 }, { name: 'desktop_image', maxCount: 1 }]),
  categoryController.addCategory
);
router.get('/category', auth, checkPermission('category', 'view'), categoryController.getCategories);
router.get('/category/:id', auth, checkPermission('category', 'view'), categoryController.getCategoryById);
router.put('/category/:id', auth, checkPermission('category', 'edit'),
  upload.fields([{ name: 'mobile_image', maxCount: 1 }, { name: 'desktop_image', maxCount: 1 }]),
  categoryController.updateCategory
);
router.delete('/category/:id', auth, checkPermission('category', 'delete'), categoryController.deleteCategory);

// ================= SPECIALITY =================

// 👉 GET ALL
router.get(
  '/speciality',
  auth,
  checkPermission('speciality', 'view'),
  specialityController.getSpecialities
);

// 👉 GET BY ID
router.get(
  '/speciality/:id',
  auth,
  checkPermission('speciality', 'view'),
  specialityController.getSpecialityById
);

// 👉 UPDATE
router.put(
  '/speciality/:id',
  auth,
  checkPermission('speciality', 'edit'),
  upload.fields([
    { name: 'icon_image', maxCount: 1 },
    { name: 'banner_desktop_image', maxCount: 1 },
    { name: 'banner_mobile_image', maxCount: 1 },
    { name: 'description_image', maxCount: 1 }
  ]),
  specialityController.updateSpeciality
);
router.put(
  "/specialities/order",
  auth,
  checkPermission('speciality', 'edit'),
  specialityController.updateSpecialityOrder
);

// ================= BRANCH =================
router.get(
  '/branch',
  auth,
  branchController.getBranches
);

router.get(
  '/branch/:id',
  auth,
  checkPermission('branch', 'view'),
  branchController.getBranchById
);

router.put(
  '/branch/:id',
  auth,
  checkPermission('branch', 'edit'),
  branchController.updateBranch
);

router.put(
  '/branches/order',
  auth,
  checkPermission('branch', 'edit'),
  branchController.updateBranchOrder
);
// ================= SETTING =================
router.post('/setting', auth, checkPermission('settings', 'create'), settingController.addSetting);
router.get('/setting', auth, checkPermission('settings', 'view'), settingController.getSettings);
router.get('/setting/:id', auth, checkPermission('settings', 'view'), settingController.getSettingById);
router.put('/setting/:id', auth, checkPermission('settings', 'edit'), settingController.updateSetting);
router.delete('/setting/:id', auth, checkPermission('settings', 'delete'), settingController.deleteSetting);

// ================= Feedback =================
router.get('/feedback', auth, checkPermission('feedback', 'view'), feedbackController.getAllFeedbacks);
router.get('/exportFeedback', auth, checkPermission('feedback', 'view'), feedbackController.exportFeedbacks);
// ================= ROLE =================
router.post('/role', auth, checkPermission('role', 'create'), roleController.addRole);
router.get('/role', auth, checkPermission('role', 'view'), roleController.getRoles);
router.get('/role/:id', auth, checkPermission('role', 'view'), roleController.getRoleById);
router.put('/role/:id', auth, checkPermission('role', 'edit'), roleController.updateRole);
router.delete('/role/:id', auth, checkPermission('role', 'delete'), roleController.deleteRole);
router.get('/permissions', auth, checkPermission('role', 'view'), roleController.getPermissions);
router.post('/createModule', auth, checkPermission('role', 'create'), roleController.addPermission);
// ================= DOCTOR ROUTES =================
router.post('/doctors', auth, checkPermission('doctors', 'create'), doctorController.createDoctor);
router.put("/doctors/order",auth,checkPermission('doctor', 'edit'),doctorController.updateSpecialityDoctorOrder);
router.put('/doctors/:id', auth, doctorController.updateDoctor);
router.get('/doctors', auth, checkPermission('doctor', 'view'), doctorController.getDoctors);
router.get('/speciality-doctors', auth, checkPermission('doctor', 'view'), doctorController.getSpecialityDoctors);
router.get('/doctors-protocol', auth, checkPermission('doctor-protocol-list', 'view'), doctorController.getDoctorsProtocol);
router.get('/doctors-protocol-logs', auth, checkPermission('doctor-protocol-list', 'view'), doctorController.getDoctorProtocolLogs);
router.get('/doctorIds', auth, checkPermission('doctor', 'view'), doctorController.getDoctorIds);
router.get('/doctors/:id', auth, checkPermission('doctors', 'view'), doctorController.getDoctorById);
router.delete('/doctors/:id', auth, checkPermission('doctors', 'delete'), doctorController.deleteDoctor);

// ================= APPOINTMENTS ROUTES =================
router.get('/appointments', auth, checkPermission('appointment', 'view'), appointmentController.getAppointments);
router.get('/appointments/:id', auth, checkPermission('appointment', 'view'), appointmentController.getAppointmentById);
router.get("/dashboard", auth, checkPermission('dashboard', 'view'), dashboardController.getDashboardData);
router.get("/doctor-usage-report", auth, checkPermission('report', 'view'), dashboardController.getDoctorVideoUsageData);
router.get("/getAllAppointmentPayments", auth, checkPermission('payment', 'view'), appointmentController.getAllAppointmentPayments);
router.get("/getAllPayuTransactions", auth, checkPermission('payment', 'view'), appointmentController.getAllPayuTransactions);
// ================= PATIENTS ROUTES =================
router.get('/patients', auth, checkPermission('patients', 'view'), patientController.getPatients);
router.get('/patients/:id', auth, checkPermission('patients', 'view'), patientController.getPatientById);
router.get("/patients/mrn/:mrn", auth, checkPermission('patients', 'view'), patientController.getPatientByMRN);
// ================= USERS ROUTES =================
router.get('/users', auth, checkPermission('user', 'view'), userController.getUsers);
router.post('/users', auth, checkPermission('user', 'create'), userController.createUser);
router.post('/users/bulk-delete', auth, checkPermission('user', 'delete'), userController.deleteUsers);
router.put('/users/:id', auth, checkPermission('user', 'edit'), userController.updateUser);
router.get('/users/:id', auth, checkPermission('user', 'view'), userController.getUserById);
router.delete('/users/:id', auth, checkPermission('user', 'delete'), userController.deleteUser);

router.post("/create-session", auth, sessionController.createDoctorSessionWithSlots);
router.post("/getSessions", auth, sessionController.getDoctorSessionWithSlots);
router.post("/getAdhocAvailableTime", auth, sessionController.getAdhocAvailableTime);
router.delete('/session/:id', auth, sessionController.deleteSession);
router.delete('/slot/:id', auth, sessionController.deleteSlot);

// ================= LEADS =================
router.get('/lead', auth, checkPermission('leads', 'view'), leadController.getLeads);

// ================= TRACKER — METRIC CATEGORIES =================
router.post('/tracker/metric-categories', auth, checkTrackerPermission(TRACKER_MODULES.metricCategory, 'create'), metricCategoryController.createMetricCategory);
router.get('/tracker/metric-categories', auth,  metricCategoryController.getMetricCategories);
router.get('/tracker/metric-categories/:id', auth, checkTrackerPermission(TRACKER_MODULES.metricCategory, 'view'), metricCategoryController.getMetricCategoryById);
router.put('/tracker/metric-categories/:id', auth, checkTrackerPermission(TRACKER_MODULES.metricCategory, 'edit'), metricCategoryController.updateMetricCategory);
router.delete('/tracker/metric-categories/:id', auth, checkTrackerPermission(TRACKER_MODULES.metricCategory, 'delete'), metricCategoryController.deleteMetricCategory);

// ================= TRACKER — METRICS =================
router.post('/tracker/metrics', auth, checkTrackerPermission(TRACKER_MODULES.metrics, 'create'), metricController.createMetric);
router.get('/tracker/metrics', auth, metricController.getMetrics);
router.put('/tracker/metrics/order', auth, checkTrackerPermission(TRACKER_MODULES.metrics, 'edit'), metricController.updateMetricOrder);
router.get('/tracker/metrics/:id', auth, checkTrackerPermission(TRACKER_MODULES.metrics, 'view'), metricController.getMetricById);
router.put('/tracker/metrics/:id', auth, checkTrackerPermission(TRACKER_MODULES.metrics, 'edit'), metricController.updateMetric);
router.delete('/tracker/metrics/:id', auth, checkTrackerPermission(TRACKER_MODULES.metrics, 'delete'), metricController.deleteMetric);

// ================= TRACKER — TARGETS =================
router.post('/tracker/targets', auth, checkTrackerPermission(TRACKER_MODULES.targets, 'create'), targetController.createTarget);
router.get('/tracker/targets', auth, targetController.getTargets);
router.get('/tracker/targets/:id', auth, checkTrackerPermission(TRACKER_MODULES.targets, 'view'), targetController.getTargetById);
router.put('/tracker/targets/:id', auth, checkTrackerPermission(TRACKER_MODULES.targets, 'edit'), targetController.updateTarget);
router.delete('/tracker/targets/:id', auth, checkTrackerPermission(TRACKER_MODULES.targets, 'delete'), targetController.deleteTarget);

// ================= TRACKER — DAILY ENTRIES =================
router.post('/tracker/entries', auth, checkTrackerPermission(TRACKER_MODULES.dailyEntry, 'create'), dailyEntryController.createEntry);
router.post('/tracker/entries/bulk', auth, checkTrackerPermission(TRACKER_MODULES.dailyEntry, 'create'), dailyEntryController.createBulkEntries);
router.get('/tracker/entries', auth, checkTrackerPermission(TRACKER_MODULES.dailyEntry, 'view'), dailyEntryController.getEntries);
router.get('/tracker/entries/logs', auth, checkTrackerPermission(TRACKER_MODULES.dailyEntry, 'view'), dailyEntryController.getEntryLogs);
router.get('/tracker/entries/form', auth, checkTrackerPermission(TRACKER_MODULES.dailyEntry, 'view'), dailyEntryController.getEntryForm);
router.get('/tracker/entries/:id', auth, checkTrackerPermission(TRACKER_MODULES.dailyEntry, 'view'), dailyEntryController.getEntryById);
router.put('/tracker/entries/:id', auth, checkTrackerPermission(TRACKER_MODULES.dailyEntry, 'edit'), dailyEntryController.updateEntry);
router.delete('/tracker/entries/:id', auth, checkTrackerPermission(TRACKER_MODULES.dailyEntry, 'delete'), dailyEntryController.deleteEntry);

// ================= TRACKER — EVALUATION =================
router.get('/tracker/evaluation/daily', auth, checkTrackerPermission(TRACKER_MODULES.dailyEntry, 'view'), dailyEntryController.evaluateDaily);
router.get('/tracker/evaluation/monthly', auth, checkTrackerPermission(TRACKER_MODULES.dailyEntry, 'view'), dailyEntryController.evaluateMonthly);

// ================= TRACKER — DASHBOARD =================
router.get('/tracker/dashboard', auth,  trackerDashboardController.getDashboard);
router.get('/tracker/trends', auth,  trackerDashboardController.getTrends);
router.get('/tracker/alerts/missing-entries', auth, trackerDashboardController.getMissingEntryAlerts);
router.post('/tracker/alerts/remind-today', auth, checkTrackerPermission(TRACKER_MODULES.dailyEntry, 'create'), trackerDashboardController.sendTodayDataReminders);

// ================= TRACKER — REPORTS =================
router.get('/tracker/reports/:type', auth,  trackerReportController.getReport);
router.get('/tracker/reports/export/excel', auth,  trackerReportController.exportExcel);
router.get('/tracker/reports/export/pdf', auth, trackerReportController.exportPdf);

// ================= PUBLIC ROUTES =================
router.get('/exportDoctors', doctorController.exportDoctors);
router.get('/getDoctorsDropdown', doctorController.getDoctorsDropdown);
router.get("/export/appointments", appointmentController.exportAppointments);
module.exports = router;