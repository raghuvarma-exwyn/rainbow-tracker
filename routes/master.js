const express = require('express');
const router = express.Router();
const masterController = require('../controllers/masterController');


const auth = require("./../middleware/auth");

//Master Controller
router.get('/syncCategories', masterController.syncCOEs);
router.get('/syncSpecialities', masterController.syncSpecialities);
router.get('/syncRegions', masterController.syncRegions);
router.get('/syncBranches', masterController.syncBranchs);
router.get('/syncOrganisations', masterController.syncOrganisations);
router.get('/syncDoctors', masterController.syncDoctors);
router.get('/syncMasters', masterController.syncMasters);





module.exports = router;