const nodemailer = require('nodemailer');
const Settings = require('../models/Settings');

const getEmailConfig = async () => {
  try {
    // Get settings with password field included
    let settings = await Settings.findOne({ isSystemSettings: true }).select('+emailPassword');
    
    if (!settings) {
      settings = await Settings.create({ isSystemSettings: true });
    }
    
    // Use settings if available and configured, otherwise fall back to environment variables
    return {
      host: (settings.emailHost && settings.emailHost.trim()) || process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: settings.emailPort || parseInt(process.env.EMAIL_PORT) || 587,
      user: (settings.emailUser && settings.emailUser.trim()) || process.env.EMAIL_USER,
      password: (settings.emailPassword && settings.emailPassword.trim()) || process.env.EMAIL_PASSWORD,
      from: (settings.emailFrom && settings.emailFrom.trim()) || process.env.EMAIL_FROM,
    };
  } catch (error) {
    console.error('Error getting email config:', error);
    // Fall back to environment variables
    return {
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.EMAIL_PORT) || 587,
      user: process.env.EMAIL_USER,
      password: process.env.EMAIL_PASSWORD,
      from: process.env.EMAIL_FROM,
    };
  }
};

const createTransporter = async () => {
  const config = await getEmailConfig();
  
  return nodemailer.createTransporter({
    host: config.host,
    port: config.port,
    secure: false, // true for 465, false for other ports
    auth: {
      user: config.user,
      pass: config.password, // Google App Password
    },
  });
};

const sendEmail = async (to, subject, html, text = '') => {
  try {
    const transporter = await createTransporter();
    const config = await getEmailConfig();
    
    const mailOptions = {
      from: `"Workflow System" <${config.from || config.user}>`,
      to,
      subject,
      text,
      html,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent: %s', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Error sending email:', error);
    return { success: false, error: error.message };
  }
};

module.exports = { sendEmail, createTransporter };


