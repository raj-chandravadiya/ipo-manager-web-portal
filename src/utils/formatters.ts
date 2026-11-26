export function formatINR(value: number | null | undefined, options?: { showDecimals?: boolean; compact?: boolean }): string {
  if (value === null || value === undefined || isNaN(value)) {
    return '₹0';
  }

  if (options?.compact && Math.abs(value) >= 10000000) {
    return `₹${(value / 10000000).toFixed(2)} Cr`;
  }
  if (options?.compact && Math.abs(value) >= 100000) {
    return `₹${(value / 100000).toFixed(2)}L`;
  }

  const parts = value.toFixed(options?.showDecimals ? 2 : 0).split('.');
  let integerPart = parts[0];
  const decimalPart = parts[1];

  const isNegative = integerPart.startsWith('-');
  if (isNegative) integerPart = integerPart.substring(1);

  let lastThree = integerPart.slice(-3);
  const otherNumbers = integerPart.slice(0, -3);
  if (otherNumbers !== '') {
    lastThree = ',' + lastThree;
  }
  const formattedInteger = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;

  const result = `₹${formattedInteger}${decimalPart ? `.${decimalPart}` : ''}`;
  return isNegative ? `-${result}` : result;
}

export const formatCurrency = formatINR;

export function formatPercent(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || isNaN(value)) {
    return '0.00%';
  }
  return `${value.toFixed(decimals)}%`;
}

export function maskPAN(pan: string | null | undefined): string {
  if (!pan) return 'Not stored';
  if (pan.length !== 10) return pan;
  return `${pan.substring(0, 5)}****${pan.substring(9)}`;
}

export function maskMobile(mobile: string | null | undefined): string {
  if (!mobile) return 'Not stored';
  const clean = mobile.replace(/\D/g, '');
  if (clean.length === 10) {
    return `${clean.substring(0, 2)}••••${clean.substring(6)}`;
  }
  return mobile;
}

export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return '—';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateString;
  }
}

export function formatDateTime(dateString: string | null | undefined): string {
  if (!dateString) return '—';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    const datePart = d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return `${datePart} · ${timePart} IST`;
  } catch {
    return dateString;
  }
}
