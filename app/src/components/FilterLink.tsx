import Link from 'next/link'

interface FilterLinkProps {
	href: string
	label: string
	active: boolean
}

export default function FilterLink({ href, label, active }: FilterLinkProps) {
	return (
		<Link
			href={href}
			aria-current={active ? 'page' : undefined}
			className={`rounded-md border-2 px-3 py-1.5 text-sm ${
				active
					? 'border-purple bg-purple text-lavender'
					: 'border-purple bg-lavender text-purple'
			}`}
		>
			{label}
		</Link>
	)
}