// Check a required text field. Returns a message describing the problem, or null if it's fine.
export function checkText(value, label, maxLength) {
  if (value === undefined) return `${label} is required`;
  if (typeof value !== 'string') return `${label} must be text`;
  const length = value.trim().length;
  if (length === 0) return `${label} can't be blank`;
  if (length > maxLength) return `${label} must be ${maxLength} characters or fewer`;
  return null;
}
