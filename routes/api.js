const express = require('express');
const router = express.Router();

/* ============================================================
 *                        📦 CONTROLLERS
 * ============================================================ */

const commonController = require('../controllers/commonController');
const globalSettingController = require('../controllers/globalSettingController');
const globalSearch = require('../controllers/globalSearch');

const feedbackController = require("../controllers/feedbackController");


/* ============================================================
 *                        🛡️ MIDDLEWARES
 * ============================================================ */
const auth = require("./../middleware/auth");
const authorizeRoles = require("./../middleware/role");
const upload = require('./../middleware/upload');

const chatMediaUpload = upload.array('document', 10);

/* ============================================================
 *                      🌍 COMMON ROUTES
 * ============================================================ */
router.post('/globalSearch', globalSearch.getSearchList);

router.get('/getSliders', commonController.getSliders);
router.get('/getBanners', commonController.getBanners);
router.get('/getCategories', commonController.getCategories);
router.get('/getSpecialities/:id?', commonController.getSpecialitiesByCategoryId);
router.get('/getRegions', commonController.getRegions);
router.get('/getBranches/:id?', commonController.getBranches);

router.post('/getOrganisations', auth, commonController.getOrganisations);
router.post('/getPatientVisits', auth, commonController.getPatientVisits);
router.post('/getFamilyDetails', auth, commonController.getFamilyDetails);
router.post('/getConsultationFee', auth, commonController.getConsultationFee);

router.post('/updateChatStauts', auth, authorizeRoles('patient','doctor'), commonController.updateAppointmentChatStatus);

router.get('/statistics', auth, commonController.userStatistics);
router.post('/patientDashboardByMRN', auth, commonController.patientDashboardByMRN);

router.post('/addVideoCallLog', auth, authorizeRoles('patient','doctor'), commonController.addVideoCallLog);
router.post('/updateVideoCallLog', auth, authorizeRoles('patient','doctor'), commonController.updateVideoCallLog);
router.post('/verifyVideoRoom', commonController.verifyVideoRoom);


/* ============================================================
 *                        👤 FEEDBACK ROUTES
 * ============================================================ */
router.post("/feedback", feedbackController.submitFeedback);


/* ============================================================
 *                      ⚙️ GLOBAL SETTINGS
 * ============================================================ */
router.get('/getSetting', globalSettingController.getGlobalSetting);
router.post('/addSetting', globalSettingController.addGlobalSetting);

module.exports = router;