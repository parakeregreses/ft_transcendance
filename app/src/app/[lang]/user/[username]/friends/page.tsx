import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { pageFriends } from "@/lib/pagedLists";
import PagedFriends from "@/components/PagedFriends";
import Card from '@/components/Card'
import SectionCard from '@/components/SectionCard'
import Avatar from '@/components/Avatar'
import ButtonLink from '@/components/ButtonLink'
import { getDictionary, hasLocale } from '@/lib/dictionaries'

type UserFriendsProps = {
    params: Promise<{ lang: string; username: string }>;
};

export default async function UserFriends({ params }: UserFriendsProps) {
  const { lang, username } = await params
  if (!hasLocale(lang)) notFound()
  const dict = await getDictionary(lang)

    const user = await prisma.user.findFirst({
        where: { username: { equals: username, mode: "insensitive" } },
        select: { id: true, username: true, avatarUrl: true },
    });
    if (!user) notFound();

    const { friends, hasMore } = await pageFriends(user.id, null);

return (
  <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 md:py-10">
    {/* titre en dehors de la carte */}
    <h1 className="break-words text-3xl font-bold leading-tight text-purple md:text-5xl">
      {dict.user.friendsOf.replace('{username}', user.username)}
    </h1>

    <Card color="purple" background="lavender">
      <div className="flex flex-col gap-6 p-4 md:p-6">
        {/* avatar + retour au profil */}
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <Avatar src={user.avatarUrl} size={120} alt="" />
          <ButtonLink
            href={`/${lang}/user/${user.username}`}
            variant="purple"
            className="px-4 py-2"
          >
            {dict.user.backToProfile.replace('{username}', user.username)}
          </ButtonLink>
        </div>

        <SectionCard id="friends-title" title={dict.user.friends}>
          {friends.length === 0 ? (
            <p>{dict.user.noFriends}</p>
          ) : (
            <PagedFriends
              username={user.username}
              initialFriends={friends}
              initialHasMore={hasMore}
              listClassName="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3"
              itemClassName="flex flex-col items-center gap-2 rounded border-2 border-purple bg-pink p-3 text-center font-bold text-purple break-words hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender"
              imageClassName="size-20 rounded-full object-cover"
              asList
            />
          )}
        </SectionCard>
      </div>
    </Card>
  </div>
)
}
