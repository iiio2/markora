/** Shows that a long request is still running. Announced once, when it starts. */
export const Waiting = ({ pending }: { pending: boolean }) => (
  <output className="w-full text-muted">
    {pending && (
      <>
        This can take up to a minute.
        <span
          aria-hidden="true"
          className="mt-2 block h-2 max-w-56 overflow-hidden rounded-full bg-tint motion-reduce:hidden"
        >
          <span className="block h-full w-1/4 animate-shuttle rounded-full bg-brand" />
        </span>
      </>
    )}
  </output>
);
