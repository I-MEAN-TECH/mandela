import Link from "next/link";
import { buttonClassName, type ButtonSize, type ButtonVariant } from "@mandela/ui";

export function ButtonLink({
  href,
  variant = "secondary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} data-design-action="" className={buttonClassName(variant, size, className)}>
      {children}
    </Link>
  );
}
