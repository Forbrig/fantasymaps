import Link from "next/link";
import type { ComponentProps } from "react";
import styles from "./Button.module.scss";

type Look = "primary" | "secondary" | "quiet";

interface ButtonProps extends ComponentProps<"button"> {
  look?: Look;
}

/** Button — "primary" is the main action of a screen, so use it once. */
export function Button({ look = "secondary", ...props }: ButtonProps) {
  return <button type="button" className={styles[look]} {...props} />;
}

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  look?: Look;
}

/** ButtonLink — looks like a button, but goes to another page. */
export function ButtonLink({ look = "secondary", ...props }: ButtonLinkProps) {
  return <Link className={styles[look]} {...props} />;
}
