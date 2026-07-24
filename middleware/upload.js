const multer = require('multer');
const path = require('path');
const fs = require('fs');

/* ================= UPLOAD FOLDERS ================= */
const UPLOAD_PATHS = {
  APPOINTMENT_CHAT: 'uploads/appointment_chat_media',
  PRESCRIPTION: 'uploads/prescriptions',
  SLIDER: 'uploads/sliders',
  BANNER: 'uploads/banners',
};

/* ================= STORAGE ================= */
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let uploadDir = 'uploads';

    // 🔹 Appointment chat media
    if (req.url === '/addAppointmentMessage') {
      uploadDir = UPLOAD_PATHS.APPOINTMENT_CHAT;

    // 🔹 Prescription uploads
    } else if (req.url === '/uploadPrescription') {
      uploadDir = UPLOAD_PATHS.PRESCRIPTION;

    // 🔹 Slider images (add / update)
    } else if (
      req.url.includes('slider') ||
      req.url.includes('addSlider') ||
      req.url.includes('updateSlider')
    ) {
      uploadDir = UPLOAD_PATHS.SLIDER;
    } else if (
      req.url.includes('banner') ||
      req.url.includes('addBanner') ||
      req.url.includes('updateBanner')
    ) {
      uploadDir = UPLOAD_PATHS.BANNER;
    }
    
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },

  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  },
});

/* ================= FILE FILTER ================= */
const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed'), false);
  }
};

/* ================= UPLOAD INSTANCE ================= */
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  //fileFilter,
});

module.exports = upload;
