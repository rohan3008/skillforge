import { Inter, JetBrains_Mono } from 'next/font/google';
import Navbar from '@/components/Navbar';
import SessionProvider from '@/components/SessionProvider';
import './globals.css';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
});

export const metadata = {
  title: 'SkillForge — Task-to-Skill Automation',
  description: 'Record coding sessions, generate reusable automation artifacts with AI.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${jetbrainsMono.variable}`}>
        <SessionProvider>
          <Navbar />
          <main className="page-content">
            <div className="container">
              {children}
            </div>
          </main>
        </SessionProvider>
      </body>
    </html>
  );
}
