// src/utils/credentialUtils.js
export function generateUserCredentials(firstName, lastName) {
  const cleanFirst = firstName.toLowerCase().replace(/[^a-z0-0]/g, "");
  const cleanLast = lastName.toLowerCase().replace(/[^a-z0-0]/g, "");
  const randomDigits = Math.floor(1000 + Math.random() * 9000);

  const username = `${cleanFirst.charAt(0)}${cleanLast}${randomDigits}`;

  return { username };
}