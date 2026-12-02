import { createHmac, randomBytes, randomInt } from 'node:crypto';

const lifetime = 5 * 60 * 1000;
const resendDelay = 30 * 1000;

function challengeError() {
  return Object.assign(new Error('This code is invalid or expired. Try again or sign in for a new code.'), { status: 401 });
}

function codeHash(token, code) {
  return createHmac('sha256', token).update(code).digest('hex');
}

function issueCode(token, challenge, now) {
  let code;
  let hash;
  do {
    code = String(randomInt(10000)).padStart(4, '0');
    hash = codeHash(token, code);
  } while (hash === challenge.hash);
  challenge.hash = hash;
  challenge.sentAt = now;
  challenge.expiresAt = now + lifetime;
  return code;
}

// Verification consumes the pending sign-in synchronously before database work begins.
export class LoginChallenges {
  #pending = new Map();

  constructor({ now = () => Date.now(), capacity = 1000 } = {}) {
    this.now = now;
    this.capacity = capacity;
  }

  start(user) {
    const now = this.now();
    for (const [token, challenge] of this.#pending) {
      if (challenge.expiresAt <= now) this.#pending.delete(token);
    }
    if (this.#pending.size >= this.capacity) {
      throw Object.assign(new Error('Too many pending sign-ins. Please try again in a few minutes.'), { status: 429 });
    }
    const token = randomBytes(32).toString('base64url');
    const challenge = { username: user.Username, email: user.Email, passwordHash: user.PasswordHash, attempts: 5 };
    const code = issueCode(token, challenge, now);
    this.#pending.set(token, challenge);
    return { token, code };
  }

  current(token) {
    const challenge = this.#pending.get(token);
    if (!challenge || challenge.expiresAt <= this.now()) {
      this.#pending.delete(token);
      throw challengeError();
    }
    return challenge;
  }

  renew(token) {
    const challenge = this.current(token);
    const now = this.now();
    if (now < challenge.sentAt + resendDelay) {
      throw Object.assign(new Error('Please wait 30 seconds before requesting another code.'), { status: 429 });
    }
    return issueCode(token, challenge, now);
  }

  consume(token, code) {
    const challenge = this.current(token);
    if (challenge.hash !== codeHash(token, code)) {
      challenge.attempts--;
      if (challenge.attempts === 0) this.#pending.delete(token);
      throw challengeError();
    }
    this.#pending.delete(token);
    return challenge;
  }

  cancel(token) {
    this.#pending.delete(token);
  }

  cancelForUser(username) {
    for (const [token, challenge] of this.#pending) {
      if (challenge.username.toLowerCase() === username.toLowerCase()) this.#pending.delete(token);
    }
  }
}
