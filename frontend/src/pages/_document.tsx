import { Html, Head, Main, NextScript } from 'next/document';

export default function Document(props: any) {
  const locale = props.__NEXT_DATA__?.locale ?? 'en';
  const dir = ['he', 'ar'].includes(locale) ? 'rtl' : 'ltr';
  return (
    <Html lang={locale} dir={dir}>
      <Head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=Noto+Sans+Hebrew:wght@300;400;500&family=Noto+Sans+Arabic:wght@300;400;500&display=swap" rel="stylesheet" />
      </Head>
      <body><Main /><NextScript /></body>
    </Html>
  );
}
