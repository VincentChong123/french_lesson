import { useEffect, useState } from 'preact/hooks';

interface AuthUser {
  sub: string;
  email: string;
  name: string;
  picture?: string;
}

interface Props {
  baseUrl?: string;
}

export default function AuthButton({ baseUrl = '' }: Props) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch(`${baseUrl}/api/auth/me`, { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: AuthUser | null } | null) => {
        setUser(data?.user ?? null);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setLoaded(true);
      });
  }, [baseUrl]);

  if (!loaded) {
    return null;
  }

  if (!user) {
    const redirect =
      typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`
        : '/';
    return (
      <a
        href={`${baseUrl}/api/auth/login?redirect=${encodeURIComponent(redirect)}`}
        class="btn auth-btn"
      >
        Sign in with Google
      </a>
    );
  }

  async function handleLogout() {
    await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      credentials: 'same-origin',
    }).catch(() => {});
    window.location.reload();
  }

  return (
    <div class="auth-user">
      {user.picture && (
        <img
          src={user.picture}
          alt=""
          class="auth-avatar"
          width={22}
          height={22}
          referrerPolicy="no-referrer"
        />
      )}
      <span class="auth-name" title={user.email}>
        {user.name}
      </span>
      <button type="button" class="btn auth-logout-btn" onClick={handleLogout}>
        Sign out
      </button>
    </div>
  );
}
