/** Uses a real minus sign, so negative scores line up and are read correctly. */
export const formatNumber = (value: number) => String(value).replace("-", "−");

/** "+1", "−0.5" or "0". */
export const formatMarks = (marks: number) => (marks > 0 ? `+${marks}` : formatNumber(marks));

/** "59:07", or "1:00:00" from an hour up. Rounded up, so it reaches zero only when time is up. */
export const formatDuration = (milliseconds: number) => {
  const total = Math.ceil(milliseconds / 1000);
  const [hours, minutes, seconds] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
};

export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Dhaka" });

/** Always in Dhaka time, so the server and the browser render the same text. */
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Dhaka",
});

export const formatTime = (iso: string) => timeFormat.format(new Date(iso));

/** Bangla keyboards type Bangla digits, even in number fields. */
export const toLatinDigits = (text: string) =>
  text.replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - "০".charCodeAt(0)));

/** A number typed into a form. Null when empty, and NaN when it is not a number. */
export const readNumber = (values: FormData, name: string) => {
  const text = toLatinDigits(String(values.get(name) ?? "").trim());
  return text === "" ? null : Number(text);
};
