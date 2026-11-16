/**
 * 「阿维 AI 实验室」v2 —— 一比一复刻 docs/v2-prototype.html 的路由层
 *
 * 前台 14 屏：/ /products /hot /ideas /resources /media /services /about + 各详情 + 桥页
 * 后台 8 屏：/admin + review/sources/pipeline/crud/profile/logs + login
 * 蓝图速览：/blueprint
 */
import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ToastProvider, WxModalProvider } from './components/v2/shared';
import { siteConfig } from '@/config/site.config';

// ---- 前台 ----
const HomePage = lazy(() => import('@/pages/v2/HomePage'));
const BoardPage = lazy(() => import('@/pages/v2/BoardPage'));
const DetailPage = lazy(() => import('@/pages/v2/DetailPage'));
const BlueprintPage = lazy(() => import('@/pages/v2/BlueprintPage'));
import { ServicesPage, ServiceDetailPage, AboutPage } from '@/pages/v2/StaticPages';

// ---- 后台 ----
const AdminLogin = lazy(() => import('@/pages/admin/AdminLogin'));
const AdminPassword = lazy(() => import('@/pages/admin/AdminPassword'));
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'));
const AdminReview = lazy(() => import('@/pages/admin/AdminReview'));
const AdminSources = lazy(() => import('@/pages/admin/AdminSources'));
const AdminPipeline = lazy(() => import('@/pages/admin/AdminPipeline'));
const AdminCrud = lazy(() => import('@/pages/admin/AdminCrud'));
const AdminProfile = lazy(() => import('@/pages/admin/AdminProfile'));
const AdminLogs = lazy(() => import('@/pages/admin/AdminLogs'));

const TITLES: Record<string, string> = {
  '/': '教普通人把 AI 真正用起来',
  '/products': '产品与作品',
  '/hot': 'AI 热点',
  '/ideas': '灵感库 · 不知道 AI 能干嘛？',
  '/resources': '打破信息差的 AI 资料库',
  '/media': '全平台内容矩阵',
  '/services': '不想自己折腾？我来帮你',
  '/about': '关于阿维',
  '/blueprint': '新版蓝图速览',
};

function useDocumentTitle() {
  const location = useLocation();
  useEffect(() => {
    if (location.pathname.startsWith('/admin')) {
      document.title = `管理后台 - ${siteConfig.name}`;
    } else {
      const t = TITLES[location.pathname];
      document.title = t ? `${t} - 阿维 AI实验室` : `${siteConfig.name}`;
    }
  }, [location.pathname]);
}

function PageLoading() {
  return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="small muted mono">加载中…</div>
    </div>
  );
}

function FrontRoutes() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/products" element={<BoardPage kind="products" />} />
        <Route path="/products/:id" element={<DetailPage kind="products" />} />
        <Route path="/hot" element={<BoardPage kind="hotspots" />} />
        <Route path="/hot/:id" element={<DetailPage kind="hotspots" />} />
        <Route path="/ideas" element={<BoardPage kind="ideas" />} />
        <Route path="/ideas/:id" element={<DetailPage kind="ideas" />} />
        <Route path="/resources" element={<BoardPage kind="resources" />} />
        <Route path="/resources/:id" element={<DetailPage kind="resources" />} />
        <Route path="/media" element={<BoardPage kind="media" />} />
        <Route path="/media/:id" element={<DetailPage kind="media" />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/services/:id" element={<ServiceDetailPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/blueprint" element={<BlueprintPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

function AdminRoutes() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/password" element={<AdminPassword />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/review" element={<AdminReview />} />
        <Route path="/admin/sources" element={<AdminSources />} />
        <Route path="/admin/pipeline" element={<AdminPipeline />} />
        <Route path="/admin/crud" element={<AdminCrud />} />
        <Route path="/admin/profile" element={<AdminProfile />} />
        <Route path="/admin/logs" element={<AdminLogs />} />
        <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Suspense>
  );
}

function AppRoutes() {
  useDocumentTitle();
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');
  return isAdmin ? <AdminRoutes /> : <FrontRoutes />;
}

export default function App() {
  return (
    <Router>
      <ToastProvider>
        <WxModalProvider>
          <AppRoutes />
        </WxModalProvider>
      </ToastProvider>
    </Router>
  );
}
