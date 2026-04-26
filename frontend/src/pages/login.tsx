import type { NextPage, GetServerSideProps } from 'next';
import Head from 'next/head';
import { useState } from 'react';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { useAuthStore } from '../store/auth.store';

const LoginPage: NextPage = () => {
  const router = useRouter();
  const lang = router.locale ?? 'en';
  const { login, register } = useAuthStore();
  const [mode, setMode]     = useState<'login'|'register'>('login');
  const [email, setEmail]   = useState('');
  const [pass, setPass]     = useState('');
  const [fname, setFname]   = useState('');
  const [err, setErr]       = useState('');
  const [loading, setLoading] = useState(false);

  const T = {
    login:    { en: 'Login', he: 'כניסה', ar: 'تسجيل الدخول' },
    register: { en: 'Register', he: 'הרשמה', ar: 'إنشاء حساب' },
    email:    { en: 'Email', he: 'אימייל', ar: 'البريد الإلكتروني' },
    pass:     { en: 'Password', he: 'סיסמה', ar: 'كلمة المرور' },
    name:     { en: 'First name', he: 'שם פרטי', ar: 'الاسم الأول' },
    submit:   { en: 'Continue', he: 'המשך', ar: 'متابعة' },
    switch1:  { en: "Don't have an account?", he: 'אין לך חשבון?', ar: 'ليس لديك حساب؟' },
    switch2:  { en: 'Already have an account?', he: 'יש לך חשבון?', ar: 'لديك حساب بالفعل؟' },
    demo:     { en: 'Demo admin: admin@market.com / Admin1234!', he: 'אדמין לדמו: admin@market.com / Admin1234!', ar: 'مدير تجريبي: admin@market.com / Admin1234!' },
  };
  const t = (k: keyof typeof T) => (T[k] as any)[lang] ?? (T[k] as any).en;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setLoading(true);
    try {
      if (mode === 'login') await login(email, pass);
      else await register({ email, password: pass, firstName: fname });
      const u = useAuthStore.getState().user;
      router.push(u?.role !== 'customer' ? '/admin' : '/');
    } catch (ex: any) {
      setErr(ex?.response?.data?.message ?? 'Error. Please try again.');
    } finally { setLoading(false); }
  };

  const s: Record<string, React.CSSProperties> = {
    page: { minHeight: '100vh', background: '#f8f8f6', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' },
    card: { background: '#fff', borderRadius: '16px', padding: '36px 32px', width: '100%', maxWidth: '400px', border: '0.5px solid #e8e8e8' },
    logo: { textAlign: 'center', fontSize: '22px', fontWeight: 700, color: '#0066cc', marginBottom: '24px' },
    logoAccent: { color: '#f4a923' },
    title: { fontSize: '20px', fontWeight: 600, color: '#1a1a1a', marginBottom: '20px', textAlign: 'center' },
    label: { fontSize: '13px', fontWeight: 500, color: '#444', marginBottom: '5px', display: 'block' },
    input: { width: '100%', background: '#f8f8f6', border: '0.5px solid #ddd', borderRadius: '8px', padding: '10px 12px', fontSize: '14px', outline: 'none', marginBottom: '14px' },
    btn: { width: '100%', background: '#0066cc', color: '#fff', border: 'none', borderRadius: '10px', padding: '12px', fontSize: '15px', fontWeight: 700, cursor: 'pointer', marginTop: '4px', opacity: loading ? 0.7 : 1 },
    err: { background: '#fce8e8', border: '0.5px solid #f09595', borderRadius: '8px', padding: '10px 12px', fontSize: '13px', color: '#a32d2d', marginBottom: '14px' },
    switch: { textAlign: 'center', fontSize: '13px', color: '#666', marginTop: '16px' },
    switchLink: { color: '#0066cc', cursor: 'pointer', fontWeight: 600, marginInlineStart: '4px' },
    demo: { background: '#e8f5ee', border: '0.5px solid #0044aa', borderRadius: '8px', padding: '10px 12px', fontSize: '12px', color: '#0066cc', marginTop: '14px', textAlign: 'center' },
  };

  return (
    <>
      <Head><title>{t(mode)} — The Market</title></Head>
      <div style={s.page}>
        <div style={s.card}>
          <div style={s.logo}>The <span style={s.logoAccent}>Market</span></div>
          <h1 style={s.title}>{t(mode)}</h1>
          {err && <div style={s.err}>{err}</div>}
          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <>
                <label style={s.label}>{t('name')}</label>
                <input style={s.input} type="text" value={fname} onChange={(e) => setFname(e.target.value)} required />
              </>
            )}
            <label style={s.label}>{t('email')}</label>
            <input style={s.input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            <label style={s.label}>{t('pass')}</label>
            <input style={s.input} type="password" value={pass} onChange={(e) => setPass(e.target.value)} required minLength={mode === 'register' ? 8 : 1} />
            <button style={s.btn} type="submit" disabled={loading}>{loading ? '...' : t('submit')}</button>
          </form>
          <p style={s.switch}>
            {mode === 'login' ? t('switch1') : t('switch2')}
            <span style={s.switchLink} onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); }}>
              {mode === 'login' ? t('register') : t('login')}
            </span>
          </p>
          <div style={s.demo}>{t('demo')}</div>
        </div>
      </div>
    </>
  );
};

export const getServerSideProps: GetServerSideProps = async ({ locale }) => ({
  props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) },
});

export default LoginPage;
