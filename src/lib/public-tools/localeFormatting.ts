const WEEK_START_FALLBACKS: Readonly<Record<string, number>> = {
  en: 0,
  ar: 6,
};

interface LocaleWeekInfo {
  firstDay: number;
}

type LocaleWithWeekInfo = Intl.Locale & {
  getWeekInfo?: () => LocaleWeekInfo;
  weekInfo?: LocaleWeekInfo;
};

export function localeWeekStart(locale: string): number {
  try {
    const localeInfo = new Intl.Locale(locale) as LocaleWithWeekInfo;
    const firstDay =
      localeInfo.getWeekInfo?.().firstDay ?? localeInfo.weekInfo?.firstDay;
    if (firstDay && firstDay >= 1 && firstDay <= 7) return firstDay % 7;
  } catch {
    // The reviewed locale fallback below handles unsupported locale data.
  }
  return WEEK_START_FALLBACKS[locale.split("-")[0]] ?? 1;
}

export function formatFixedNumber(
  value: number,
  locale: string,
  fractionDigits: number,
): string {
  return value.toLocaleString(locale, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}
