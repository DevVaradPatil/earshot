import { twMerge } from "tailwind-merge";

const VARIANTS = {
  primary: "bg-primary text-on-primary hover:opacity-85",
  secondary: "bg-raised text-content hover:bg-hover",
  ghost: "text-muted hover:bg-raised hover:text-content",
};

/** Shared with links that should look like buttons. */
export const buttonClass = (
  variant: keyof typeof VARIANTS = "primary",
  className?: string
) =>
  twMerge(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 font-semibold transition active:scale-96 disabled:cursor-not-allowed disabled:opacity-50",
    VARIANTS[variant],
    className
  );

interface ButtonProps extends React.ComponentProps<"button"> {
  variant?: keyof typeof VARIANTS;
}

const Button: React.FC<ButtonProps> = ({
  variant,
  className,
  type = "button",
  ...props
}) => <button type={type} className={buttonClass(variant, className)} {...props} />;

export default Button;
