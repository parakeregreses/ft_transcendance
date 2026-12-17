import type { Metadata } from "next";
import ComicFont from 'next/font/local'
import "./globals.css";
import Navigation from '@/components/Navigation'
import Footer from '@/components/Footer'
import { getSession } from '@/lib/session'
import type { ReactNode } from 'react'
import { isLocale, LOCALES } from '@/lib/i18n'
import { getDictionary } from '@/lib/dictionaries'
import { DictionaryProvider } from '@/components/DictionaryProvider'
import { notFound } from 'next/navigation'
import { Noto_Nastaliq_Urdu } from 'next/font/google'

const urdu = Noto_Nastaliq_Urdu({
  subsets: ['arabic'],
  display: 'swap',
  variable: '--font-urdu',
  preload: false,   // ne pas précharger la police sur les pages en français/anglais
})

export async function generateStaticParams() {
    return LOCALES.map((lang) => ({ lang }))
}

const comic = ComicFont({
	src: '../../../public/fonts/comic.ttf',
	display: 'swap',
	variable: '--font-comic'
})

export async function generateMetadata(
  { params }: { params: Promise<{ lang: string }> }
): Promise<Metadata> {
  const { lang } = await params
  if (!isLocale(lang)) return {}
  const dict = await getDictionary(lang)
  return {
    title: { default: dict.metadata.title, template: '%s | Painthub' },
    description: dict.metadata.description,
    keywords: ["MS-Paint", "digital art", "pixel art", "Painthub", "42 ft_transcendence"],
    openGraph: {
      title: dict.metadata.title,
      description: dict.metadata.description,
      siteName: "Painthub",
      type: "website",
    },
    alternates: {
      languages: {
        en: "/en",
        fr: "/fr",
        ur: "/ur",
      },
    },
  }
}

export default async function RootLayout({
    children,
    params,
}: Readonly<{
    children: ReactNode
    params: Promise<{ lang: string }>
}>) {
    const { lang } = await params
    if (!isLocale(lang)) notFound()
	const dict = await getDictionary(lang)
    let user = null
    try {
      user = await getSession()
    } catch (error) {
      console.error('[RootLayout] Failed to load session:', error)
    }
return (
	<html lang={lang} dir={lang === 'ur' ? 'rtl' : 'ltr'} className={`${comic.variable} ${urdu.variable}`}>
		<body className="min-h-dvh flex flex-col bg-linear-to-b from-light-turquoise to-turquoise">
			<a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-yellow focus:px-4 focus:py-2 focus:font-bold focus:text-red">
				{dict.nav.skip_to_content}
			</a>
			<DictionaryProvider lang={lang} dict={dict}>
				<Navigation user={user}/>
				<main id="main" tabIndex={-1} className="flex-1">{children}</main>
				<Footer/>
			</DictionaryProvider>
		</body>
	</html>
)
}
