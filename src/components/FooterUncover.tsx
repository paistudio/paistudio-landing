import type { ReactNode } from "react";

type FooterUncoverProps = {
  children: ReactNode;
};

/**
 * Plain pass-through. Used to wrap `<FinalCtaFooter />` across every page
 * so it reads as "the footer gets an uncover effect" at each call site —
 * but `FinalCtaFooter` registers itself with the scroll driver directly
 * (see its own doc comment for why: a `cloneElement(children, { ref })`
 * injected from here never actually attached). Kept as a no-op rather than
 * removed outright so the ~19 existing `<FooterUncover><FinalCtaFooter />
 * </FooterUncover>` call sites don't all need editing.
 */
export function FooterUncover({ children }: FooterUncoverProps) {
  return <>{children}</>;
}
