/**
 * 后台 · 登录页 —— 一比一复刻原型 renderLogin（真实登录走 /api/auth/login）
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';

export default function AdminLogin() {
  const navigate = useNavigate();
  const { isAuthenticated, setAuth } = useAuthStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated) navigate('/admin', { replace: true });
  }, [isAuthenticated, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!username || !password) { setError('请输入用户名和密码'); return; }
    setLoading(true);
    setError(null);
    try {
      const { token, user } = await authApi.login(username, password);
      setAuth(token, user);
      navigate('/admin', { replace: true });
    } catch (err: any) {
      setError(err.message || '登录失败');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="admin" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F7F5F0' }}>
      <div className="panel" style={{ maxWidth: 360, width: '100%' }}>
        <h3>管理员登录</h3>
        <div className="desc">PBKDF2 校验 → JWT（HMAC）→ Guard 守卫；401 自动跳登录</div>
        {error && <div className="gapbox" style={{ marginBottom: 12 }}>{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="small muted" style={{ marginBottom: 6 }}>用户名</div>
          <input className="ipt" style={{ marginBottom: 12 }} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
          <div className="small muted" style={{ marginBottom: 6 }}>密码</div>
          <input className="ipt" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          <button className="btn dark" disabled={loading} style={{ width: '100%', justifyContent: 'center', marginTop: 16 }}>
            {loading ? '登录中…' : '登录'}
          </button>
        </form>
      </div>
    </div>
  );
}
