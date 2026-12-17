import type { ReactNode } from 'react'
import Card from '@/components/Card'

// deux styles de sous-carte :
// - purple : fond violet, texte lavande (utiliser les boutons variant="lavender" dedans)
// - lavender : fond lavande, texte violet (pour les formulaires, qui sont violets)
const tones = {
	purple: { background: 'purple', text: 'text-lavender' },
	lavender: { background: 'lavender', text: 'text-purple' },
} as const

interface SectionCardProps {
	id: string // id du titre, relié à la section pour les lecteurs d'écran
	title: string
	action?: ReactNode // bouton optionnel affiché à droite du titre
	tone?: keyof typeof tones
	children: ReactNode
}

/**
 * @brief sous-carte avec un titre de niveau 2, utilisée dans les pages profil, galerie, amis et réglages
 * @details la carte prend toute la hauteur disponible : un bouton en "mt-auto" reste aligné en bas
 */
export default function SectionCard({ id, title, action, tone = 'purple', children }: SectionCardProps) {
	return (
		<Card color="purple" background={tones[tone].background}>
			<section aria-labelledby={id} className={`flex flex-1 flex-col gap-4 p-4 md:p-5 ${tones[tone].text}`}>
				<div className="flex flex-wrap items-center justify-between gap-3">
					<h2 id={id} className="text-xl font-bold md:text-2xl">
						{title}
					</h2>
					{action}
				</div>
				{children}
			</section>
		</Card>
	)
}
