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
  const safeSetupUrl = setupUrl
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

  await transporter.sendMail({
    from: `"${fromName}" <${from}>`,
    to: email,
    subject: 'Set up your TenaLink staff account',
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background:#faf9fa;font-family:Arial,Helvetica,sans-serif;color:#29252a;">
    <table role="presentation" style="width:100%;max-width:560px;margin:0 auto;border-collapse:collapse;background:#ffffff;border:1px solid #eee8ed;border-radius:12px;">
      <tr><td style="padding:32px 36px;">
        <p style="margin:0 0 24px;color:#98285d;font-size:13px;font-weight:700;letter-spacing:1px;">TENALINK STAFF</p>
        <h1 style="margin:0 0 14px;font-size:25px;line-height:1.3;font-weight:600;color:#29252a;">Set up your password</h1>
        <p style="margin:0 0 26px;font-size:15px;line-height:1.6;color:#66616a;">Create a password to activate your TenaLink staff account.</p>
        <p style="margin:0 0 26px;text-align:center;">
          <a href="${safeSetupUrl}" style="display:inline-block;padding:15px 26px;border-radius:8px;background:#bf3976;color:#ffffff;font-size:15px;font-weight:700;line-height:1.2;text-decoration:none;">Set up your password</a>
        </p>
        <p style="margin:0 0 18px;font-size:13px;line-height:1.6;color:#66616a;">This one-time button expires in 24 hours and can only be used once.</p>
        <hr style="height:1px;border:0;background:#eee8ed;margin:24px 0;" />
        <p style="margin:0;font-size:12px;line-height:1.6;color:#8a838a;">If you did not request this setup email, you can ignore it.</p>
      </td></tr>
    </table>
  </body>
</html>`,
  });
}
