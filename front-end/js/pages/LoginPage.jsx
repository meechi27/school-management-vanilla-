import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Loader2Icon } from 'lucide-react';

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

const DEMO_ACCOUNTS = [
  { email: 'amira.benali@example.test', role: 'principal' },
  { email: 'yacine.haddad@example.test', role: 'inventory_manager' },
  { email: 'nadia.karim@example.test', role: 'teacher' },
  { email: 'supplier@example.test', role: 'supplier' },
  { email: 'samir.bensaid@example.test', role: 'driver' },
];

export function LoginPage() {
  const { user, logIn } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('amira.benali@example.test');
  const [password, setPassword] = useState('schooldemo123');
  const [error, setError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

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
              Use a demo account to open its school workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="login-form space-y-4" noValidate onSubmit={submitLogin}>
              <div className="space-y-1.5">
                <Label htmlFor="login-email">Email</Label>
                <Select onValueChange={setEmail} value={email}>
                  <SelectTrigger className="h-9 w-full" id="login-email">
                    <SelectValue>
                      {(selectedEmail) => {
                        const selected = DEMO_ACCOUNTS.find((a) => a.email === selectedEmail);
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
                    {DEMO_ACCOUNTS.map((account) => (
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

              <Button className="w-full" disabled={isLoggingIn} type="submit">
                {isLoggingIn && <Loader2Icon className="size-4 animate-spin" />}
                {isLoggingIn ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Demo password: <code className="rounded bg-muted px-1 py-0.5 font-mono">schooldemo123</code>. Use any demo email in the README.
        </p>
      </div>
    </main>
  );
}
