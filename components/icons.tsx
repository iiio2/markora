import type { ReactNode } from "react";

/** Decorative only. Put the meaning in text next to the icon. */
const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className="size-6 shrink-0"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

export const HomeIcon = () => (
  <Icon>
    <path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z" />
  </Icon>
);

export const UserIcon = () => (
  <Icon>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 3.5-6 8-6s8 2 8 6" />
  </Icon>
);

export const PencilIcon = () => (
  <Icon>
    <path d="M4 20l1-5L16 4l4 4L9 19zM13.5 6.5l4 4" />
  </Icon>
);

export const BookIcon = () => (
  <Icon>
    <path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14" />
  </Icon>
);

export const AlertIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5v5M12 16v.5" />
  </Icon>
);

export const ClockIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icon>
);

export const FlagIcon = () => (
  <Icon>
    <path d="M6 21V4h12l-3 4 3 4H6" />
  </Icon>
);

export const CloseIcon = () => (
  <Icon>
    <path pathLength={1} d="M6 6l12 12M18 6 6 18" />
  </Icon>
);

export const ChevronIcon = () => (
  <Icon>
    <path d="m6 9 6 6 6-6" />
  </Icon>
);

export const MinusIcon = () => (
  <Icon>
    <path d="M6 12h12" />
  </Icon>
);

export const CheckIcon = () => (
  <Icon>
    <path pathLength={1} d="m5 12.5 4.5 4.5L19 7.5" />
  </Icon>
);
