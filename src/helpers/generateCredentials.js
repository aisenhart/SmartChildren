export function generateUserCredentials(firstName, lastName, users = []) {
  const cleanFirst = firstName.toLowerCase().replace(/[^a-z]/g, "");
  const cleanLast = lastName.toLowerCase().replace(/[^a-z]/g, "");
  const start = Math.floor(Math.random() * 100);

  for (let offset = 0; offset < 100; offset++) {
    const digits = String((start + offset) % 100).padStart(2, "0");
    const username = `${cleanFirst.charAt(0)}${cleanLast}${digits}`;

    if (!users.some((user) => user.username.toLowerCase() === username)) {
      return { username };
    }
  }

  throw new Error("All two-digit usernames for this name are already in use.");
}
