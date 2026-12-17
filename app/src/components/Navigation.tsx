'use client'

import Link from 'next/link'
import Image from 'next/image'
import { FormEvent, KeyboardEvent, useEffect, useRef, useState, Suspense } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { createSocket } from '@/lib/socket'
import type { UserSession } from '@/lib/session'
import Icon from '@/components/Icon'
import NavLink from '@/components/NavLink'
import NavButton from '@/components/NavButton'
import { useDictionary } from '@/components/DictionaryProvider'
import LanguageSwitcher from '@/components/LanguageSwitcher'

interface SearchUserItem {
  id: number
  username: string
  isOnline?: boolean
}

interface NotificationItem {
  id: number
  type: string
  message: string
  link: string | null
  isRead: boolean
  createdAt: string
}

// Pastille avec un nombre : visible pour les yeux, lue en entier par les lecteurs d'écran
// className : placement dans le parent (ex. "self-end")
function Badge({ count, label, className = '' }: { count: number; label: string; className?: string }) {
  if (count <= 0) return null
  return (
    <>
      {/* h-fit : la pastille garde sa hauteur naturelle, même dans un parent flex qui étire ses enfants */}
      <span
        aria-hidden="true"
        className={`ms-1 h-fit rounded-full bg-yellow px-2 text-sm font-bold text-dark-blue ${className}`}
      >
        {count}
      </span>
      <span className="sr-only">
        {count} {label}
      </span>
    </>
  )
}

