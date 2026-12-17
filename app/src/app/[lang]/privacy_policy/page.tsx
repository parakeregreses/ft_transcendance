import Link from 'next/link';
import Card from '@/components/Card';
import RichText from '@/components/RichText';
import { notFound } from 'next/navigation';
import { getDictionary, hasLocale } from '@/lib/dictionaries';

interface PrivacyPolicyProps {
  params: Promise<{ lang: string }>;
}

/**
 * @brief translated metadata (title and description) of the privacy policy page
 * @param props route params containing active locale
 * @return metadata in the active locale
 */
export async function generateMetadata({ params }: PrivacyPolicyProps) {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return {
    title: dict.privacy.metaTitle,
    description: dict.privacy.metaDescription,
  };
}

/**
 * @brief privacy policy page describing data collection, cookies, third-party services, and user rights
 * @param props route params containing active locale
 * @return rendered privacy policy page
 */
export default async function PrivacyPolicyPage({ params }: PrivacyPolicyProps) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.privacy;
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
            <h2 className="text-xl font-bold">{t.overviewTitle}</h2>
            <p className="text-sm leading-relaxed">
              <RichText text={t.overviewText} />
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">{t.dataTitle}</h2>
            <ul className="list-disc space-y-2 ps-5 text-sm leading-relaxed">
              <li>
                <RichText text={t.dataAccount} />
              </li>
              <li>
                <RichText text={t.dataPasswords} />
              </li>
              <li>
                <RichText text={t.dataOauth} />
              </li>
              <li>
                <RichText text={t.dataArtworks} />
              </li>
              <li>
                <RichText text={t.dataMessages} />
              </li>
              <li>
                <RichText text={t.dataPresence} />
              </li>
              <li>
                <RichText text={t.dataApiKeys} />
              </li>
            </ul>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">{t.paymentsTitle}</h2>
            <p className="text-sm leading-relaxed">
              <RichText text={t.paymentsText} />
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">{t.cookiesTitle}</h2>
            <p className="text-sm leading-relaxed">
              <RichText text={t.cookiesIntro} />
            </p>
            <ul className="list-disc space-y-1 ps-5 text-sm leading-relaxed">
              <li>
                <RichText text={t.cookiesAuthToken} />
              </li>
              <li>
                <RichText text={t.cookiesOauthState} />
              </li>
            </ul>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">{t.sharingTitle}</h2>
            <ul className="list-disc space-y-1 ps-5 text-sm leading-relaxed">
              <li>
                <RichText text={t.sharingPublic} />
              </li>
              <li>
                <RichText text={t.sharingPremium} />
              </li>
              <li>
                <RichText text={t.sharingPrivate} />
              </li>
            </ul>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xl font-bold">{t.rightsTitle}</h2>
            <p className="text-sm leading-relaxed">
              <RichText text={t.rightsText} />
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