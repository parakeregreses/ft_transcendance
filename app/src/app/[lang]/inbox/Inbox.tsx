'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { Socket } from 'socket.io-client'
import { createSocket } from '@/lib/socket'
import Button from '@/components/Button'
import Card from '@/components/Card'
import { FormError, FormField } from '@/components/Form'
import { useDictionary } from '@/components/DictionaryProvider'
import { translateApiError } from '@/lib/translate-error'

interface User {
  id: number
  username: string
  isOnline?: boolean
}

interface Message {
  id?: number
  content: string
  senderId: number
  receiverId: number
  isRead?: boolean
  createdAt?: string
}

interface Conversation {
  user: User
  lastMessage: {
    content: string
  }
  unreadCount: number
}

// cadre commun à tous les états de la page (chargement, erreur, messagerie) :
// titre et sous-titre en dehors des cartes
function Shell({ children }: { children: ReactNode }) {
  const { dict } = useDictionary()
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 md:py-10">
      <div className="flex flex-col gap-1 text-purple">
        <h1 className="text-3xl font-bold md:text-5xl">{dict.inbox.title}</h1>
        <p>{dict.inbox.intro}</p>
      </div>
      {children}
    </div>
  )
}

// carte simple, pour les états chargement / erreur
function MessageCard({ children }: { children: ReactNode }) {
  return (
    <Card color="purple" background="lavender">
      <div className="p-4 md:p-6">{children}</div>
    </Card>
  )
}

