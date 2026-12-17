import Icon from '@/components/Icon'

interface NavButtonProps {
	label: string
	icon?: string
	onClick: () => void
}

export default function NavButton({ label, icon, onClick }: NavButtonProps) {
	return (
		<button
			type="button"
			onClick={onClick}
			className="flex cursor-pointer items-center gap-3 text-sm hover:underline 2xl:w-24 2xl:flex-col 2xl:gap-1 2xl:text-center">
			{icon && <Icon src={icon} className="size-8 2xl:size-[50px]" />}
			{label}
		</button>
	)
}