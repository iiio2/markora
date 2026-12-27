/** "+1", "−0.5" or "0", with a real minus sign so it lines up and is read correctly. */
export const formatMarks = (marks: number) => {
  if (marks === 0) return "0";
  return marks > 0 ? `+${marks}` : `−${Math.abs(marks)}`;
};

export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Asia/Dhaka" });

/** Always in Dhaka time, so the server and the browser render the same text. */
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

/** Bangla keyboards type Bangla digits, even in number fields. */
export const toLatinDigits = (text: string) =>
  text.replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - "০".charCodeAt(0)));
