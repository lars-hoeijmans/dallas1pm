import PreviewSite from '@/components/admin/PreviewSite';
import { pageUser } from '@/lib/server/auth';

export default async function PreviewPage() { await pageUser(); return <PreviewSite />; }
