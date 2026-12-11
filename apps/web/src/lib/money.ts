/** Formats an amount held in paise as rupees, for example 50100 becomes "₹501" (or "₹५०१" in Hindi). */
export function formatRupees(paise: number, language: 'en' | 'hi' = 'en'): string {
  return new Intl.NumberFormat(language === 'hi' ? 'hi-IN' : 'en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);
}
