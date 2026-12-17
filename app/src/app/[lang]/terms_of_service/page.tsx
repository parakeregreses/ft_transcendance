import Link from 'next/link';
import Card from '@/components/Card';
import RichText from '@/components/RichText';
import { notFound } from 'next/navigation';
import { getDictionary, hasLocale } from '@/lib/dictionaries';

interface TermsOfServiceProps {
  params: Promise<{ lang: string }>;
}

/**
 * @brief translated metadata (title and description) of the terms of service page
 * @param props route params containing active locale
 * @return metadata in the active locale
 */
export async function generateMetadata({ params }: TermsOfServiceProps) {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return {
    title: dict.tos.metaTitle,
    description: dict.tos.metaDescription,
  };
}

/**
 * @brief terms of service page detailing account rules, content moderation, subscriptions, and api limits
 * @param props route params containing active locale
 * @return rendered terms of service page
 */
export default async function TermsOfServicePage({ params }: TermsOfServiceProps) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.tos;
  const backArrow = lang === 'ur' ? '→' : '←';

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 md:py-10">
      {/* titre et date de mise à jour en dehors de la carte */}
      <header className="flex flex-col gap-1 text-purple">
        <h1 className="text-3xl font-bold md:text-5xl">{t.title}</h1>
        <p className="text-sm">{t.lastUpdated}</p>
      </header>

      <Card color="purple" background="lavender">
        <div className="flex flex-col gap-6 p-4 md:p-6">

          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">{t.acceptanceTitle}</h2>
            <p className="text-sm leading-relaxed">
              <RichText text={t.acceptanceText} />
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">{t.accountsTitle}</h2>
            <ul className="list-disc space-y-2 ps-5 text-sm leading-relaxed">
              <li>
                <RichText text={t.accountsUsernames} />
              </li>
              <li>
                <RichText text={t.accountsPassword} />
              </li>
              <li>
                <RichText text={t.accountsResponsibility} />
              </li>
            </ul>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">{t.contentTitle}</h2>
            <ul className="list-disc space-y-2 ps-5 text-sm leading-relaxed">
              <li>
                <RichText text={t.contentUploads} />
              </li>
              <li>
                <RichText text={t.contentConduct} />
              </li>
              <li>
                <RichText text={t.contentModeration} />
              </li>
            </ul>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">{t.monetizationTitle}</h2>
            <ul className="list-disc space-y-2 ps-5 text-sm leading-relaxed">
              <li>
                <RichText text={t.monetizationCreators} />
              </li>
              <li>
                <RichText text={t.monetizationSubscribe} />
              </li>
              <li>
                <RichText text={t.monetizationCancel} />
              </li>
            </ul>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">{t.apiTitle}</h2>
            <ul className="list-disc space-y-2 ps-5 text-sm leading-relaxed">
              <li>
                <RichText text={t.apiKeys} />
              </li>
              <li>
                <RichText text={t.apiRateLimit} />
              </li>
              <li>
                <RichText text={t.apiAbuse} />
              </li>
            </ul>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">{t.warrantyTitle}</h2>
            <p className="text-sm leading-relaxed">
              <RichText text={t.warrantyText} />
            </p>
          </section>

          <footer className="border-t-2 border-purple pt-4">
            <Link href={`/${lang}`} className="text-sm font-bold underline">
              <span aria-hidden="true">{backArrow}</span> {t.backLink}
            </Link>
          </footer>
        </div>
      </Card>
    </div>
  );
}