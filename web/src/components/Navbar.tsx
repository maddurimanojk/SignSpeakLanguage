import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Menu,
  X,
  LayoutDashboard,
  Settings,
  Accessibility,
  Globe,
  Laptop,
  Volume2,
  Eye,
  Type,
  Download,
  LogIn,
  LogOut,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchBackendHealth, isInternetOnline, LOCALHOST_BACKEND_URL, ONLINE_BACKEND_URL } from '../services/api';

export const Navbar: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [isNetworkOnline, setIsNetworkOnline] = useState<boolean>(isInternetOnline());
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [installPromptEvent, setInstallPromptEvent] = useState<any>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout, settings, updateSettings } = useAuth();

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    navigate('/login');
  };

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Translate', path: '/translate' },
    { name: 'Learn', path: '/learn' },
    { name: 'History', path: '/history' },
    { name: 'Dashboard', path: '/dashboard' },
    { name: 'Research', path: '/research' },
    { name: 'Settings', path: '/settings' },
  ];

  useEffect(() => {
    let mounted = true;
    const syncConnection = () => {
      const online = isInternetOnline();
      if (mounted) setIsNetworkOnline(online);
      if (!online) {
        if (mounted) setBackendOnline(false);
        return;
      }
      fetchBackendHealth(settings.backendUrl).then((res) => {
        if (mounted) setBackendOnline(res.isAvailable);
      });
    };

    syncConnection();
    window.addEventListener('online', syncConnection);
    window.addEventListener('offline', syncConnection);
    return () => {
      mounted = false;
      window.removeEventListener('online', syncConnection);
      window.removeEventListener('offline', syncConnection);
    };
  }, [settings.backendUrl, location.pathname]);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    const onAppInstalled = () => setInstallPromptEvent(null);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPromptEvent) return;
    await installPromptEvent.prompt();
    setInstallPromptEvent(null);
  };

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const toggleConnectionMode = () => {
    const nextMode = settings.connectionMode === 'online' ? 'localhost' : 'online';
    updateSettings({
      connectionMode: nextMode,
      backendUrl: nextMode === 'online' ? ONLINE_BACKEND_URL : LOCALHOST_BACKEND_URL,
    });
  };

  return (
    <nav
      aria-label="Primary Navigation"
      className="sticky top-0 z-50 bg-slate-950/90 backdrop-blur-md border-b border-slate-800"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 gap-3">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-3 group shrink-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <span className="text-xl font-extrabold text-white tracking-tight">
                SignSpeak <span className="text-cyan-400">AI</span>
              </span>
              <span className="block text-[10px] uppercase font-bold tracking-widest text-slate-400">
                Real-Time ISL Platform
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <div className="hidden lg:flex items-center space-x-1">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                aria-current={isActive(link.path) ? 'page' : undefined}
                className={`px-2.5 xl:px-3.5 py-2 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
                  isActive(link.path)
                    ? 'text-white bg-slate-800/90 border border-slate-700 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900'
                }`}
              >
                {link.name}
              </Link>
            ))}
          </div>

          {/* Right Controls: Connection Mode, Install App, Accessibility, Auth */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0 relative">
            {installPromptEvent && (
              <button
                type="button"
                onClick={handleInstallApp}
                title="Install SignSpeak AI as a standalone app"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 text-xs font-extrabold hover:bg-cyan-500/25 transition-all"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Install App</span>
              </button>
            )}
            {/* Quick Online / Localhost Switcher */}
            <button
              type="button"
              onClick={toggleConnectionMode}
              title={`Active server: ${settings.backendUrl} (Click to switch between Localhost and Online Cloud Mode)`}
              aria-label={`Connection mode ${settings.connectionMode}. Click to toggle between Localhost and Online Cloud mode`}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-all ${
                !isNetworkOnline
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : backendOnline
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  !isNetworkOnline ? 'bg-rose-400' : backendOnline ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
                aria-hidden="true"
              />
              {!isNetworkOnline ? (
                <span>Net OFF · Offline</span>
              ) : settings.connectionMode === 'online' ? (
                <>
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{backendOnline ? 'Net ON · Online' : 'Net ON · Sync'}</span>
                </>
              ) : (
                <>
                  <Laptop className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Localhost</span>
                </>
              )}
            </button>

            {/* Quick Accessibility Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setA11yOpen((prev) => !prev)}
                aria-expanded={a11yOpen}
                aria-label="Accessibility Quick Settings"
                title="Accessibility Options"
                className={`p-2.5 rounded-xl border transition-all ${
                  settings.highContrast || settings.textScale !== 'normal' || settings.reduceMotion
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                }`}
              >
                <Accessibility className="w-4 h-4" aria-hidden="true" />
              </button>

              {a11yOpen && (
                <div
                  role="dialog"
                  aria-label="Accessibility Controls"
                  className="absolute right-0 mt-2 w-72 p-4 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl space-y-3 z-50"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-400">
                      Accessibility Tools
                    </span>
                    <button
                      type="button"
                      onClick={() => setA11yOpen(false)}
                      aria-label="Close accessibility panel"
                      className="text-slate-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => updateSettings({ highContrast: !settings.highContrast })}
                    aria-pressed={settings.highContrast}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-cyan-500/50 text-xs font-bold text-white"
                  >
                    <span className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-amber-400" aria-hidden="true" />
                      High Contrast
                    </span>
                    <span className={settings.highContrast ? 'text-emerald-400' : 'text-slate-500'}>
                      {settings.highContrast ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                    <span className="flex items-center gap-2 text-xs font-bold text-white">
                      <Type className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                      Text Size
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['normal', 'large', 'xlarge'] as const).map((scale) => (
                        <button
                          key={scale}
                          type="button"
                          onClick={() => updateSettings({ textScale: scale })}
                          aria-pressed={settings.textScale === scale}
                          className={`py-1.5 rounded-lg text-[11px] font-bold capitalize ${
                            settings.textScale === scale
                              ? 'bg-cyan-500 text-slate-950'
                              : 'bg-slate-900 text-slate-300 border border-slate-800'
                          }`}
                        >
                          {scale === 'xlarge' ? 'XL' : scale}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => updateSettings({ reduceMotion: !settings.reduceMotion })}
                    aria-pressed={settings.reduceMotion}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-cyan-500/50 text-xs font-bold text-white"
                  >
                    <span>Reduce Motion</span>
                    <span className={settings.reduceMotion ? 'text-emerald-400' : 'text-slate-500'}>
                      {settings.reduceMotion ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateSettings({ autoSpeak: !settings.autoSpeak })}
                    aria-pressed={settings.autoSpeak}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-cyan-500/50 text-xs font-bold text-white"
                  >
                    <span className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      Auto-Speak Signs
                    </span>
                    <span className={settings.autoSpeak ? 'text-emerald-400' : 'text-slate-500'}>
                      {settings.autoSpeak ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <Link
                    to="/settings"
                    onClick={() => setA11yOpen(false)}
                    className="block text-center py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300"
                  >
                    All Settings & Voice Controls
                  </Link>
                </div>
              )}
            </div>

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 hover:text-white text-xs font-bold"
                >
                  <LayoutDashboard className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                  <span>{user?.fullName?.split(' ')[0] || 'Account'}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Log Out"
                  aria-label="Log Out"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 hover:bg-rose-500/25 hover:text-white text-xs font-bold transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Log Out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-cyan-500/50 text-xs font-bold text-slate-100 hover:text-white transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                  <span>Log In</span>
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-xs font-extrabold text-white hover:opacity-95 transition-opacity"
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Up</span>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Compact Auth + Menu Toggle */}
          <div className="lg:hidden flex items-center gap-2">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log Out"
                className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs font-bold"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            ) : (
              <Link
                to="/login"
                className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 text-xs font-bold"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log In</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-900 border border-slate-800"
              aria-label="Toggle Navigation Menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-b border-slate-800 bg-slate-950 px-4 pt-2 pb-6 space-y-2">
          {navLinks.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-4 py-3 rounded-xl text-base font-semibold ${
                isActive(link.path)
                  ? 'text-white bg-slate-800 border border-slate-700'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              {link.name}
            </Link>
          ))}

          <div className="pt-3 border-t border-slate-800 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={toggleConnectionMode}
              className="py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-cyan-300 flex items-center justify-center gap-1.5"
            >
              {settings.connectionMode === 'online' ? <Globe className="w-4 h-4" /> : <Laptop className="w-4 h-4" />}
              {settings.connectionMode === 'online' ? 'Online Mode' : 'Localhost'}
            </button>

            <button
              type="button"
              onClick={() => updateSettings({ highContrast: !settings.highContrast })}
              className="py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-amber-300 flex items-center justify-center gap-1.5"
            >
              <Eye className="w-4 h-4" />
              Contrast: {settings.highContrast ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="pt-2 grid grid-cols-2 gap-2">
            {isAuthenticated ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-cyan-300 flex items-center justify-center gap-1.5"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  {user?.fullName?.split(' ')[0] || 'Account'}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="py-2.5 px-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs font-bold text-rose-300 flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  Log Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                >
                  <LogIn className="w-4 h-4 text-cyan-400" />
                  Log In
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-xs font-extrabold text-white flex items-center justify-center gap-1.5"
                >
                  <UserPlus className="w-4 h-4" />
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};
