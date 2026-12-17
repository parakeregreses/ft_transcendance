import Image from 'next/image'

// className : permet de changer la taille affichée (ex. "size-8 lg:size-[50px]")
export default function Icon({
    src,
    alt = '',
    size = 50,
    className,
}: {
    src: string
    alt?: string
    size?: number
    className?: string
}) {
    return <Image src={src} width={size} height={size} alt={alt} className={className} />
}
