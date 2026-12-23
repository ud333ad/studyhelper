import { useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import MobileBar from './components/MobileBar.jsx';
import Home from './pages/Home.jsx';
import Examples from './pages/Examples.jsx';
import Pricing from './pages/Pricing.jsx';
import AiGenerator from './pages/AiGenerator.jsx';
import AiJob from './pages/AiJob.jsx';
import Profile from './pages/Profile.jsx';
import Admin from './pages/Admin.jsx';
import AdminReviews from './pages/AdminReviews.jsx';
import Auth, { Reset, Verify } from './pages/Auth.jsx';
import NotFound from './pages/NotFound.jsx';

function ScrollProgress() {
  const [w, setW] = useState(0);
  useEffect(() => {
    const on = () => { const h = document.documentElement; setW((h.scrollTop / (h.scrollHeight - h.clientHeight || 1)) * 100); };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return <div id="prog" style={{ width: `${w}%` }} />;
}

export default function App() {
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith('/admin');
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
      <ScrollProgress />
      <Navbar />
      <main id="app">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/examples" element={<Examples />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/ai" element={<AiGenerator />} />
          <Route path="/ai/:id" element={<AiJob />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/reviews" element={<AdminReviews />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/verify" element={<Verify />} />
          <Route path="/reset" element={<Reset />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      {!isAdmin && <MobileBar />}
    </>
  );
}