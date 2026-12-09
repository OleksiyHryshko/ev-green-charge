import { Moon, RefreshCw, Sun, Zap } from 'lucide-react';
import type { Language, TranslationDict } from '../i18n/translations';
import type { SourceStatus } from '../types/api';

interface HeaderProps {
  lang: Language;
  onToggleLang: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  sourceStatus: SourceStatus | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  t: TranslationDict;
}

export function Header({
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  sourceStatus,
  isRefreshing,
  onRefresh,
  t,
}: HeaderProps) {
  const statusInfo = (() => {
    switch (sourceStatus) {
      case 'LIVE':
        return { label: t.statusLive, cls: 'status-pill status-live' };
      case 'PARTIAL':
        return { label: t.statusPartial, cls: 'status-pill status-partial' };
      case 'CACHED_FALLBACK':
        return { label: t.statusCached, cls: 'status-pill status-partial' };
      case 'UNAVAILABLE':
        return { label: t.statusUnavailable, cls: 'status-pill status-offline' };
      default:
        return null;
    }
  })();

  return (
    <header className="app-header">
      <div className="container header-inner">
        <div className="brand">
          <div className="brand-icon" aria-hidden="true">
            <Zap size={20} strokeWidth={2.4} />
          </div>
          <div>
            <div className="brand-title-row">
              <span className="brand-title">{t.appTitle}</span>
              {statusInfo && <span className={statusInfo.cls}>{statusInfo.label}</span>}
            </div>
            <p className="brand-subtitle">{t.appSubtitle}</p>
          </div>
        </div>

        <nav className="header-nav" aria-label="Primary">
          <a href="#energy-mix">{t.navMix}</a>
          <a href="#optimal-window">{t.navWindow}</a>
          <a href="#reservations">{t.navReservations}</a>
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            title={t.refreshData}
            aria-label={t.refreshData}
          >
            <RefreshCw size={15} className={isRefreshing ? 'spin' : ''} />
            <span className="hide-mobile">{t.refreshData}</span>
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm lang-toggle"
            onClick={onToggleLang}
            aria-label={lang === 'en' ? 'Przełącz na język polski' : 'Switch to English'}
          >
            {lang === 'en' ? 'PL' : 'EN'}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? t.themeDark : t.themeLight}
            title={theme === 'light' ? t.themeDark : t.themeLight}
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </div>
    </header>
  );
}
