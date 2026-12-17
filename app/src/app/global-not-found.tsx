import './[lang]/globals.css'
import ComicFont from 'next/font/local'
import Image from 'next/image'
import Link from 'next/link'
import Icon from '@/components/Icon'

const comic = ComicFont({
  src: '../../public/fonts/comic.ttf',
  display: 'swap',
  variable: '--font-comic',
})

const messages = [
  { lang: 'en', dir: 'ltr', title: 'Page not found', home: 'Back to home' },
  { lang: 'fr', dir: 'ltr', title: 'Page introuvable', home: "Retour à l'accueil" },
  { lang: 'ur', dir: 'rtl', title: 'صفحہ نہیں ملا', home: 'ہوم پیج پر واپس جائیں' },
] as const

export default function GlobalNotFound() {
  return (
    <html lang="en" className={comic.variable}>
      <body className="min-h-dvh flex flex-col bg-linear-to-b to-white from-light-turquoise">
			<nav
			  aria-label="navigation"
			  className="flex min-h-20 flex-wrap items-center gap-x-10 gap-y-3 bg-dark-blue px-5 py-2 text-yellow"
			>
			  <Link
				href={`/`}
				className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow"
			  >
				<Image
				  src="/img/painthub.png"
				  width={100}
				  height={50}
				  alt="PaintHub"
				/>
			  </Link>
			</nav>
			<main id="main" className="flex flex-1 flex-col items-center gap-8 pt-8 text-center">
	        <Image
            src="/img/not_found.png"
            width={491}
            height={260}
            alt="sad face painting"
            className="h-auto w-full max-w-md"
          />
          {messages.map((m) => (
            <section
              key={m.lang}
              lang={m.lang}
              dir={m.dir}
              className="flex flex-col items-center gap-2"
            >
              <h2 className="text-2xl">{m.title}</h2>
              <Link
                href="/"
                className="rounded px-4 py-2 text-xl underline hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
              >
                {m.home}
              </Link>
            </section>
          ))}
		</main>
		<footer className="bg-dark-green text-white min-h-20 px-4 py-4">
			<div className="flex flex-wrap items-center gap-x-10 gap-y-2">
				<Icon src="/img/white_flower.png"/>
				<Icon src="/img/white_flower.png"/>
			</div>
		</footer>
      </body>
    </html>
  )
}