import { redirect } from 'next/navigation';
import { requireUser, homeFor } from '@/lib/auth';

export default async function Redirection() {
  const { profile } = await requireUser(undefined, { view: true });
  redirect(homeFor(profile?.role));
}
