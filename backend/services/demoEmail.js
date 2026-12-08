import nodemailer from 'nodemailer';

const transport = nodemailer.createTransport(
  { host: '127.0.0.1', port: 1025, secure: false, socketTimeout: 10000 },
  { from: 'Smart Children <no-reply@smartchildren.test>' },
);

async function send(to, subject, text) {
  try {
    await transport.sendMail({ to: { address: to, name: '' }, subject, text });
  } catch {
    throw Object.assign(new Error('The demo inbox is unavailable. Please try again.'), { status: 503 });
  }
}

export const demoEmail = {
  sendVerificationCode(to, code) {
    return send(to, 'Your Smart Children sign-in code', `Your sign-in code is ${code}. It expires in five minutes.`);
  },
  sendAccountCredentials(to, username, temporaryPassword) {
    return send(to, 'Your Smart Children account is ready',
      `Username: ${username}\nTemporary password: ${temporaryPassword}\n\nSign in and change your password on your first visit.`);
  },
};
