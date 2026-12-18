import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "dark";
  size?: "sm" | "md" | "lg";
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171916] disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-[#d9ff5b] text-[#171916] hover:bg-[#c9ef49]",
        variant === "secondary" &&
          "border border-[#d6d8d0] bg-white text-[#171916] hover:bg-[#f4f4ef]",
        variant === "ghost" && "text-[#4f534c] hover:bg-black/5 hover:text-[#171916]",
        variant === "dark" && "bg-[#171916] text-white hover:bg-[#30332e]",
        size === "sm" && "px-4 text-xs",
        size === "md" && "px-5 text-sm",
        size === "lg" && "min-h-12 px-6 text-sm",
        className,
      )}
      {...props}
    />
  );
}
