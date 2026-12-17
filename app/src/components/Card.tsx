const colors = {
    purple: 'border-purple text-purple',
    red: 'border-red text-red',
	darkgreen: 'border-dark-green text-dark-green'
}

const backgrounds = {
    white: 'bg-white',
    purple: 'bg-purple',
    red: 'bg-red',
	lavender: 'bg-lavender',
    yellow: 'bg-yellow',
	darkgreen: 'bg-dark-green',
	pink: 'bg-pink',
	green: 'bg-green'
}

type CardColor = keyof typeof colors
type CardBackground = keyof typeof backgrounds

export default function Card({
    children,
    color = 'purple',
    background = 'white',
}: {
    children: React.ReactNode
    color?: CardColor
    background?: CardBackground
}) {
    return (
        <div
            className={`flex h-full flex-col overflow-hidden rounded-lg border-2 ${backgrounds[background]} ${colors[color]}`}
        >
            {children}
        </div>
    )
}