export default function Navigation({ user }: { user: UserSession | null }) {
  const { lang, dict } = useDictionary()
  const pathname = usePathname()
  const router = useRouter()
  const notifButtonRef = useRef<HTMLButtonElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const navRef = useRef<HTMLElement>(null)
  // page affichée avant le changement : sert à ne pas déplacer le focus au premier chargement
  const previousPathname = useRef<string>(pathname)

  // menu déplié ou non (ne sert que sur téléphone : à partir de lg, il est toujours visible)
  const [menuOpen, setMenuOpen] = useState<boolean>(false)

  const [searchQuery, setSearchQuery] = useState<string>('')
  const [searchResults, setSearchResults] = useState<SearchUserItem[]>([])
  const [unreadMessages, setUnreadMessages] = useState<number>(0)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [unreadNotifications, setUnreadNotifications] = useState<number>(0)
  const [showDropdown, setShowDropdown] = useState<boolean>(false)

  const userId = user?.id

  // à chaque changement de page : on ferme la liste et le menu, et on vide la recherche
  useEffect(() => {
    setShowDropdown(false)
    setMenuOpen(false)
    setSearchQuery('')
    setSearchResults([])

    // Next.js change de page sans recharger : le focus resterait dans la barre (ou retomberait sur <body>
    // si le lien cliqué a disparu). On l'envoie sur <main> pour que le clavier reprenne au début du contenu.
    if (previousPathname.current === pathname) return
    previousPathname.current = pathname
    const active = document.activeElement
    const focusWasInNav = active === document.body || (active !== null && navRef.current?.contains(active))
    if (focusWasInNav) {
      document.getElementById('main')?.focus()
    }
  }, [pathname])

  // chargement initial : messages non lus et notifications
  useEffect(() => {
    if (!userId) {
      setUnreadMessages(0)
      setNotifications([])
      setUnreadNotifications(0)
      return
    }

    fetch('/api/messages/conversations')
      .then((r) => (r.ok ? r.json() : null))
      .then((convData) => {
        if (convData && typeof convData.totalUnread === 'number') {
          setUnreadMessages(convData.totalUnread)
        }
      })
      .catch(() => {})

    fetch('/api/notifications')
      .then((r) => (r.ok ? r.json() : null))
      .then((notifData) => {
        if (notifData) {
          setNotifications(notifData.notifications || [])
          setUnreadNotifications(notifData.unreadCount || 0)
        }
      })
      .catch(() => {})
  }, [userId])

  // recherche d'utilisateurs (attend 250 ms après la dernière frappe)
  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (!trimmed) {
      setSearchResults([])
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(() => {
      fetch(`/api/users?search=${encodeURIComponent(trimmed)}&limit=6`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && Array.isArray(data.users)) {
            setSearchResults(data.users)
          }
        })
        .catch(() => {})
    }, 250)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [searchQuery])

  // la page « inbox » nous prévient quand les messages sont lus
  useEffect(() => {
    const handleUnreadUpdate = (e: Event) => {
      const custom = e as CustomEvent<number>
      if (typeof custom.detail === 'number') {
        setUnreadMessages(custom.detail)
      }
    }
    window.addEventListener('inbox-unread-updated', handleUnreadUpdate)
    return () => {
      window.removeEventListener('inbox-unread-updated', handleUnreadUpdate)
    }
  }, [])

  // websocket : nouveaux messages et notifications en direct
  useEffect(() => {
    if (!userId) return
    const socket = createSocket()

  socket.on('receive_message', (msg: { senderId: number; receiverId: number }) => {
    if (msg.receiverId === userId && !window.location.pathname.includes('/inbox')) {
      setUnreadMessages((prev) => prev + 1)
    }
  })

    socket.on('new_notification', (notif: NotificationItem) => {
      setNotifications((prev) => [notif, ...prev.slice(0, 19)])
      setUnreadNotifications((prev) => prev + 1)
      if (notif.type === 'FRIEND_REQUEST') {
        window.dispatchEvent(new CustomEvent('friendship-updated'))
      }
    })

    return () => {
      socket.disconnect()
    }
  }, [userId, lang])

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (searchResults.length > 0) {
      const targetUsername = searchResults[0].username
      setSearchQuery('')
      setSearchResults([])
      router.push(`/${lang}/user/${targetUsername}`)
    }
  }

  // ouvre/ferme la liste ; à l'ouverture, marque les notifications comme lues
  async function toggleNotifications() {
    const nextOpen = !showDropdown
    setShowDropdown(nextOpen)

    if (nextOpen && unreadNotifications > 0) {
      setUnreadNotifications(0)
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }).catch(() => {})
    }
  }

  // touche Échap : ferme la liste et rend le focus au bouton
  function onNotifKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && showDropdown) {
      setShowDropdown(false)
      notifButtonRef.current?.focus()
      event.stopPropagation() // le menu reste ouvert : seule la liste se ferme
    }
  }

  // touche Échap dans le menu (téléphone) : ferme le menu et rend le focus au bouton « Menu »
  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && menuOpen) {
      setMenuOpen(false)
      menuButtonRef.current?.focus()
    }
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    window.location.assign(`/${lang}`)
  }

  const trimmedQuery = searchQuery.trim()
  const searchStatus = !trimmedQuery
    ? ''
    : searchResults.length === 0
      ? dict.nav.no_user_found
      : `${searchResults.length} ${dict.nav.users_found}`

  // total affiché sur le bouton « Menu », pour voir les nouveautés même menu fermé
  const unreadTotal = unreadMessages + unreadNotifications

  const languageSwitcher = (
    <Suspense fallback={null}>
      <LanguageSwitcher />
    </Suspense>
  )

  return (
    // sticky top-0 : la barre reste en haut de l'écran sur téléphone ; 2xl:static : comportement normal sur ordinateur
    <nav
      ref={navRef}
      aria-label={dict.nav.main}
      className="sticky top-0 z-40 flex min-h-16 flex-wrap items-center gap-x-6 gap-y-3 bg-dark-blue px-5 py-2 text-yellow 2xl:static 2xl:min-h-20"
    >
      <Link
        href={user ? `/${lang}/feed` : `/${lang}`}
        className="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow"
      >
        <Image
          src="/img/painthub.png"
          width={100}
          height={50}
          alt={`PaintHub, ${dict.nav.home}`}
        />
      </Link>

      {/* Bouton « Menu » : visible seulement sur téléphone/tablette (caché à partir de lg) */}
      {user && (
        <button
          ref={menuButtonRef}
          type="button"
          aria-expanded={menuOpen}
          aria-controls="main-menu"
          onClick={() => setMenuOpen((open) => !open)}
          className="ms-auto flex cursor-pointer items-center gap-2 rounded-lg border-2 border-yellow px-3 py-1 hover:bg-yellow hover:text-dark-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow 2xl:hidden"
        >
          {/* trois traits (ou une croix quand le menu est ouvert) : décoratif, le texte « Menu » suffit */}
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
            {menuOpen ? (
              <path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            ) : (
              <path d="M4 7 H20 M4 12 H20 M4 17 H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            )}
          </svg>
          {dict.nav.menu}
          <Badge count={unreadTotal} label={dict.nav.unread_activity} />
        </button>
      )}

      {/* Panneau du menu : replié sur téléphone (hidden), toujours affiché à partir de 2xl, 1536 px (2xl:flex) */}
      {user && (
      <div
        id="main-menu"
        onKeyDown={onMenuKeyDown}
        className={`${menuOpen ? 'flex' : 'hidden'} max-h-[calc(100dvh-5rem)] w-full flex-col gap-5 overflow-y-auto pb-3 2xl:flex 2xl:max-h-none 2xl:w-auto 2xl:flex-1 2xl:flex-row 2xl:flex-wrap 2xl:items-center 2xl:gap-x-6 2xl:gap-y-3 2xl:overflow-visible 2xl:pb-0`}
      >
      {/* Barre de recherche */}
        <div className="relative w-full sm:w-auto">
          <form
            role="search"
            onSubmit={onSearch}
            className="flex items-center gap-2 rounded-lg border-2 border-yellow px-2 py-1 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-yellow sm:w-64"
          >
            {/* loupe un peu plus petite (36 px) pour qu'elle ne touche pas le cadre */}
            <Icon src="/img/search.png" className="size-9" />
            <input
              type="search"
              dir="auto"
              placeholder={dict.nav.search_message}
              aria-label={dict.nav.search}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
        	  className="min-w-0 flex-1 bg-transparent py-1 text-yellow outline-none placeholder:text-gold"
            />
          </form>

          {/* Annonce pour les lecteurs d'écran (toujours présente dans la page) */}
          <p role="status" className="sr-only">
            {searchStatus}
          </p>

          {trimmedQuery && (
            <div className="absolute start-0 top-full z-10 mt-2 w-full min-w-56 rounded-lg border-2 border-purple bg-white p-2 text-purple">
              {searchResults.length === 0 ? (
                <p className="p-2">{dict.nav.no_user_found}</p>
              ) : (
                <ul>
                  {searchResults.map((u) => (
                    <li key={u.id}>
                      <Link
                        href={`/${lang}/user/${u.username}`}
                        onClick={() => {
                          setSearchQuery('')
                          setSearchResults([])
                        }}
                        className="block rounded p-2 hover:bg-lavender focus-visible:outline-2 focus-visible:outline-purple"
                      >
                        {u.username}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

      {/* Menu : 1 colonne sur téléphone, 2 à partir de sm, 4 à partir de lg, une ligne à partir de 2xl.
          (1 seule colonne sur téléphone : la ligne « Messagerie » a besoin de place pour la pastille et la cloche) */}
        <ul className="grid grid-cols-1 items-center gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-4 2xl:flex 2xl:flex-wrap 2xl:gap-5">
          <li>
            <NavLink href={`/${lang}/profile`} label={dict.nav.profile} icon="/img/smiley.png" />
          </li>
          <li>
            <NavLink href={`/${lang}/gallery`} label={dict.nav.gallery} icon="/img/flower.png" />
          </li>
          <li>
            <NavLink href={`/${lang}/friends`} label={dict.nav.friends} icon="/img/heart.png" matchPrefix />
          </li>

          <li className="relative flex items-center">
            <NavLink href={`/${lang}/inbox`} label={dict.nav.inbox} icon="/img/inbox.png" matchPrefix />
            <Badge
              count={unreadMessages}
              label={dict.nav.unread}
              className="2xl:pointer-events-none 2xl:absolute 2xl:-top-1 2xl:end-2 2xl:ms-0 2xl:flex 2xl:min-w-5 2xl:items-center 2xl:justify-center 2xl:px-1.5 2xl:text-xs 2xl:leading-5"
            />
          </li>

          {user.role === 'ADMIN' && (
            <li>
              <NavLink href={`/${lang}/admin/users`} label={dict.nav.admin} icon="/img/yellow_star.png" />
            </li>
          )}
          <li>
            <NavLink href={`/${lang}/settings`} label={dict.nav.settings} icon="/img/sun.png" matchPrefix />
          </li>
          <li>
            <NavButton label={dict.nav.logout} icon="/img/sad.png" onClick={logout} />
          </li>
        </ul>

        {/* notifications + langue : dans le menu pour un utilisateur connecté, poussés à droite sur ordinateur */}
        <div className="flex flex-col items-start gap-3 2xl:ms-auto 2xl:flex-row 2xl:items-center">
          <div className="relative w-full 2xl:w-auto" onKeyDown={onNotifKeyDown}>
            <button
              ref={notifButtonRef}
              type="button"
              aria-label={dict.nav.notifications}
              aria-expanded={showDropdown}
              aria-controls="notifications-list"
              onClick={toggleNotifications}
              className="flex cursor-pointer items-center rounded-full p-1.5 hover:bg-yellow hover:text-dark-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow"
            >
              {/* notifications non lues : le rond se remplit de jaune et le « ! » devient bleu foncé (lisible sur le jaune) */}
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
                <circle
                  cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2"
                  className={unreadNotifications > 0 ? 'fill-yellow' : 'fill-none'}
                />
                <path
                  d="M12 7 V13" fill="none" strokeWidth="2" strokeLinecap="round"
                  className={unreadNotifications > 0 ? 'stroke-dark-blue' : 'stroke-current'}
                />
                <circle
                  cx="12" cy="16.5" r="1"
                  className={unreadNotifications > 0 ? 'fill-dark-blue' : 'fill-current'}
                />
              </svg>
              {/* le nombre n'est plus affiché, mais il reste lu par les lecteurs d'écran */}
              {unreadNotifications > 0 && (
                <span className="sr-only">
                  {unreadNotifications} {dict.nav.unread_notifications}
                </span>
              )}
            </button>

            {showDropdown && (
              <div
                id="notifications-list"
                className="mt-2 w-full max-w-72 rounded-lg border-2 border-purple bg-lavender p-3 text-purple 2xl:absolute 2xl:end-0 2xl:top-full 2xl:z-20 2xl:w-72 2xl:max-w-[90vw]"
              >
                {notifications.length === 0 ? (
                  <p>{dict.nav.notif}</p>
                ) : (
                  <ul>
                    {notifications.map((n) => (
                      <li key={n.id}>
                        {n.link ? (
                          <Link
                            href={`/${lang}${n.link}`}
                            onClick={() => setShowDropdown(false)}
                            className="block rounded p-2 hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-purple"
                          >
                            {n.message}
                          </Link>
                        ) : (
                          <p className="p-2">{n.message}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
          {languageSwitcher}
        </div>
      </div>
      )}

      {/* visiteur non connecté : pas de menu, la langue reste dans la barre */}
      {!user && <div className="ms-auto">{languageSwitcher}</div>}
    </nav>
  )
}