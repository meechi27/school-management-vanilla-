import { useEffect, useState } from 'react';
import { Loader2Icon } from 'lucide-react';

import { getAccounts } from '../api.js';
import { RoleBadge } from '../components/ui.jsx';
import { Card } from '../components/ui/card.jsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table.jsx';

export function AccountsPage() {
  const [accounts, setAccounts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getAccounts()
      .then((response) => {
        if (!active) return;
        setAccounts(Array.isArray(response?.accounts) ? response.accounts : []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load accounts.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
      <div className="w-full max-w-lg">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" />
            Loading accounts…
          </div>
        ) : error ? (
          <p className="text-center text-sm font-medium text-destructive" role="alert">
            {error}
          </p>
        ) : (
          <Card className="overflow-hidden py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((account) => (
                  <TableRow key={account.id ?? account.email}>
                    <TableCell className="font-medium">{account.email}</TableCell>
                    <TableCell>
                      <RoleBadge role={account.role} />
                    </TableCell>
                  </TableRow>
                ))}
                {accounts.length === 0 && (
                  <TableRow>
                    <TableCell className="py-8 text-center text-muted-foreground" colSpan={2}>
                      No accounts found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </main>
  );
}
