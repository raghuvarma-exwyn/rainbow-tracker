/* eslint-disable no-undef */
importScripts("https://www.gstatic.com/firebasejs/10.14.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyBpjSW0m-MbXkgLwsRtOBOfHUy7zf-mbbE",
  authDomain: "rainbow-mobile-app-61781.firebaseapp.com",
  projectId: "rainbow-mobile-app-61781",
  storageBucket: "rainbow-mobile-app-61781.firebasestorage.app",
  messagingSenderId: "468722073170",
  appId: "1:468722073170:web:467c321f942d2a961a698b",
});

const messaging = firebase.messaging();

// 🔥 Background Message Handler
messaging.onBackgroundMessage(function (payload) {
  console.log("Receiveddddddd background message: ", payload);

  // ✅ Use data instead of notification
  const notificationTitle = payload?.data?.title || "Notification";

  const notificationOptions = {
    body: payload?.data?.body || "",
    icon: "/img/logo.png", // ✅ correct path
    badge: "/img/logo.png",
    data: payload.data, // 👈 pass full data for click handling

    // 🔥 Optional: actions (for call UI)
    actions: payload?.data?.withButtons === "true"
      ? [
          { action: "accept", title: "Accept" },
          { action: "reject", title: "Reject" }
        ]
      : []
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});


// 🔥 Handle Notification Click
self.addEventListener("notificationclick", function (event) {
  console.log("Notification click received:", event);

  event.notification.close();

  const data = event.notification.data;

  let url = "/";

  // 🎯 Handle different notification types
  if (data?.notification_type === "video_call") {
    url = `/video-call?appointment_id=${data.appointment_id || ""}`;
  }

  // 🔥 Handle action buttons
  if (event.action === "accept") {
    url = `/video-call?appointment_id=${data.appointment_id || ""}&action=accept`;
  }

  if (event.action === "reject") {
    url = `/video-call?appointment_id=${data.appointment_id || ""}&action=reject`;
  }

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      // Focus if already open
      for (const client of clientList) {
        if (client.url.includes("/video-call") && "focus" in client) {
          return client.focus();
        }
      }
      // Else open new tab
      return clients.openWindow(url);
    })
  );
});