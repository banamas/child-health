// Номера Казахстана: +7 7XX XXX XX XX. Принимаем 87…, 77…, +77… и с пробелами.
export function normalizeKzPhone(input: string): string | null {
  let d = input.replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("8")) d = "7" + d.slice(1);
  if (d.length === 10) d = "7" + d;
  if (d.length !== 11 || !d.startsWith("77")) return null;
  return "+" + d;
}

// +77011234567 → +7 701 123 45 67
export function formatKzPhone(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (d.length !== 11) return phone;
  return `+7 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9, 11)}`;
}
