// Update these three codes at the start of each new month.
// Each valid code = 10% off. All three stacked = 30% off.
// Works on everything — premade, custom, all add-ons, all file formats.

export const MONTHLY_CODES = [
  'BVNOV1',
  'BVNOV2',
  'BVNOV3',
];

// Checker reward: stored in localStorage as 'bv_checker_expiry' (ISO date string).
// Set when someone runs the Cover Checker with their own image.
// Expires at midnight on the first of the following month.
export const CHECKER_DISCOUNT = 0.10;

export const DISCOUNT_PER_CODE = 0.10; // 10% per monthly code
export const MAX_CODES = 3;
