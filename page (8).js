import { redirect } from 'next/navigation';
import { requireUser, homeFor } from '@/lib/auth';

export default async function Redirection() {
  const { profile } = await requireUser();
  redirect(homeFor(profile?.role));
}
