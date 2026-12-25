import PreviewSite from '@/components/admin/PreviewSite';

// An empty page until the editor around it hands over a draft, so it needs no sign-in and is ready at once.
export const dynamic = 'force-static';
export default function PreviewPage() { return <PreviewSite />; }
