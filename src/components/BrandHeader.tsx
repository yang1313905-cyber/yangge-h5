import { BookOpen } from 'lucide-react';
import React from 'react';

interface BrandHeaderProps {
  mainJumpStep: number;
  isAdminOrArticle?: boolean;
  onLogoClick: () => void;
  onOpenRules: () => void;
}

export const BrandHeader: React.FC<BrandHeaderProps> = ({
  mainJumpStep,
  isAdminOrArticle,
  onLogoClick,
  onOpenRules,
}) => {
  return (
    <header className="brand-header">
      <div
        className="brand-mark"
        role="button"
        tabIndex={0}
        onClick={onLogoClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            onLogoClick();
          }
        }}
      >
        <div className="brand-wing">H</div>
        <div className="brand-text-group">
          <span className="brand-en">HONDA</span>
          <span className="brand-cn">新大洲本田 · 羊格测试</span>
        </div>
      </div>

      <div className="header-right">
        {!isAdminOrArticle && (
          <span className="jump-chip" title="主链路页面跳转进度（共5次核心页面跳转）">
            跳转 {Math.min(5, Math.max(0, mainJumpStep))}/5
          </span>
        )}
        <button type="button" className="icon-pill-btn" onClick={onOpenRules}>
          <BookOpen size={12} />
          规则
        </button>
      </div>
    </header>
  );
};
