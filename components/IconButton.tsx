import type { IconType } from "react-icons";
import { twMerge } from "tailwind-merge";

interface IconButtonProps extends React.ComponentProps<"button"> {
  icon: IconType;
  /** Read out by screen readers, so it is required. */
  label: string;
  size?: number;
}

const IconButton: React.FC<IconButtonProps> = ({
  icon: Icon,
  label,
  size = 22,
  className,
  ...props
}) => (
  <button
    type="button"
    aria-label={label}
    className={twMerge(
      "flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition hover:text-content active:scale-90 disabled:opacity-30",
      className
    )}
    {...props}
  >
    <Icon size={size} aria-hidden="true" />
  </button>
);

export default IconButton;
