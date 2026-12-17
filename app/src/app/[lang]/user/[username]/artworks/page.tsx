import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { verifyToken, AUTH_COOKIE_NAME } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { pageArtworks } from "@/lib/pagedLists";
import PagedArtworks from "@/components/PagedArtworks";
import SubscribeButton from "../SubscribeButton";
import CancelButton from "../CancelButton";
import Card from '@/components/Card'
import SectionCard from '@/components/SectionCard'
import Avatar from '@/components/Avatar'
import ButtonLink from '@/components/ButtonLink'
import { getDictionary, hasLocale } from '@/lib/dictionaries'

function daysRemaining(end: Date) {
    return Math.max(0, Math.ceil((end.getTime() - Date.now()) / 86_400_000));
}

export default async function UserArtworks({
  params,
}: {
  params: Promise<{ lang: string; username: string }>
}) {
  const { lang, username } = await params
  if (!hasLocale(lang)) notFound()
  const dict = await getDictionary(lang)
    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    const session = token ? await verifyToken(token) : null;

    const user = await prisma.user.findFirst({
        where: { username: { equals: username, mode: "insensitive" } },
        select: {
            id: true,
            username: true,
            avatarUrl: true,
            monetizationStatus: true,
        },
    });
    if (!user) notFound();

    const isAuthor = session?.userId === user.id;
    const subscription = session && !isAuthor
        ? await prisma.subscription.findUnique({
            where: {
                subscriberId_subscribeeId: {
                    subscriberId: session.userId,
                    subscribeeId: user.id,
                },
            },
            select: { currentPeriodEnd: true, cancelAtPeriodEnd: true },
        })
        : null;
    const activeSubscription = subscription && subscription.currentPeriodEnd.getTime() > Date.now()
        ? subscription
        : null;
    const { artworks, hasMore } = await pageArtworks({
        viewerId: session?.userId ?? null,
        authorId: user.id,
        monetizationActive: user.monetizationStatus === "ACTIVE",
        hasSubscription: Boolean(activeSubscription),
    }, null);

return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 md:py-10">
      {/* titre en dehors de la carte */}
      <h1 className="break-words text-3xl font-bold leading-tight text-purple md:text-5xl">
        {dict.user.artworksOf.replace('{username}', user.username)}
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

          <SectionCard
            id="gallery-title"
            title={dict.user.artworks}
            action={
              user.monetizationStatus === 'ACTIVE' && !isAuthor ? (
                <div className="flex flex-col items-start gap-1">
                  {activeSubscription ? (
                    <CancelButton
                      username={user.username}
                      daysLeft={daysRemaining(activeSubscription.currentPeriodEnd)}
                      renewalStopped={activeSubscription.cancelAtPeriodEnd}
                    />
                  ) : (
                    <SubscribeButton username={user.username} />
                  )}
                </div>
              ) : undefined
            }
          >
            {artworks.length === 0 ? (
              <p>{dict.user.noArtwork}</p>
            ) : (
              <PagedArtworks
                author={user.username}
                initialArtworks={artworks}
                initialHasMore={hasMore}
                showSwitch={false}
                switchDisabled
              />
            )}
          </SectionCard>
        </div>
      </Card>
    </div>
  )
}
