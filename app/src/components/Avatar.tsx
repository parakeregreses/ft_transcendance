import Image from 'next/image'

interface AvatarProps {
	src: string | null
	size?: number
	alt?: string
}

/**
 * @brief avatar rond, quelle que soit la forme de l'image envoyée
 * @details la taille est imposée en largeur ET en hauteur (style), sinon la règle de base de Tailwind
 *          "height: auto" garde les proportions de l'image et un avatar rectangulaire devient une pilule ;
 *          object-cover recadre l'image sur son centre pour remplir le carré, et rounded-full en fait un rond
 */
export default function Avatar({ src, size = 28, alt = '' }: AvatarProps) {
	return (
		<Image
			src={src || '/default-avatar.png'}
			alt={alt}
			width={size}
			height={size}
			style={{ width: size, height: size }}
			className="shrink-0 rounded-full object-cover"
			unoptimized
		/>
	)
}
