export function normalizeName(value, field) {
  const name = typeof value === 'string' ? value.trim() : '';
  const letters = (name.match(/\p{L}/gu) || []).length;
  if (name.length > 50 || letters < 2 || !/^[\p{L}\p{M}' -]+$/u.test(name)) {
    throw Object.assign(new Error(`${field} must contain at least two letters and use only letters, spaces, apostrophes, or hyphens`), { status: 400 });
  }
  return name;
}
