export const economyTimezone = process.env.ECONOMY_TIMEZONE ?? "Europe/Paris";

type DateParts = {
  year: number;
  month: number;
  day: number;
};

export function getLocalDateParts(date = new Date(), timeZone = economyTimezone): DateParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone,
    year: "numeric",
  }).formatToParts(date);

  const partValue = (type: keyof DateParts) => {
    const value = parts.find((part) => part.type === type)?.value;

    if (!value) {
      throw new Error(`Unable to read ${type} for ${timeZone}`);
    }

    return Number(value);
  };

  return {
    year: partValue("year"),
    month: partValue("month"),
    day: partValue("day"),
  };
}

export function getDailyStateDate(date = new Date(), timeZone = economyTimezone) {
  const { year, month, day } = getLocalDateParts(date, timeZone);

  return new Date(Date.UTC(year, month - 1, day));
}

export function getDailyStateKey(date = new Date(), timeZone = economyTimezone) {
  const { year, month, day } = getLocalDateParts(date, timeZone);

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function getWeeklyPeriodKey(date = new Date(), timeZone = economyTimezone) {
  const dailyDate = getDailyStateDate(date, timeZone);
  const dayOfWeek = dailyDate.getUTCDay() || 7;
  const thursday = new Date(dailyDate);

  thursday.setUTCDate(dailyDate.getUTCDate() + 4 - dayOfWeek);

  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((thursday.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);

  return `${thursday.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function getPreviousDailyStateKey(date = new Date(), timeZone = economyTimezone) {
  const dailyDate = getDailyStateDate(date, timeZone);

  dailyDate.setUTCDate(dailyDate.getUTCDate() - 1);

  return getDailyStateKey(dailyDate, "UTC");
}

export function getWeekStartDate(date = new Date(), timeZone = economyTimezone) {
  const dailyDate = getDailyStateDate(date, timeZone);
  const dayOfWeek = dailyDate.getUTCDay() || 7;

  dailyDate.setUTCDate(dailyDate.getUTCDate() - dayOfWeek + 1);

  return dailyDate;
}

export function getWeekEndDate(date = new Date(), timeZone = economyTimezone) {
  const weekStart = getWeekStartDate(date, timeZone);
  const weekEnd = new Date(weekStart);

  weekEnd.setUTCDate(weekStart.getUTCDate() + 7);

  return weekEnd;
}

export function getNextResetAt(date = new Date(), timeZone = economyTimezone) {
  const { year, month, day } = getLocalDateParts(date, timeZone);
  const nextLocalMidnightGuess = new Date(Date.UTC(year, month - 1, day + 1));

  return zonedLocalTimeToUtc(
    {
      day: nextLocalMidnightGuess.getUTCDate(),
      month: nextLocalMidnightGuess.getUTCMonth() + 1,
      year: nextLocalMidnightGuess.getUTCFullYear(),
    },
    timeZone,
  );
}

export function getCurrentResetAt(date = new Date(), timeZone = economyTimezone) {
  const parts = getLocalDateParts(date, timeZone);

  return zonedLocalTimeToUtc(parts, timeZone);
}

function zonedLocalTimeToUtc(parts: DateParts, timeZone: string) {
  const utcGuess = Date.UTC(parts.year, parts.month - 1, parts.day);
  const offset = getTimeZoneOffsetMs(new Date(utcGuess), timeZone);

  return new Date(utcGuess - offset);
}

function getTimeZoneOffsetMs(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone,
    timeZoneName: "shortOffset",
  }).formatToParts(date);
  const zoneName = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  const match = zoneName.match(/^GMT([+-])(\d{1,2})(?::(\d{2}))?$/);

  if (!match) {
    return 0;
  }

  const hours = Number(match[2]);
  const minutes = Number(match[3] ?? "0");
  const sign = match[1] === "-" ? -1 : 1;

  return sign * ((hours * 60 + minutes) * 60 * 1000);
}
