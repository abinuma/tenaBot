import nodemailer from 'nodemailer';
import config from '../../config/index.js';
import { InternalError } from '../../utils/apiError.js';

export async function sendAccountSetupEmail(email, setupUrl) {
  const { host, port, user, password, from, fromName } = config.email;
  if (!host || !port || !user || !password || !from) {
    throw new InternalError('Staff account setup email is not configured.');
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass: password },
  });
  await transporter.sendMail({
    from: `"${fromName}" <${from}>`,
    to: email,
    subject: 'Set up your TenaLink staff account',
    text: `Use this one-time link to create your TenaLink password. It expires in 24 hours: ${setupUrl}`,
    html: `<p>Use this one-time link to create your TenaLink password. It expires in 24 hours.</p><p><a href="${setupUrl}">Set up your password</a></p><p>If you did not request this, you can ignore this email.</p>`,
  });
}
