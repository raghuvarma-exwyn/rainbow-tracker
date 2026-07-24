const nodemailer = require('nodemailer');

// Configure the transporter (Outlook / Office 365)
const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST, // outlook.office365.com
  port: Number(process.env.MAIL_PORT), // 587
  secure: false, // MUST be false for STARTTLS (587)
  auth: {
    user: process.env.MAIL_USERNAME,
    pass: 'Rch@1234#',
  },
  tls: {
    ciphers: 'SSLv3',
  },
});

// Send mail function (with CC)
const sendMail = async (to, subject, html, cc = []) => {
  const mailOptions = {
    from: `"${process.env.MAIL_FROM_NAME}" <${process.env.MAIL_FROM_ADDRESS}>`,
    to,                 // string | array
    cc,                 // string | array (optional)
    subject,
    html,
  };

  const info = await transporter.sendMail(mailOptions);
    console.log('Email sent:', info.messageId);
    return info;
};

module.exports = sendMail;
