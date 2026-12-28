import type { ReactNode } from 'react';
import './globals.css';

export const metadata = { title: '镜匣器材库', description: '镜匣器材库内部系统' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <header className="top">
          <strong>镜匣器材库</strong>
          <a href="/gear">器材</a>
          <a href="/orders">直属单</a>
          <a href="/login">登录</a>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
