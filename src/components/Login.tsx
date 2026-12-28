import { useId, useState, type FormEvent } from 'react';
import type { Auth } from '../data/backend';

export function Login({ auth }: { auth: Auth }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const id = useId();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem('');
    try {
      await auth.signIn(email.trim(), password); // the app notices the new login by itself
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Nem sikerült belépni.');
      setBusy(false);
    }
  };

  return (
    <main className="page login">
      <h1>Belépés</h1>
      <p className="hint">Ugyanaz az e-mail-cím és jelszó, mint a Projektkövetőben.</p>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor={`${id}-email`}>E-mail-cím</label>
          <input id={`${id}-email`} type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`${id}-password`}>Jelszó</label>
          <input id={`${id}-password`} type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {problem && <p className="error" role="alert">{problem}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Belépés…' : 'Belépek'}</button>
      </form>
    </main>
  );
}
