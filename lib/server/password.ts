import { compare, hash as bcryptHash } from "bcryptjs";

const COST = 10;

/** Compared against when an email is unknown, so timing does not reveal which emails exist. */
const placeholderHash = bcryptHash("no account uses this value", COST);

export const hashPassword = (password: string) => bcryptHash(password, COST);

export const verifyPassword = async (password: string, hash: string | undefined) => {
  const matches = await compare(password, hash ?? (await placeholderHash));
  return hash !== undefined && matches;
};
