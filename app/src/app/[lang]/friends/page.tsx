import Link from "next/link";
import Avatar from "@/components/Avatar";
import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { verifyToken, AUTH_COOKIE_NAME } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { pageFriends } from "@/lib/pagedLists";
import PagedFriends from "@/components/PagedFriends";
import RequestActions from "./RequestActions";
import Card from "@/components/Card";
import SectionCard from "@/components/SectionCard";
import { getDictionary, hasLocale } from "@/lib/dictionaries";

type RequestItem = {
    friendshipId: number; // adapte le type à ton schéma Prisma (string si c'est un uuid)
    user: { id: number; username: string; avatarUrl: string | null };
};

// Une liste de demandes (utilisée pour les demandes reçues ET envoyées)
function RequestList({
    requests,
    kind,
    lang,
}: {
    requests: RequestItem[];
    kind: "incoming" | "outgoing";
    lang: string;
}) {
    return (
        <ul className="flex flex-col gap-3">
            {requests.map((request) => (
                <li
                    key={request.friendshipId}
                    className="flex flex-wrap items-center justify-between gap-2"
                >
                    <Link
                        href={`/${lang}/user/${request.user.username}`}
                        className="flex min-w-0 items-center gap-2 rounded hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender"
                    >
                        {/* alt vide : le nom est écrit juste à côté */}
                        <Avatar src={request.user.avatarUrl} size={36} alt="" />
                        <span>{request.user.username}</span>
                    </Link>
                    <RequestActions friendshipId={request.friendshipId} kind={kind} />
                </li>
            ))}
        </ul>
    );
}

export default async function Friends({
    params,
}: {
    params: Promise<{ lang: string }>;
}) {
    const { lang } = await params;
    if (!hasLocale(lang)) notFound();
    const dict = await getDictionary(lang);

    const cookieStore = await cookies();
    const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    const session = token ? await verifyToken(token) : null;
    if (!session) redirect(`/${lang}?logout=1`);

    const me = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { username: true },
    });
    if (!me) redirect(`/${lang}?logout=1`);

    const { friends, hasMore } = await pageFriends(session.userId, null);

    const pending = await prisma.friendship.findMany({
        where: {
            status: "PENDING",
            OR: [
                { requesterId: session.userId },
                { addresseeId: session.userId },
            ],
        },
        include: {
            requester: { select: { id: true, username: true, avatarUrl: true } },
            addressee: { select: { id: true, username: true, avatarUrl: true } },
        },
        orderBy: { createdAt: "desc" },
    });
    const received = pending
        .filter((friendship) => friendship.addresseeId === session.userId)
        .map((friendship) => ({ friendshipId: friendship.id, user: friendship.requester }));
    const sent = pending
        .filter((friendship) => friendship.requesterId === session.userId)
        .map((friendship) => ({ friendshipId: friendship.id, user: friendship.addressee }));

    return (
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 md:py-10">
            {/* titre en dehors de la carte */}
            <h1 className="text-3xl font-bold text-purple md:text-5xl">{dict.friends.title}</h1>

            <Card color="purple" background="pink">
                {/* sous-cartes : l'une sous l'autre sur téléphone, 2 colonnes à partir de md */}
                <div className="flex flex-col gap-6 p-4 md:flex-row md:items-start md:p-6">
                    {/* Gauche : demandes reçues puis envoyées */}
                    <div className="flex flex-col gap-6 md:w-2/5">
                        <SectionCard id="received-title" title={dict.friends.received}>
                            {received.length === 0 && <p>{dict.friends.no_received}</p>}
                            <RequestList requests={received} kind="incoming" lang={lang} />
                        </SectionCard>

                        <SectionCard id="sent-title" title={dict.friends.sent}>
                            {sent.length === 0 && <p>{dict.friends.no_sent}</p>}
                            <RequestList requests={sent} kind="outgoing" lang={lang} />
                        </SectionCard>
                    </div>

                    {/* Droite : la liste d'amis */}
                    <div className="md:flex-1">
                        <SectionCard id="friends-title" title={dict.friends.list}>
                            {friends.length === 0 && <p>{dict.friends.no_friends}</p>}
                            {friends.length > 0 && (
                                <PagedFriends
                                    username={me.username}
                                    initialFriends={friends}
                                    initialHasMore={hasMore}
                                    listClassName="grid grid-cols-2 gap-4 lg:grid-cols-3"
                                    itemClassName="flex min-w-0 flex-col items-center gap-2 break-words rounded-lg border-2 border-lavender p-3 text-center hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender"
                                    imageClassName="size-10 shrink-0 rounded-full object-cover"
                                />
                            )}
                        </SectionCard>
                    </div>
                </div>
            </Card>
        </div>
    );
}