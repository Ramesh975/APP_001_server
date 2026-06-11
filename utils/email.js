const nodemailer = require('nodemailer');

const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: Number(process.env.EMAIL_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

/**
 * Send email verification link
 */
const sendVerificationEmail = async ({ to, name, verificationUrl }) => {
  // If email is not configured, skip silently in dev
  if (!process.env.EMAIL_USER || process.env.EMAIL_USER.includes('your_gmail')) {
    console.log(`📧 [DEV] Verification email skipped (no SMTP config)`);
    console.log(`📧 [DEV] Verification URL: ${verificationUrl}`);
    return;
  }

  const transporter = createTransporter();
  await transporter.sendMail({
    from: process.env.EMAIL_FROM || 'Southern Waves <noreply@southernwaves.com>',
    to,
    subject: 'Verify your Southern Waves account',
    html: `
      <!DOCTYPE html>
      <html>
        <body style="margin:0;padding:0;background:#0a0a0a;font-family:Inter,sans-serif;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td align="center" style="padding:40px 20px;">
                <table width="560" cellpadding="0" cellspacing="0" style="background:#111;border-radius:16px;border:1px solid #222;overflow:hidden;">
                  <tr>
                    <td style="background:#dc2626;padding:24px 32px;">
                      <h1 style="margin:0;color:#fff;font-size:22px;font-weight:900;letter-spacing:-0.5px;">SOUTHERN WAVES</h1>
                      <p style="margin:4px 0 0;color:#fca5a5;font-size:11px;text-transform:uppercase;letter-spacing:3px;">Editorial Access</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:32px;">
                      <h2 style="color:#fff;margin:0 0 12px;font-size:20px;">Hi ${name}, verify your email</h2>
                      <p style="color:#9ca3af;line-height:1.6;margin:0 0 24px;">
                        Welcome to Southern Waves. Click the button below to verify your email address and activate your editorial account.
                      </p>
                      <a href="${verificationUrl}"
                         style="display:inline-block;background:#dc2626;color:#fff;text-decoration:none;padding:14px 28px;border-radius:8px;font-weight:700;font-size:14px;">
                        Verify Email Address
                      </a>
                      <p style="color:#4b5563;font-size:12px;margin:24px 0 0;">
                        This link expires in 24 hours. If you didn't create an account, you can ignore this email.
                      </p>
                      <p style="color:#374151;font-size:11px;margin:16px 0 0;word-break:break-all;">
                        Or copy this link: ${verificationUrl}
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `,
  });
};

module.exports = { sendVerificationEmail };
