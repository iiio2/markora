import Link from "next/link";
import type { ComponentProps } from "react";

const variants = {
  primary: "bg-ink text-paper hover:bg-ink/85 active:bg-ink/75",
  /** For navy boards. */
  signal: "bg-edge text-ink hover:bg-edge/85 active:bg-edge/75",
  secondary: "border border-outline bg-paper text-ink hover:bg-tint active:border-ink",
};

type Variant = { variant?: keyof typeof variants };

const classFor = (variant: keyof typeof variants, className = "") =>
  `inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 py-2 text-center text-lg font-semibold transition-[color,background-color,border-color,scale] duration-150 active:scale-[0.97] motion-reduce:active:scale-100 aria-disabled:scale-100 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 ${variants[variant]} ${className}`;

type ButtonProps = ComponentProps<"button"> & Variant & { pending?: boolean };

/**
 * While pending, the button stays focusable and only looks disabled, so keyboard users keep their
 * place. The submit handler must ignore repeated clicks.
 */
export const Button = ({
  variant = "primary",
  type = "button",
  pending = false,
  className,
  ...props
}: ButtonProps) => (
  <button
    // oxlint-disable-next-line react/button-has-type
    type={type}
    aria-disabled={pending || undefined}
    className={classFor(variant, className)}
    {...props}
  />
);

export const ButtonLink = ({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & Variant) => (
  <Link className={classFor(variant, className)} {...props} />
);
