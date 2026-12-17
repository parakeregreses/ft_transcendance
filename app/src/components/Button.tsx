import type { ComponentProps } from "react";

export const buttonBase =
	"cursor-pointer border-2 rounded-lg font-bold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

export const buttonVariants = {
	red:
		"border-red bg-red text-yellow hover:bg-yellow hover:text-red focus-visible:bg-yellow focus-visible:text-red focus-visible:outline-red",
	purple:
		"border-purple bg-purple text-pink hover:bg-pink hover:text-purple focus-visible:bg-pink focus-visible:text-purple focus-visible:outline-dark-blue",
	green:
		"border-green bg-green text-dark-green hover:bg-dark-green hover:text-green focus-visible:bg-dark-green focus-visible:text-green focus-visible:outline-green",
	darkgreen:
		"border-dark-green bg-green text-dark-green hover:bg-dark-green hover:text-green focus-visible:bg-dark-green focus-visible:text-green focus-visible:outline-green",
	// bouton « inversé », pour les fonds violets (ex. SectionCard)
	lavender:
		"border-lavender bg-lavender text-purple hover:bg-purple hover:text-lavender focus-visible:bg-purple focus-visible:text-lavender focus-visible:outline-lavender",
	outline:
		"border-purple bg-white text-purple hover:bg-purple hover:text-pink focus-visible:bg-purple focus-visible:text-pink focus-visible:outline-purple",
	};

type ButtonProps = ComponentProps<"button"> & {
  variant?: keyof typeof buttonVariants;
};

export default function Button({
  variant = "red",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`${buttonBase} ${buttonVariants[variant]} ${className}`}
      {...props}
    />
  );
}