// Verhoeff checksum, the scheme used for the last digit of an Aadhaar number.
// This validates the *format* only. It does not prove the number exists or
// belongs to the person; that needs a government-approved verification service.

const D: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

const P: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

const INV: readonly number[] = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];

function cell(table: readonly (readonly number[])[], row: number, col: number): number {
  return table[row]?.[col] ?? 0;
}

function digitsReversed(value: string): number[] {
  return value.split('').reverse().map(Number);
}

/** True when the digit string, including its final check digit, passes the Verhoeff test. */
export function isValidVerhoeff(value: string): boolean {
  if (!/^\d+$/.test(value)) return false;
  let checksum = 0;
  digitsReversed(value).forEach((digit, index) => {
    checksum = cell(D, checksum, cell(P, index % 8, digit));
  });
  return checksum === 0;
}

/** Calculates the check digit to append to a digit string. */
export function verhoeffCheckDigit(value: string): number {
  let checksum = 0;
  digitsReversed(value).forEach((digit, index) => {
    checksum = cell(D, checksum, cell(P, (index + 1) % 8, digit));
  });
  return INV[checksum] ?? 0;
}
