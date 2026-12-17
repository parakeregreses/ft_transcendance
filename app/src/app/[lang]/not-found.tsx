'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useDictionary } from '@/components/DictionaryProvider'

export default function NotFound() {
  const { lang, dict } = useDictionary()

  return (
	<div className="mx-auto my-8 flex w-full max-w-2xl flex-col items-center gap-6 rounded-lg bg-brown p-6 text-center text-black">
	  <h1 className="text-3xl font-bold md:text-5xl">{dict.notfound.title}</h1>
	  <Image
		loading="eager"
		src="/img/not_found.png"
		width={491}
		height={260}
		alt={dict.notfound.image}
		className="h-auto w-full max-w-md"
	  />
	  <p className="text-lg">{dict.notfound.sorry}</p>
	  <Link
		href={`/${lang}`}
		className="rounded px-4 py-2 text-xl font-bold underline hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
	  >
		{dict.notfound.home}
	  </Link>
	</div>
  )
}