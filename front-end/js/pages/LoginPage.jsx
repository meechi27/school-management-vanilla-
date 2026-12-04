import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Loader2Icon } from 'lucide-react';

import { getLoginAccounts } from '../api.js';
import { Button, RoleBadge } from '../components/ui.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card.jsx';
import { Input } from '../components/ui/input.jsx';
import { Label } from '../components/ui/label.jsx';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select.jsx';
import { useApp } from '../context/AppContext.jsx';
import { dashboardPath } from '../routes.jsx';

export function LoginPage() {
  const { user, logIn } = useApp();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    let active = true;
    getLoginAccounts()
      .then((response) => {
        if (!active) return;
        const list = Array.isArray(response?.accounts) ? response.accounts : [];
        setAccounts(list);
        if (list.length > 0) {
          setEmail((current) => current || list[0].email);
        }
      })
      .catch((loadError) => {
        if (!active) return;
        setError(loadError instanceof Error ? loadError.message : 'Could not load accounts.');
      })
      .finally(() => {
        if (active) setIsLoadingAccounts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (user) {
    return <Navigate replace to={dashboardPath[user.actorId] ?? '/principal/dashboard'} />;
  }

  async function submitLogin(event) {
    event.preventDefault();
    if (isLoggingIn) return;

    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }

    setError('');
    setIsLoggingIn(true);

    try {
      const signedInUser = await logIn({ email: cleanEmail, password });
      navigate(dashboardPath[signedInUser.actorId] ?? '/principal/dashboard', {
        replace: true,
      });
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Login failed.');
    } finally {
      setIsLoggingIn(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/30 p-6">
      <div className="w-full max-w-sm space-y-6">
        <header className="flex items-center justify-center gap-2.5 text-sm font-semibold">
          <span
            aria-hidden="true"
            className="flex size-8 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground"
          >
            S
          </span>
          <span>Secondary School Management</span>
        </header>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Sign in</CardTitle>
            <CardDescription>
              Select an account to open its school workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="login-form space-y-4" noValidate onSubmit={submitLogin}>
              <div className="space-y-1.5">
                <Label htmlFor="login-email">Email</Label>
                <Select
                  disabled={isLoadingAccounts || accounts.length === 0}
                  onValueChange={setEmail}
                  value={email}
                >
                  <SelectTrigger className="h-9 w-full" id="login-email">
                    <SelectValue>
                      {(selectedEmail) => {
                        if (isLoadingAccounts) return 'Loading accounts…';
                        const selected = accounts.find((a) => a.email === selectedEmail);
                        return selected ? (
                          <span className="flex w-full items-center justify-between gap-2 overflow-hidden">
                            <span className="truncate">{selected.email}</span>
                            <RoleBadge role={selected.role} />
                          </span>
                        ) : (
                          'Select an account'
                        );
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((account) => (
                      <SelectItem key={account.email} value={account.email}>
                        <span className="flex w-full items-center justify-between gap-2">
                          <span className="truncate">{account.email}</span>
                          <RoleBadge role={account.role} />
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="login-password">Password</Label>
                <Input
                  autoComplete="current-password"
                  id="login-password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter password"
                  required
                  type="password"
                  value={password}
                />
              </div>

              {error && (
                <p className="text-sm font-medium text-destructive" role="alert">
                  {error}
                </p>
              )}

              <Button className="w-full" disabled={isLoggingIn || isLoadingAccounts} type="submit">
                {isLoggingIn && <Loader2Icon className="size-4 animate-spin" />}
                {isLoggingIn ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
