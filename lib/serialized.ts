/** What a value looks like after a trip through JSON, where dates become text. */
export type Serialized<T> = T extends Date
  ? string
  : T extends (infer Item)[]
    ? Serialized<Item>[]
    : T extends object
      ? { [Key in keyof T]: Serialized<T[Key]> }
      : T;

export const serialize = <T>(value: T): Serialized<T> => JSON.parse(JSON.stringify(value));
