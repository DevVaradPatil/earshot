"use client";

import * as m from "motion/react-m";

/**
 * The filled shape behind the selected item in a group. It glides from the old
 * item to the new one. The item itself must be `relative`.
 */
const Highlight: React.FC<{ group: string; className: string }> = ({
  group,
  className,
}) => (
  <m.span
    layoutId={group}
    aria-hidden="true"
    className={`absolute inset-0 ${className}`}
  />
);

export default Highlight;
