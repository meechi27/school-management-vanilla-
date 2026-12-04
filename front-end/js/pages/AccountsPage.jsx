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

const ACCOUNTS = [
  { email: 'amira.benali@example.test', role: 'principal' },
  { email: 'yacine.haddad@example.test', role: 'inventory_manager' },
  { email: 'nadia.karim@example.test', role: 'teacher' },
  { email: 'supplier@example.test', role: 'supplier' },
  { email: 'samir.bensaid@example.test', role: 'driver' },
];

export function AccountsPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
      <div className="w-full max-w-lg">
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ACCOUNTS.map((account) => (
                <TableRow key={account.email}>
                  <TableCell className="font-medium">{account.email}</TableCell>
                  <TableCell>
                    <RoleBadge role={account.role} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
    </main>
  );
}
