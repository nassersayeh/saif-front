import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
const variants = cva(
	"inline-flex items-center justify-center disabled:opacity-50 focus-visible:ring-2",
	{
		variants: { variant: { default: "primary", outline: "outline-button" } },
		defaultVariants: { variant: "default" },
	},
);
export function Button({
	variant,
	asChild,
	className,
	...props
}: ComponentProps<"button"> &
	VariantProps<typeof variants> & { asChild?: boolean }) {
	const Component = asChild ? Slot.Root : "button";
	return (
		<Component
			data-slot="button"
			className={variants({ variant, className })}
			{...props}
		/>
	);
}
