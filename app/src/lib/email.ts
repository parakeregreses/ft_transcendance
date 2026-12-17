interface SendEmailParams {
  to: string;
  subject: string;
  text: string;
  html: string;
}

let nodemailerModule: any;
try {
  nodemailerModule = require('nodemailer');
} catch {
  nodemailerModule = null;
}

/**
 * @brief sends an email via SMTP or prints it to console
 * @param params to, subject, text, and html
 * @return true on success or if console-logged
 */
export async function sendEmail({ to, subject, text, html }: SendEmailParams): Promise<boolean> {
  const smtpHost = process.env.SMTP_HOST || 'mailpit';
  const smtpPort = parseInt(process.env.SMTP_PORT || '1025', 10);
  const fromAddress = process.env.SMTP_FROM || '"ft_transcendence" <no-reply@transcendence.local>';

  // print preview to console for testing
  const separator = '='.repeat(60);
  console.log(`\n${separator}`);
  console.log(`📧 [OUTGOING EMAIL]`);
  console.log(`TO:      ${to}`);
  console.log(`SUBJECT: ${subject}`);
  console.log(`TARGET:  SMTP ${smtpHost}:${smtpPort}`);
  console.log(`DATE:    ${new Date().toISOString()}`);
  console.log(`-`.repeat(60));
  console.log(text.trim());
  console.log(`${separator}\n`);

  if (nodemailerModule) {
    try {
      const transporter = nodemailerModule.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        ...(process.env.SMTP_USER && process.env.SMTP_PASS
          ? {
              auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS,
              },
            }
          : {}),
      });

      await transporter.sendMail({
        from: fromAddress,
        to,
        subject,
        text,
        html,
      });

      console.log(`[Email Service] ✓ Successfully sent email to ${to} via Mailpit (${smtpHost}:${smtpPort})`);
      return true;
    } catch (err: any) {
      console.error(`[Email Service] ✗ SMTP delivery error:`, err.message);
      return false;
    }
  } else {
    console.log(`[Email Service] Note: nodemailer is installing; email was captured above.`);
  }

  return true;
}

/**
 * @brief notifies the user when their password was changed
 */
export async function sendPasswordChangedEmail(params: {
  email: string;
  username: string;
}): Promise<boolean> {
  const { email, username } = params;
  const subject = 'Security Alert: Your ft_transcendence password was changed';

  const text = `
Hello ${username},

This is an automated notification that the password for your ft_transcendence account (${username}) was recently modified on ${new Date().toUTCString()}.

If you made this change, you can safely ignore this email.

If you DID NOT request or perform this change, please reset your password immediately or contact an administrator to secure your account.

Best regards,
The ft_transcendence Team
`;

  const html = `
<div style="font-family: sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
  <h2 style="color: #2b6cb0;">ft_transcendence Security Alert</h2>
  <p>Hello <strong>${username}</strong>,</p>
  <p>The password for your account was recently modified on <strong>${new Date().toUTCString()}</strong>.</p>
  <div style="background-color: #f7fafc; padding: 12px; border-left: 4px solid #3182ce; margin: 20px 0;">
    <p style="margin: 0;">If you made this change, no further action is needed.</p>
  </div>
  <p style="color: #e53e3e;"><strong>If you did not perform this change</strong>, please reset your password immediately.</p>
  <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
  <p style="font-size: 12px; color: #888;">This is an automated system notification.</p>
</div>
`;

  return sendEmail({ to: email, subject, text, html });
}

/**
 * @brief sends an email containing a password reset link
 */
export async function sendPasswordResetEmail(params: {
  email: string;
  username: string;
  resetUrl: string;
  expiresInMinutes: number;
}): Promise<boolean> {
  const { email, username, resetUrl, expiresInMinutes } = params;
  const subject = 'Password Reset Request for ft_transcendence';

  const text = `
Hello ${username},

A request was received to reset the password for your ft_transcendence account.

To choose a new password, open the following link in your browser:
${resetUrl}

This link is valid for ${expiresInMinutes} minutes. If you did not request a password reset, you can safely ignore this email.

Best regards,
The ft_transcendence Team
`;

  const html = `
<div style="font-family: sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
  <h2 style="color: #2b6cb0;">Password Reset Request</h2>
  <p>Hello <strong>${username}</strong>,</p>
  <p>We received a request to reset the password for your ft_transcendence account.</p>
  <div style="text-align: center; margin: 30px 0;">
    <a href="${resetUrl}" style="background-color: #3182ce; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
      Reset My Password
    </a>
  </div>
  <p style="font-size: 13px; color: #666;">Or copy and paste this URL into your browser:<br/><a href="${resetUrl}">${resetUrl}</a></p>
  <p style="font-size: 12px; color: #e53e3e;">This link will expire in <strong>${expiresInMinutes} minutes</strong>.</p>
  <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
  <p style="font-size: 12px; color: #888;">If you didn't request this, you can safely ignore this message.</p>
</div>
`;

  return sendEmail({ to: email, subject, text, html });
}