export default function Inbox() {
  const { lang, dict } = useDictionary()
  const searchParams = useSearchParams()
  const initialTarget = searchParams.get('withUserId') || searchParams.get('with')

  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [socket, setSocket] = useState<Socket | null>(null)
  const [friends, setFriends] = useState<User[]>([])
  const [friendSearch, setFriendSearch] = useState<string>('')
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedPartner, setSelectedPartner] = useState<User | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [inputText, setInputText] = useState<string>('')
  const [loadError, setLoadError] = useState<boolean>(false)
  // erreur renvoyée par le serveur quand un message est refusé (ex. : vous n'êtes pas amis)
  const [sendError, setSendError] = useState<string>('')
  // dernier message reçu, annoncé aux lecteurs d'écran
  const [incoming, setIncoming] = useState<{ from: string | null; content: string } | null>(null)

  // sur mobile : le sélecteur de conversations est-il déplié ? (toujours visible sur ordinateur)
  const [pickerOpen, setPickerOpen] = useState<boolean>(true)

  const selectedPartnerIdRef = useRef<number | null>(null)
  const partnerNameRef = useRef<string>('')
  const listRef = useRef<HTMLUListElement>(null)
  const chatTitleRef = useRef<HTMLHeadingElement>(null)

  // ouvre une conversation choisie par l'utilisateur : on replie le sélecteur (mobile)
  // et on place le focus sur le titre de la discussion, sinon le focus clavier
  // resterait sur un bouton devenu invisible
  const openConversation = (user: User) => {
    setSelectedPartner(user)
    setPickerOpen(false)
    requestAnimationFrame(() => chatTitleRef.current?.focus())
  }

  useEffect(() => {
    selectedPartnerIdRef.current = selectedPartner?.id ?? null
    partnerNameRef.current = selectedPartner?.username ?? ''
  }, [selectedPartner])

  // nouvelle conversation : on efface l'erreur d'envoi précédente
  useEffect(() => {
    setSendError('')
  }, [selectedPartner?.id])

  // fait défiler la discussion vers le dernier message
  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, selectedPartner?.id])

  // charge la liste des conversations et prévient la barre de navigation
  const loadConversations = async (): Promise<Conversation[]> => {
    try {
      const res = await fetch('/api/messages/conversations')
      if (!res.ok) return []
      const data = await res.json()
      const list: Conversation[] = data.conversations || []
      setConversations(list)
      window.dispatchEvent(new CustomEvent('inbox-unread-updated', { detail: data.totalUnread ?? 0 }))
      return list
    } catch {
      return []
    }
  }

  // utilisateur courant, amis et conversation initiale
  useEffect(() => {
    async function init() {
      try {
        const res = await fetch('/api/users/me')
        if (!res.ok) {
          setLoadError(true)
          return
        }
        const data = await res.json()
        setCurrentUser(data.user)

        let friendList: User[] = []
        const friendsRes = await fetch('/api/friends')
        if (friendsRes.ok) {
          const friendsData = await friendsRes.json()
          friendList = friendsData.friends || []
          setFriends(friendList)
        }

        const list = await loadConversations()

        if (initialTarget) {
          const matchingFriend = friendList.find(
            (f) =>
              String(f.id) === initialTarget ||
              f.username.toLowerCase() === initialTarget.toLowerCase()
          )
          if (matchingFriend) {
            setSelectedPartner(matchingFriend)
            setPickerOpen(false)
          }
        } else if (list.length > 0) {
          setSelectedPartner(list[0].user)
          setPickerOpen(false)
        }
      } catch {
        setLoadError(true)
      }
    }
    init()
  }, [initialTarget])

  // websocket
  useEffect(() => {
    if (!currentUser) return

	const s = createSocket()
   

    s.on('receive_message', (msg: Message) => {
      const activeId = selectedPartnerIdRef.current

      if (msg.senderId !== currentUser.id) {
        setIncoming({
          from: msg.senderId === activeId ? partnerNameRef.current : null,
          content: msg.content,
        })
      }

      if (
        activeId &&
        (msg.senderId === activeId || (msg.senderId === currentUser.id && msg.receiverId === activeId))
      ) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
        if (msg.senderId === activeId) {
          s.emit('mark_as_read', { withUserId: activeId })
        }
      }
      loadConversations()
    })

    s.on('messages_read', (data: { readerId: number }) => {
      if (data.readerId === selectedPartnerIdRef.current) {
        setMessages((prev) =>
          prev.map((m) => (m.senderId === currentUser.id ? { ...m, isRead: true } : m))
        )
      }
      loadConversations()
    })

    s.on('user_status', (data: { userId: number; isOnline: boolean }) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.user.id === data.userId ? { ...c, user: { ...c.user, isOnline: data.isOnline } } : c
        )
      )
      setFriends((prev) =>
        prev.map((f) => (f.id === data.userId ? { ...f, isOnline: data.isOnline } : f))
      )
      setSelectedPartner((prev) =>
        prev && prev.id === data.userId ? { ...prev, isOnline: data.isOnline } : prev
      )
    })

    setSocket(s)
    return () => {
      s.disconnect()
    }
  }, [currentUser])

  // messages de la conversation choisie
  useEffect(() => {
    if (!currentUser || !selectedPartner) return

    async function fetchMessages() {
      try {
        const res = await fetch(`/api/messages?withUserId=${selectedPartner!.id}`)
        if (!res.ok) return
        const data = await res.json()
        if (Array.isArray(data)) {
          setMessages(data)
          if (socket?.connected) {
            socket.emit('mark_as_read', { withUserId: selectedPartner!.id })
            setTimeout(() => loadConversations(), 150)
          }
        }
      } catch {
        // la liste reste telle quelle
      }
    }
    fetchMessages()
  }, [currentUser, selectedPartner?.id, socket])

  const handleSend = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!inputText.trim() || !selectedPartner || !socket) return

    const content = inputText.trim()
    setSendError('')
    setInputText('')

    // le 3e argument est appelé par le serveur avec sa réponse (succès ou erreur)
    socket.emit(
      'send_message',
      { receiverId: selectedPartner.id, content },
      (res: { success?: boolean; code?: string }) => {
        if (!res?.success) {
          setSendError(translateApiError(dict.api_errors, res?.code, dict.inbox.send_error))
          setInputText(content) // on rend le texte pour qu'il ne soit pas perdu
        }
      }
    )
  }

  if (loadError) {
    return (
      <Shell>
        <MessageCard>
          <FormError>{dict.inbox.load_error}</FormError>
        </MessageCard>
      </Shell>
    )
  }

  if (!currentUser) {
    return (
      <Shell>
        <MessageCard>
          <p role="status">{dict.inbox.loading}</p>
        </MessageCard>
      </Shell>
    )
  }

  const presence = (user: User) => (user.isOnline ? dict.inbox.online : dict.inbox.offline)

  const trimmedQuery = friendSearch.trim().toLowerCase()

  const filteredFriends = trimmedQuery
    ? friends.filter((f) => f.username.toLowerCase().includes(trimmedQuery))
    : []

  const filteredConversations = trimmedQuery
    ? conversations.filter((c) => c.user.username.toLowerCase().includes(trimmedQuery))
    : conversations

  const searchStatus = !trimmedQuery
    ? ''
    : filteredFriends.length === 0
      ? dict.inbox.no_friend_found
      : `${filteredFriends.length} ${dict.inbox.friends_found}`

  const incomingText = incoming
    ? incoming.from
      ? `${incoming.from}: ${incoming.content}`
      : dict.inbox.new_message
    : ''

  const firstUnreadIndex = selectedPartner
    ? messages.findIndex((m) => m.senderId === selectedPartner.id && !m.isRead)
    : -1

  return (
    <Shell>
      {/* grille : 1 colonne sur mobile (cartes empilées), 2 colonnes à partir de md (768px).
          Sur ordinateur, les deux cartes ont une hauteur fixe et seules les listes défilent.
          En ourdou (RTL), la grille s'inverse toute seule : le sélecteur passe à droite. */}
      <div className="grid grid-cols-1 gap-6 md:h-[70vh] md:min-h-120 md:grid-cols-[20rem_1fr]">
        {/* ===== carte de gauche : sélecteur de conversations ===== */}
        <Card color="purple" background="lavender">
          <section
            aria-labelledby="conversations-title"
            className="flex min-h-0 flex-1 flex-col gap-4 p-4 md:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="conversations-title" className="text-2xl font-bold">
                {dict.inbox.conversations}
              </h2>
              {/* bouton afficher/masquer : seulement sur mobile (md:hidden) */}
              <Button
                variant="outline"
                className="px-3 py-1 text-sm md:hidden"
                aria-expanded={pickerOpen}
                aria-controls="conversation-picker"
                onClick={() => setPickerOpen((open) => !open)}
              >
                {pickerOpen ? dict.inbox.hide_conversations : dict.inbox.show_conversations}
              </Button>
            </div>

            {/* contenu repliable : caché sur mobile quand pickerOpen est faux,
                toujours affiché à partir de md */}
            <div
              id="conversation-picker"
              className={`${pickerOpen ? 'flex' : 'hidden'} min-h-0 flex-1 flex-col gap-4 md:flex`}
            >
              {/* recherche d'amis */}
              <div role="search" className="flex flex-col gap-3">
                <FormField
                  borderColor="purple"
                  label={dict.inbox.search_friends}
                  hint={dict.inbox.search_hint}
                  type="search"
                  value={friendSearch}
                  onChange={(e) => setFriendSearch(e.target.value)}
                />
                <p role="status" className="sr-only">
                  {searchStatus}
                </p>
                {trimmedQuery && (
                  <ul className="flex flex-col gap-2">
                    {filteredFriends.length === 0 ? (
                      <li>{dict.inbox.no_friend_found}</li>
                    ) : (
                      filteredFriends.map((f) => (
                        <li key={f.id}>
                          <Button
                            variant="purple"
                            className="w-full px-3 py-2 text-start"
                            onClick={() => {
                              openConversation(f)
                              setFriendSearch('')
                            }}
                          >
                            {dict.inbox.chat_with.replace('{username}', f.username)} ({presence(f)})
                          </Button>
                        </li>
                      ))
                    )}
                  </ul>
                )}
              </div>

              {/* liste des conversations : défile à l'intérieur de la carte */}
              {filteredConversations.length === 0 ? (
                <p>{dict.inbox.no_conversations}</p>
              ) : (
                <ul className="-m-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-1">
                  {filteredConversations.map((c) => {
                    const isSelected = selectedPartner?.id === c.user.id
                    return (
                      <li key={c.user.id}>
                        <Button
                          variant={isSelected ? 'purple' : 'outline'}
                          aria-current={isSelected ? 'true' : undefined}
                          className="w-full px-3 py-2 text-start"
                          onClick={() => openConversation(c.user)}
                        >
                          <span className="block">
                            {c.user.username} ({presence(c.user)})
                            {c.unreadCount > 0
                              ? ` — ${dict.inbox.unread_count.replace('{count}', String(c.unreadCount))}`
                              : ''}
                          </span>
                          <bdi className="block truncate font-normal">{c.lastMessage.content}</bdi>
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </section>
        </Card>

        {/* ===== carte de droite : discussion en cours ===== */}
        <Card color="purple" background="lavender">
          <section
            aria-labelledby={selectedPartner ? 'chat-title' : undefined}
            className="flex min-h-0 flex-1 flex-col gap-3 p-4 md:p-6"
          >
            {!selectedPartner ? (
              <p className="m-auto text-center">{dict.inbox.select_prompt}</p>
            ) : (
              <>
                {/* le nom de la personne est un lien vers son profil ; on découpe la phrase autour
                    de {username} car sa place change selon la langue (au début en urdu).
                    tabIndex={-1} : le titre peut recevoir le focus par le code (openConversation)
                    sans être ajouté à l'ordre de tabulation */}
                <h2
                  id="chat-title"
                  ref={chatTitleRef}
                  tabIndex={-1}
                  className="rounded text-2xl font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple"
                >
                  {dict.inbox.chat_title.split('{username}')[0]}
                  <Link
                    href={`/${lang}/user/${selectedPartner.username}`}
                    className="rounded underline hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple"
                  >
                    {selectedPartner.username}
                  </Link>
                  {dict.inbox.chat_title.split('{username}')[1]} ({presence(selectedPartner)})
                </h2>

                {/* sur mobile : hauteur max ; sur ordinateur : prend toute la place restante */}
                <ul
                  ref={listRef}
                  tabIndex={0}
                  aria-label={dict.inbox.messages_label.replace('{username}', selectedPartner.username)}
                  className="flex max-h-90 min-h-40 flex-col gap-2 overflow-y-auto rounded-lg border-2 border-purple bg-white p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple md:max-h-none md:min-h-0 md:flex-1"
                >
                  {messages.length === 0 && <li>{dict.inbox.no_messages}</li>}
                  {messages.map((msg, i) => {
                    const isMe = msg.senderId === currentUser.id
                    return (
                      <li
                        key={msg.id || i}
                        className={`border-s-4 ps-2 ${isMe ? 'border-purple' : 'border-lavender'}`}
                      >
                        {i === firstUnreadIndex && (
                          <p className="mb-1 border-b-2 border-purple pb-1 text-sm font-bold">
                            {dict.inbox.unread_messages}
                          </p>
                        )}
                        <strong>{isMe ? dict.inbox.me : selectedPartner.username}:</strong>{' '}
                        {/* <bdi> : le message garde sa propre direction (LTR ou RTL) selon son
                            premier caractère, au lieu d'hériter du sens de la page */}
                        <bdi className="whitespace-pre-line break-words">{msg.content}</bdi>{' '}
                        {isMe && (
                          <span className="text-sm">
                            ({msg.isRead ? dict.inbox.read : dict.inbox.sent})
                          </span>
                        )}
                      </li>
                    )
                  })}
                </ul>

                <form className="flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={handleSend}>
                  <FormField
                    borderColor="purple"
                    label={dict.inbox.write_message}
                    wrapperClassName="flex-1"
                    type="text"
                    dir="auto"
                    autoComplete="off"
                    value={inputText}
                    onChange={(e) => {
                      setInputText(e.target.value)
                      setSendError('')
                    }}
                  />
                  <Button type="submit" variant="purple" className="px-4 py-2">
                    {dict.inbox.send}
                  </Button>
                </form>
                {/* role="alert" (dans FormError) : l'erreur est lue tout de suite par les lecteurs d'écran */}
                <FormError>{sendError}</FormError>
              </>
            )}
          </section>
        </Card>
      </div>

      {/* annonce des messages reçus pour les lecteurs d'écran */}
      <p role="status" className="sr-only">
        {incomingText}
      </p>
    </Shell>
  )
}
