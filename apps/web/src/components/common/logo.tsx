import { Link } from "@tanstack/react-router";

type LogoProps = {
  className?: string;
};

export function Logo({ className = "" }: LogoProps) {
  return (
    <Link to="/dashboard" className={`inline-flex items-center w-auto ${className}`}>
      <img
        src="/logo-dark.svg"
        alt="WK"
        className="h-6 w-auto dark:hidden"
      />
      <img
        src="/logo-light.svg"
        alt="WK"
        className="hidden h-6 w-auto dark:block"
      />
    </Link>
  );
}
