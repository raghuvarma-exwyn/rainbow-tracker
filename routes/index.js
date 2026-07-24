var express = require('express');
var router = express.Router();

const auth = require("./../middleware/auth");



// Require the upload middleware
const upload = require('./../middleware/upload');


/* GET home page. */
router.get('/', function (req, res, next) {
    res.render('index', { title: 'Express' });
});



module.exports = router;