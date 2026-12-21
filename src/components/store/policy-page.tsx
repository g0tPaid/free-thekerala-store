import Link from 'next/link';
import { Header } from '@/components/store/header';

export function PolicyPage({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="min-h-screen bg-white text-[#2f5a48]">
    <Header />
    <article className="space-y-5 px-5 py-8 text-sm leading-6">
      <Link href="/" className="underline">← Back to shop</Link>
      <h1 className="font-serif text-4xl leading-tight">{title}</h1>
      {children}
    </article>
  </main>;
}
