import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthProvider';
import { request } from '../shared/api/client';
import { Brand, Button, ErrorBox, Icon } from '../shared/ui';

export function AuthPage({ register = false }: { register?: boolean }) {
  const auth = useAuth(); const navigate = useNavigate();
  const [busy, setBusy] = useState(false); const [error, setError] = useState<Error>();
  const [showPassword, setShowPassword] = useState(false); const [help, setHelp] = useState(false);
  if (auth.user) return <Navigate to="/" replace />;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget); setBusy(true); setError(undefined);
    const email = String(data.get('email')); const password = String(data.get('password'));
    try {
      if (register) await request('/users', null, { method: 'POST', body: JSON.stringify({ email, password, display_name: data.get('display_name') }) });
      await auth.login(email, password, data.get('remember') === 'on'); navigate('/', { replace: true });
    } catch (error) { setError(error as Error); } finally { setBusy(false); }
  }
  return <main className="auth-page"><section className="auth-art"><Brand /><div className="auth-art__slogan"><h2>Вся квартира под полным контролем</h2><p>Цифровой паспорт имущества: храните чеки, отслеживайте гарантии и находите важные документы в одном месте.</p></div><small>© 2026 HomeBox. Цифровой паспорт квартиры.</small></section>
    <section className="auth-panel"><form className="auth-card" onSubmit={submit}>
      <header><h1>{register ? 'Создать аккаунт' : 'Добро пожаловать'}</h1><p>{register ? 'Начните собирать цифровой паспорт своей квартиры' : 'Войдите, чтобы открыть интерактивный паспорт вашей квартиры'}</p></header>
      <ErrorBox error={error || auth.error} />
      {register && <label className="field"><span>ВАШЕ ИМЯ</span><input name="display_name" autoComplete="name" required maxLength={80} placeholder="Арсений Носков" /></label>}
      <label className="field"><span>EMAIL</span><div className="input-icon"><Icon name="mail" /><input type="email" name="email" autoComplete="email" required maxLength={254} placeholder="email@example.com" /></div></label>
      <label className="field"><span>ПАРОЛЬ</span><div className="input-icon"><Icon name="lock" /><input type={showPassword ? 'text' : 'password'} name="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={8} maxLength={128} placeholder="Не менее 8 символов" /><button type="button" className="icon-button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}><Icon name="eye" /></button></div></label>
      <div className="auth-card__options"><label className="checkbox"><input name="remember" type="checkbox" />Запомнить меня</label>{!register && <button type="button" className="text-button" onClick={() => setHelp(!help)}>Забыли пароль?</button>}</div>
      {help && <p className="notice">Восстановление пароля пока недоступно. Можно создать отдельный аккаунт с другим email.</p>}
      <Button disabled={busy} type="submit">{busy ? 'Подождите…' : register ? 'Создать паспорт квартиры' : 'Войти в паспорт квартиры'}</Button>
      <p className="auth-card__switch">{register ? 'Уже есть аккаунт? ' : 'Новый пользователь? '}<Link to={register ? '/login' : '/register'}>{register ? 'Войти' : 'Создать аккаунт'}</Link></p>
      <div className="auth-card__note"><Icon name="info" /><span>{register ? 'Данные квартиры и документы доступны только вашему аккаунту.' : 'Первый раз в HomeBox? Создайте аккаунт и добавьте свою квартиру.'}</span></div>
    </form></section></main>;
}
