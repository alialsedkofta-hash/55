export function formatCurrencyEGP(amount: number): string {
  return `${amount.toLocaleString('en-US')} ج.م`;
}

export function formatJobsCount(count: number): string {
  if (count === 0) return 'لا توجد فرص';
  if (count === 1) return 'فرصة واحدة متاحة';
  if (count === 2) return 'فرصتان متاحتان';
  if (count <= 10) return `${count} فرص متاحة`;
  return `${count} فرصة متاحة`;
}

export function formatTradesCount(count: number): string {
  if (count === 0) return 'لا توجد مهن';
  if (count === 1) return 'مهنة واحدة';
  if (count === 2) return 'مهنتان';
  if (count <= 10) return `${count} مهن`;
  return `${count} مهنة`;
}

export function toArabicDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}
