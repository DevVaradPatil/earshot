import { twMerge } from "tailwind-merge";

const Input: React.FC<React.ComponentProps<"input">> = ({ className, ...props }) => (
  <input
    className={twMerge(
      "min-h-11 w-full rounded-lg border border-line bg-raised px-4 py-2 text-content placeholder:text-subtle file:mr-3 file:border-0 file:bg-transparent file:font-semibold file:text-content disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
);

interface FieldProps extends React.ComponentProps<"input"> {
  id: string;
  label: string;
}

/** An input with its label above it. */
export const Field: React.FC<FieldProps> = ({ label, ...props }) => (
  <div>
    <label htmlFor={props.id} className="mb-1 block text-sm font-medium">
      {label}
    </label>
    <Input {...props} />
  </div>
);

export default Input;
