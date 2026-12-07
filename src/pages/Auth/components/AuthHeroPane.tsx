import React from 'react';
import { Zap, ShieldCheck, Target } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import logoFullImg from '../../../assets/velica_logo_full.png';

interface AuthHeroPaneProps {
  headline?: string;
  description?: string;
}

export const AuthHeroPane: React.FC<AuthHeroPaneProps> = ({
  headline,
  description,
}) => {
  const { t } = useTranslation();
  const displayHeadline = headline || t('pages.auth.heroDefaultHeadline');
  const displayDescription = description || t('pages.auth.heroDefaultDesc');
  return (
    <div className="velica-auth-hero-pane">
      {/* Full-bleed background image covering the entire left pane */}
      <img
        src={logoFullImg}
        alt={t('pages.auth.heroImgAlt')}
        className="velica-auth-hero-bg-img"
      />

      {/* Modern gradient overlay: clear in center for logo, dark at bottom for typography contrast */}
      <div className="velica-auth-hero-overlay" />

      {/* Top Header: Clean Brand Portal Title */}
      <div className="velica-auth-hero-topbar">
        <span className="velica-auth-hero-portal-title">
          {t('pages.auth.heroPortalTitle')}
        </span>
      </div>

      {/* Middle Spacer: Keeps the center clear so the full VA VELICA logo in the image is completely visible */}
      <div className="velica-auth-hero-spacer" />

      {/* Bottom Area: Headline & 3 Features */}
      <div className="velica-auth-hero-bottom-wrap">
        <div className="velica-auth-hero-text-block">
          <h1 className="velica-auth-hero-main-title">
            {t('pages.auth.heroWelcomePrefix')}<br />
            <span className="velica-auth-gradient-text">{displayHeadline}</span>
          </h1>
          <p className="velica-auth-hero-main-desc">
            {displayDescription}
          </p>
        </div>

        {/* 3 Value Pillars */}
        <div className="velica-auth-hero-bottom-features">
          <div className="velica-auth-bottom-feature-item">
            <div className="velica-auth-bottom-feature-icon">
              <Zap size={18} className="text-amber-400" />
            </div>
            <div className="velica-auth-bottom-feature-text">
              <div className="velica-auth-bottom-feature-title">{t('pages.auth.heroPerfTitle')}</div>
              <div className="velica-auth-bottom-feature-sub">{t('pages.auth.heroPerfSub')}</div>
            </div>
          </div>

          <div className="velica-auth-bottom-feature-item">
            <div className="velica-auth-bottom-feature-icon">
              <ShieldCheck size={18} className="text-emerald-400" />
            </div>
            <div className="velica-auth-bottom-feature-text">
              <div className="velica-auth-bottom-feature-title">{t('pages.auth.heroSecTitle')}</div>
              <div className="velica-auth-bottom-feature-sub">{t('pages.auth.heroSecSub')}</div>
            </div>
          </div>

          <div className="velica-auth-bottom-feature-item">
            <div className="velica-auth-bottom-feature-icon">
              <Target size={18} className="text-cyan-400" />
            </div>
            <div className="velica-auth-bottom-feature-text">
              <div className="velica-auth-bottom-feature-title">{t('pages.auth.heroCloTitle')}</div>
              <div className="velica-auth-bottom-feature-sub">{t('pages.auth.heroCloSub')}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
