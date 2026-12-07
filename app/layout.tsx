import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'JBE Digital | Gaming & Digital Store', description: 'Game top-ups and digital products in Myanmar. Pay with MMK.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
