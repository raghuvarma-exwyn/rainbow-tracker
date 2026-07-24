/* eslint-disable no-undef */
importScripts("https://www.gstatic.com/firebasejs/10.14.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyDvdITu22JJmQeINoF8dbQB5AnBS0_bCe0",
  authDomain: "rainbow-hospitals-88c02.firebaseapp.com",
  projectId: "rainbow-hospitals-88c02",
  storageBucket: "rainbow-hospitals-88c02.firebasestorage.app",
  messagingSenderId: "686287175369",
  appId: "1:686287175369:web:d677f2104b7e041cb81718"
});
const messaging = firebase.messaging();

messaging.onBackgroundMessage(function (payload) {
  console.log("Received background message: ", payload);

  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: "../public/img/logo.png"
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
