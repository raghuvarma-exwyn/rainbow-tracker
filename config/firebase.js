const admin = require('firebase-admin');
const serviceAccount = require('../assets/rainbow-mobile-app-61781-firebase-adminsdk-fbsvc-223d112104.json');


if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}
module.exports = admin;
