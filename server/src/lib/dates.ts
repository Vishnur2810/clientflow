const DAY = 86_400_000;

/** Today's calendar date in the company's timezone, as UTC midnight (how PostgreSQL DATE values are read). */
export function today(): Date {
  const timeZone = process.env.APP_TIMEZONE || 'Asia/Kolkata';
  const text = new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
  return new Date(`${text}T00:00:00.000Z`);
}

export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY);

export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

export const displayDate = (date: Date) =>
  date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
