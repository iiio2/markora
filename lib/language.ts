export type Language = "bn" | "en";

const BANGLA_LETTER = /[\u0980-\u09FF]/;

export const languageOf = (text: string): Language => (BANGLA_LETTER.test(text) ? "bn" : "en");
