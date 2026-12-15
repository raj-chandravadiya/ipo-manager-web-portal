import type { Application } from '@/types';
import { formatDate, formatINR } from './formatters';

export type WhatsAppAppStatus = 'PENDING' | 'ALLOTMENT' | 'LISTED' | 'SETTLED' | 'CLOSED';

/**
 * Normalizes a mobile number for `https://wa.me/{phone}` (digits only, defaults to India +91 for 10-digit numbers).
 */
export function formatWhatsAppPhone(rawMobile?: string | null): string {
  if (!rawMobile) return '';
  const digits = rawMobile.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Resolves the effective status tab/stage for WhatsApp message generation.
 */
export function resolveApplicationWhatsAppStage(
  app: Application,
  explicitTabStatus?: string,
): WhatsAppAppStatus {
  const tab = (explicitTabStatus || '').toUpperCase();
  if (
    tab === 'PENDING' ||
    tab === 'ALLOTMENT' ||
    tab === 'LISTED' ||
    tab === 'SETTLED' ||
    tab === 'CLOSED'
  ) {
    return tab;
  }

  const code = (app.status?.code || '').toUpperCase();
  if (code === 'CLOSED') return 'CLOSED';
  if (code === 'SETTLED' || app.settlementStatus?.code === 'SETTLED') return 'SETTLED';
  if (code === 'LISTED') return 'LISTED';
  if (
    code === 'ALLOTMENT' ||
    code === 'ALLOTTED' ||
    code === 'PARTIALLY_ALLOTTED' ||
    code === 'NOT_ALLOTTED'
  ) {
    return 'ALLOTMENT';
  }
  if ((app.ipo?.status?.code || '').toUpperCase() === 'LISTED' && (app.sharesAllotted || 0) > 0) {
    return 'LISTED';
  }
  return 'PENDING';
}

/**
 * Returns true when the WhatsApp action button should be shown for an application.
 * In `ALLOTMENT` (Allotted / Not Allotted), button appears only after allotment has been checked.
 */
export function canShareWhatsAppForApplication(
  app: Application,
  options?: {
    tabStatus?: string;
    effectiveCheckStatus?: string | null;
    allottedCount?: number;
  },
): boolean {
  const stage = resolveApplicationWhatsAppStage(app, options?.tabStatus);

  if (stage === 'ALLOTMENT') {
    const checkStatus = (options?.effectiveCheckStatus ?? app.allotmentCheck?.status ?? '').toUpperCase();
    const shares = options?.allottedCount ?? app.sharesAllotted ?? 0;
    const code = (app.status?.code || '').toUpperCase();

    return (
      shares > 0 ||
      checkStatus === 'ALLOTTED' ||
      checkStatus === 'NOT_ALLOTTED' ||
      code === 'ALLOTTED' ||
      code === 'PARTIALLY_ALLOTTED' ||
      code === 'NOT_ALLOTTED'
    );
  }

  return true;
}

function computeSaleSettlementSummary(
  app: Application,
  sharesAllotted: number,
  investedAmount: number,
) {
  const sellPrice = app.salePrice ?? 0;
  const grossProfit =
    app.grossProfit != null
      ? Number(app.grossProfit)
      : sellPrice > 0 && sharesAllotted > 0
        ? Number((sharesAllotted * sellPrice - investedAmount).toFixed(2))
        : 0;
  const commissionRate = app.commissionRate ?? 0;
  const commissionAmount =
    app.commissionAmount != null
      ? Number(app.commissionAmount)
      : grossProfit > 0 && commissionRate > 0
        ? Number(((grossProfit * commissionRate) / 100).toFixed(2))
        : 0;
  const netProfit =
    app.netProfit != null
      ? Number(app.netProfit)
      : Number((grossProfit - commissionAmount).toFixed(2));
  const totalReceivable = Number((investedAmount + netProfit).toFixed(2));
  const totalReceivableStr = formatINR(totalReceivable, { showDecimals: true });
  return {
    sellPrice,
    grossProfit,
    commissionRate,
    commissionAmount,
    netProfit,
    totalReceivable,
    totalReceivableStr,
  };
}

/**
 * Builds the status-aware, WhatsApp-formatted (`*bold*`) message for the Demat account holder.
 */
export interface WhatsAppMessageOptions {
  tabStatus?: string;
  effectiveCheckStatus?: string | null;
  allottedCount?: number;
  applicantName?: string | null;
  senderMobileNumber?: string | null;
}

export function buildApplicationWhatsAppMessage(
  app: Application,
  options?: WhatsAppMessageOptions,
): string {
  const stage = resolveApplicationWhatsAppStage(app, options?.tabStatus);
  const holderName = app.dematAccount?.holderName || 'Investor';
  const isThirdParty =
    app.applicationType?.code === 'THIRD_PARTY' ||
    app.dematAccount?.holderType?.code === 'THIRD_PARTY';
  const applicantName = (options?.applicantName ?? app.allotmentCheck?.applicantName ?? '').trim() || null;
  const panNumber = (app.panNumber || app.dematAccount?.panNumber || '').trim().toUpperCase() || null;
  const ipoName = app.ipo?.companyName || 'IPO';
  const symbolPart = app.ipo?.symbol ? ` (${app.ipo.symbol})` : '';
  const ipoTitle = `${ipoName}${symbolPart}`;

  const sharePrice =
    app.ipo?.maxPrice != null && app.ipo.maxPrice > 0
      ? Number(app.ipo.maxPrice)
      : app.appliedAmount && app.sharesApplied
        ? Number(app.appliedAmount) / app.sharesApplied
        : 0;

  const lotsLabel = `${app.lotsApplied} ${app.lotsApplied === 1 ? 'Lot' : 'Lots'}`;
  const category = app.category?.displayName || app.category?.code || 'Retail';
  const appliedAmountStr = formatINR(app.appliedAmount || 0);

  const sharesAllotted = options?.allottedCount ?? app.sharesAllotted ?? 0;
  const investedAmount =
    (app.allottedAmount || 0) > 0
      ? Number(app.allottedAmount)
      : sharesAllotted > 0 && sharePrice > 0
        ? Number((sharesAllotted * sharePrice).toFixed(2))
        : 0;
  const allottedAmountStr = formatINR(investedAmount);

  const openDateStr = app.ipo?.openDate ? formatDate(app.ipo.openDate) : null;
  const closeDateStr = app.ipo?.closeDate ? formatDate(app.ipo.closeDate) : null;
  const allotmentDateRaw = app.ipo?.allotmentDate || app.allotmentDate || null;
  const allotmentDateStr = allotmentDateRaw ? formatDate(allotmentDateRaw) : null;
  const listingDateStr = app.ipo?.listingDate ? formatDate(app.ipo.listingDate) : null;

  switch (stage) {
    case 'PENDING': {
      const lines: string[] = [
        `Hi *${holderName}*,`,
        '',
        `IPO application for *${ipoTitle}* has been applied.`,
        '',
        '*Application Details:*',
        ...(panNumber ? [`• PAN: ${panNumber}`] : []),
        `• Category: ${category}`,
        `• Applied: ${lotsLabel} (${app.sharesApplied} shares)`,
        ...(sharePrice > 0 ? [`• Issue Price: ${formatINR(sharePrice)}`] : []),
        `• Applied Amount: ${appliedAmountStr}`,
        ...(openDateStr && closeDateStr
          ? [`• Issue Window: ${openDateStr} – ${closeDateStr}`]
          : []),
        ...(allotmentDateStr ? [`• Allotment Date: ${allotmentDateStr}`] : []),
        ...(listingDateStr ? [`• Listing Date: ${listingDateStr}`] : []),
        '',
        'We will notify you once allotment is out.',
      ];
      return lines.join('\n');
    }

    case 'ALLOTMENT': {
      const isAllotted = sharesAllotted > 0 || options?.effectiveCheckStatus === 'ALLOTTED';
      if (isAllotted) {
        const lines: string[] = [
          '*Congratulations! IPO is Allotted*',
          '',
          `Hi *${holderName}*,`,
          '',
          isThirdParty && applicantName
            ? `Allotment result for *${ipoTitle}* is out — IPO is allotted on *${applicantName}*.`
            : `Allotment result for *${ipoTitle}* is out.`,
          '',
          '*Allotment Details:*',
          ...(isThirdParty && applicantName ? [`• Applicant Name: ${applicantName}`] : []),
          ...(panNumber ? [`• PAN: ${panNumber}`] : []),
          '• Status: ALLOTTED',
          `• Shares Allotted: ${sharesAllotted} shares`,
          `• Allotted Amount: ${allottedAmountStr}`,
          ...(listingDateStr ? [`• Listing Date: ${listingDateStr}`] : []),
          '',
          '*Important:*',
          `Please keep your Demat account eDIS / TPIN authentication ready before 10:00 AM on ${listingDateStr || 'the listing date'} (if DDPI is not enabled) so shares can be sold smoothly on listing day.`,
        ];
        return lines.join('\n');
      }

      const lines: string[] = [
        '*Bad Luck! Application Not Allotted*',
        '',
        `Hi *${holderName}*,`,
        '',
        `Allotment result for *${ipoTitle}* is out.`,
        '',
        '*Allotment Details:*',
        ...(panNumber ? [`• PAN: ${panNumber}`] : []),
        '• Status: NOT ALLOTTED',
        '• Shares Allotted: 0 shares',
        '',
        'Thank you so much for providing your Demat account for this IPO application. Looking forward to the next one!',
      ];
      return lines.join('\n');
    }

    case 'LISTED': {
      const lines: string[] = [
        `Hi *${holderName}*,`,
        '',
        isThirdParty && applicantName
          ? `Reminder: *${ipoTitle}* (allotted on *${applicantName}*) is listing Today!`
          : `Reminder: *${ipoTitle}* is listing Today!`,
        ...(panNumber ? ['', `• PAN: ${panNumber}`] : []),
        '',
        '*Action Required:*',
        'Please complete your Demat eDIS / TPIN authentication before 10:00 AM (if DDPI is not enabled) so we can sell the allotted shares smoothly without delay.',
      ];
      return lines.join('\n');
    }

    case 'SETTLED': {
      const {
        sellPrice,
        grossProfit,
        commissionRate,
        commissionAmount,
        totalReceivableStr,
      } = computeSaleSettlementSummary(app, sharesAllotted, investedAmount);
      const showCommission = commissionRate > 0 || commissionAmount > 0;
      const payMobile = options?.senderMobileNumber?.trim() || null;

      const lines: string[] = [
        `Hi *${holderName}*,`,
        '',
        `Allotted shares for *${ipoTitle}* have been sold. Below are the final financial details:`,
        '',
        '*Financial Summary:*',
        ...(panNumber ? [`• PAN: ${panNumber}`] : []),
        `• Applied Amount: ${appliedAmountStr}`,
        `• Allotted Capital (${sharesAllotted} shares): ${allottedAmountStr}`,
        ...(sellPrice > 0
          ? [
              `• Sell Price: ${formatINR(sellPrice, { showDecimals: true })}${
                app.saleDate ? ` (${formatDate(app.saleDate)})` : ''
              }`,
            ]
          : []),
        `• Gross Profit: ${grossProfit >= 0 ? '+' : ''}${formatINR(grossProfit, { showDecimals: true })}`,
        ...(showCommission
          ? [`• Commission (${commissionRate}%): ${formatINR(commissionAmount, { showDecimals: true })}`]
          : []),
        `• Total Receivable Amount: *${totalReceivableStr}*`,
        '',
        `Kindly transfer the Total Receivable Amount of *${totalReceivableStr}*${
          payMobile ? ` on mobile number *${payMobile}*` : ' on my mobile number'
        }.`,
        'Thank You!',
      ];
      return lines.join('\n');
    }

    case 'CLOSED': {
      const hasSale = sharesAllotted > 0 && app.salePrice != null && app.salePrice > 0;
      if (hasSale) {
        const { totalReceivableStr } = computeSaleSettlementSummary(
          app,
          sharesAllotted,
          investedAmount,
        );
        return [
          `Hi *${holderName}*,`,
          '',
          `I have received *${totalReceivableStr}* in my bank account for *${ipoTitle}*${panNumber ? ` (PAN: ${panNumber})` : ''}.`,
          '',
          'Thank you so much for sharing your application and cooperating with us!',
        ].join('\n');
      }

      return [
        `Hi *${holderName}*,`,
        '',
        `Thank you so much for sharing your application with us for *${ipoTitle}*${panNumber ? ` (PAN: ${panNumber})` : ''}.`,
        '',
        'Looking forward to applying together in the upcoming IPOs!',
      ].join('\n');
    }
  }
}

export function buildApplicationWhatsAppUrl(
  app: Application,
  options?: WhatsAppMessageOptions,
): string {
  const phone = formatWhatsAppPhone(app.dematAccount?.mobileNumber);
  const message = buildApplicationWhatsAppMessage(app, options);
  const encoded = encodeURIComponent(message);
  return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
