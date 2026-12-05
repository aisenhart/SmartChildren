export function formatBillingDate(value) {
  if (!value) return "—";
  const [date] = value.split(/[T ]/);
  return date.replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$2/$3/$1");
}

function paymentDateValue(value) {
  const date = String(value || "").trim();

  if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(date)) {
    let [month, day, year] = date.split(/[-/]/).map(Number);
    if (month > 12) [month, day] = [day, month];
    return new Date(year, month - 1, day).getTime();
  }

  return Date.parse(date) || 0;
}

export function sortPaymentHistory(paymentHistory) {
  return [...paymentHistory].sort((a, b) =>
    paymentDateValue(b.paidOn || b.dueOn || b.date) - paymentDateValue(a.paidOn || a.dueOn || a.date)
  );
}
