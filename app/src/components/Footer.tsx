'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Icon from '@/components/Icon'
import { useDictionary } from '@/components/DictionaryProvider'

// un lien du footer : la fleur et le texte sont dans le même lien, donc tous les deux cliquables
function FooterLink({ href, label }: { href: string; label: string }) {
	const pathname = usePathname()
	const isActive = pathname === href

	return (
		<Link
			href={href}
			aria-current={isActive ? 'page' : undefined}
			className={`flex flex-col items-center gap-1 rounded text-center text-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:w-24 ${isActive ? 'font-bold underline' : ''}`}
		>
			{/* alt vide : le texte du lien suffit pour les lecteurs d'écran */}
			<Icon src="/img/white_flower.png" className="size-8 lg:size-[50px]" />
			{label}
		</Link>
	)
}

export default function Footer() {
	const { lang, dict } = useDictionary()

	// sur téléphone : les deux liens côte à côte, chacun sur la moitié de la largeur (flex-1),
	// sans retour à la ligne de la liste ; à partir de sm : alignés à gauche
	return (
	<footer className="bg-dark-green text-white min-h-20 px-4 py-4">
		<ul className="flex items-start justify-center gap-4 sm:justify-start sm:gap-x-10">
			<li className="flex flex-1 justify-center sm:flex-none">
				<FooterLink href={`/${lang}/privacy_policy`} label={dict.footer.privacy_policy} />
			</li>
			<li className="flex flex-1 justify-center sm:flex-none">
				<FooterLink href={`/${lang}/terms_of_service`} label={dict.footer.tos} />
			</li>
		</ul>
	</footer>
)}
