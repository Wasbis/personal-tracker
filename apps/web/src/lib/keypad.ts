// Pure logic of the amount keypad (docs/04 section 4: keypad numerik, simpan integer).
export const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", "del"] as const;
export type KeypadKey = (typeof KEYPAD_KEYS)[number];

/** Max digits kept in the amount (matches the 15 digit cap of formatMoneyInput, with room for the Rupiah safe integer). */
export const KEYPAD_MAX_DIGITS = 12;

/** Apply one key press to the digit string. Returns the same string when the key is ignored (too many digits). */
export function applyKey(digits: string, key: KeypadKey, maxDigits = KEYPAD_MAX_DIGITS): string {
  if (key === "del") return digits.slice(0, -1);
  const next = (digits + key).replace(/^0+/, "");
  return next.length > maxDigits ? digits : next;
}

/** True when pressing the key changes nothing because the limit is reached. */
export function isBlocked(digits: string, key: KeypadKey, maxDigits = KEYPAD_MAX_DIGITS): boolean {
  return key !== "del" && applyKey(digits, key, maxDigits) === digits && !/^0*$/.test(digits + key);
}
