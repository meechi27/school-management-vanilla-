import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Loader2Icon } from 'lucide-react';

import { Button } from '../components/ui.jsx';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card.jsx';
import { Input } from '../components/ui/input.jsx';
import { Label } from '../components/ui/label.jsx';
import { useApp } from '../context/AppContext.jsx';
import { dashboardPath } from '../routes.jsx';

const MAX_LOGIN_RETRIES = 5;
const COOLDOWN_SECONDS = 30;

export function LoginPage() {
  const { user, logIn } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (cooldownSeconds <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => {
        if (prev <= 1) {
          setFailedAttempts(0);
          setError('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  if (user) {
    return <Navigate replace to={dashboardPath[user.actorId] ?? '/principal/dashboard'} />;
  }

  const isCoolingDown = cooldownSeconds > 0;

  async function submitLogin(event) {
    event.preventDefault();
    if (isLoggingIn || isCoolingDown) return;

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
      setFailedAttempts(0);
      navigate(dashboardPath[signedInUser.actorId] ?? '/principal/dashboard', {
        replace: true,
      });
    } catch (loginError) {
      const isRateLimited =
        loginError?.status === 429 || loginError?.code === 'TOO_MANY_LOGIN_ATTEMPTS';

      if (isRateLimited) {
        setFailedAttempts(0);
        setCooldownSeconds(COOLDOWN_SECONDS);
        setError('');
      } else {
        const nextAttempts = failedAttempts + 1;
        if (nextAttempts >= MAX_LOGIN_RETRIES) {
          setFailedAttempts(0);
          setCooldownSeconds(COOLDOWN_SECONDS);
          setError('');
        } else {
          setFailedAttempts(nextAttempts);
          const remaining = MAX_LOGIN_RETRIES - nextAttempts;
          const baseMessage =
            loginError instanceof Error ? loginError.message : 'Email or password is incorrect.';
          setError(`${baseMessage} (${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining)`);
        }
      }
    } finally {
      setIsLoggingIn(false);
    }
  }

  const displayedError = isCoolingDown
    ? `Too many failed login attempts. Please wait ${cooldownSeconds}s before trying again.`
    : error;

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
              Enter your email and password to access your workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="login-form space-y-4" noValidate onSubmit={submitLogin}>
              <div className="space-y-1.5">
                <Label htmlFor="login-email">Email</Label>
                <Input
                  autoComplete="username"
                  disabled={isCoolingDown}
                  id="login-email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@school.edu"
                  required
                  type="email"
                  value={email}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="login-password">Password</Label>
                <Input
                  autoComplete="current-password"
                  disabled={isCoolingDown}
                  id="login-password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter password"
                  required
                  type="password"
                  value={password}
                />
              </div>

              {displayedError && (
                <p className="text-sm font-medium text-destructive" role="alert">
                  {displayedError}
                </p>
              )}

              <Button className="w-full" disabled={isLoggingIn || isCoolingDown} type="submit">
                {isLoggingIn && <Loader2Icon className="size-4 animate-spin" />}
                {isCoolingDown
                  ? `Try again in ${cooldownSeconds}s`
                  : isLoggingIn
                    ? 'Signing in…'
                    : 'Sign in'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