/**
 * @brief sends a welcome email upon registration
 */
export async function sendWelcomeEmail(params: {
  email: string;
  username: string;
}): Promise<boolean> {
  const { email, username } = params;
  const subject = 'Welcome to ft_transcendence! 🎨';

  const text = `
Hello ${username},

Welcome to ft_transcendence! Your account has been successfully created.

You can now start creating MS Paint artworks, exploring the gallery, connecting with other artists, and chatting in real time.

Happy painting!
The ft_transcendence Team
`;

  const html = `
<div style="font-family: sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
  <h1 style="color: #2b6cb0; margin-top: 0;">Welcome to ft_transcendence! 🎨</h1>
  <p>Hello <strong>${username}</strong>,</p>
  <p>Thank you for joining our community of pixel and paint artists! Your account has been successfully registered.</p>
  <div style="background-color: #f7fafc; padding: 16px; border-left: 4px solid #3182ce; margin: 20px 0; border-radius: 4px;">
    <h3 style="margin-top: 0; color: #2d3748;">What you can do next:</h3>
    <ul style="margin: 0; padding-left: 20px; line-height: 1.8;">
      <li>🎨 Create and publish your first artwork</li>
      <li>🖼️ Explore the community gallery and like pieces</li>
      <li>🤝 Find friends and look at their work</li>
      <li>💬 Chat with friends</li>
    </ul>
  </div>
  <p>If you have any questions or need help, feel free to reach out to the community.</p>
  <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
  <p style="font-size: 12px; color: #888;">This email was sent to ${email}.</p>
</div>
`;

  return sendEmail({ to: email, subject, text, html });
}

/**
 * @brief sends an email containing a confirmation link for updating an email address
 */
export async function sendEmailChangeConfirmationEmail(params: {
  newEmail: string;
  username: string;
  confirmUrl: string;
  expiresInMinutes: number;
}): Promise<boolean> {
  const { newEmail, username, confirmUrl, expiresInMinutes } = params;
  const subject = 'Confirm your new email address for ft_transcendence';

  const text = `
Hello ${username},

A request was received to update the email address for your ft_transcendence account to: ${newEmail}

To confirm and complete this change, please open the following link in your browser:
${confirmUrl}

This link is valid for ${expiresInMinutes} minutes. If you did not request this email change, please ignore this email.

Best regards,
The ft_transcendence Team
`;

  const html = `
<div style="font-family: sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
  <h2 style="color: #2b6cb0;">Confirm Your New Email Address</h2>
  <p>Hello <strong>${username}</strong>,</p>
  <p>A request was received to change your ft_transcendence account email to <strong>${newEmail}</strong>.</p>
  <div style="text-align: center; margin: 30px 0;">
    <a href="${confirmUrl}" style="background-color: #3182ce; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
      Confirm New Email Address
    </a>
  </div>
  <p style="font-size: 13px; color: #666;">Or copy and paste this URL into your browser:<br/><a href="${confirmUrl}">${confirmUrl}</a></p>
  <p style="font-size: 12px; color: #e53e3e;">This link will expire in <strong>${expiresInMinutes} minutes</strong>.</p>
  <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
  <p style="font-size: 12px; color: #888;">If you did not request this change, you can safely ignore this email.</p>
</div>
`;

  return sendEmail({ to: newEmail, subject, text, html });
}

/**
 * @brief notifies the previous email address that the email was successfully changed
 */
export async function sendEmailChangedNotificationEmail(params: {
  oldEmail: string;
  newEmail: string;
  username: string;
}): Promise<boolean> {
  const { oldEmail, newEmail, username } = params;
  const subject = 'Security Alert: Your ft_transcendence email address was changed';

  const text = `
Hello ${username},

This is an automated notification that the email address associated with your ft_transcendence account (${username}) was changed to: ${newEmail}.

If you made this change, you can safely ignore this email.

If you DID NOT request or perform this change, please contact an administrator immediately.

Best regards,
The ft_transcendence Team
`;

  const html = `
<div style="font-family: sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
  <h2 style="color: #2b6cb0;">ft_transcendence Security Alert</h2>
  <p>Hello <strong>${username}</strong>,</p>
  <p>The email address associated with your ft_transcendence account was successfully changed to <strong>${newEmail}</strong>.</p>
  <div style="background-color: #f7fafc; padding: 12px; border-left: 4px solid #3182ce; margin: 20px 0;">
    <p style="margin: 0;">If you authorized this change, no further action is needed.</p>
  </div>
  <p style="color: #e53e3e;"><strong>If you did not perform this change</strong>, please contact an administrator immediately.</p>
  <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
  <p style="font-size: 12px; color: #888;">This is an automated system notification.</p>
</div>
`;

  return sendEmail({ to: oldEmail, subject, text, html });
}


