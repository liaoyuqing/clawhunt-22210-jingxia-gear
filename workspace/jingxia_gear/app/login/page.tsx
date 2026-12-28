'use client';
import { useState } from 'react';

export default function LoginPage() {
  const [msg, setMsg] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/session', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: fd.get('username'), loginCode: fd.get('loginCode') }) });
    const data = await res.json();
    setMsg(res.ok ? '已登录：' + data.user.name + '（' + data.user.role + '）' : '登录失败：' + (data.error?.code ?? res.status));
  }
  return (
    <div>
      <h1>登录</h1>
      <form onSubmit={submit}>
        <p><label>用户名 <input name="username" defaultValue="assistant-1" /></label></p>
        <p><label>登录码 <input name="loginCode" /></label></p>
        <button type="submit">登录</button>
      </form>
      <p>{msg}</p>
    </div>
  );
}
