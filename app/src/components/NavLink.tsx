'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Icon from '@/components/Icon'

interface NavLinkProps {
	href: string
	label: string
	icon?: string
	matchPrefix?: boolean // true : /gallery/12 allume aussi "gallery"
}

export default function NavLink({ href, label, icon, matchPrefix = false }: NavLinkProps) {
	const pathname = usePathname()
	const isActive = pathname === href || (matchPrefix && pathname.startsWith(href + '/'))

	return (
		<Link
			href={href}
			className={`flex items-center gap-3 text-sm hover:underline 2xl:w-24 2xl:flex-col 2xl:gap-1 2xl:text-center ${isActive ? 'font-bold underline' : ''}`}
		>
			{/* icône plus petite sur téléphone, taille normale à partir de lg */}
			{icon && <Icon src={icon} className="size-8 2xl:size-[50px]" />}
			{label}
		</Link>
	)
}