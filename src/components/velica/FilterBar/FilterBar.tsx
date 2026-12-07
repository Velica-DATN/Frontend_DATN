import React, { useState, useEffect } from 'react';
import { Input, Button } from 'antd';
import { Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface FilterBarProps {
  placeholder?: string;
  onSearchChange: (value: string) => void;
  children?: React.ReactNode;
  onClearFilters?: () => void;
  hasActiveFilters?: boolean;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  placeholder,
  onSearchChange,
  children,
  onClearFilters,
  hasActiveFilters = false,
}) => {
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState('');
  const resolvedPlaceholder = placeholder ?? t('common.search');

  // 300ms debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      onSearchChange(searchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm, onSearchChange]);

  const handleClear = () => {
    setSearchTerm('');
    if (onClearFilters) {
      onClearFilters();
    }
  };

  return (
    <div className="velica-filterbar-container">
      <div className="velica-filterbar-left">
        <div className="velica-filterbar-search-wrap">
          <Input
            placeholder={resolvedPlaceholder}
            prefix={<Search size={16} className="text-brand-color" />}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            allowClear
            className="velica-filterbar-input"
          />
        </div>
        {children}
      </div>

      {(hasActiveFilters || searchTerm) && (
        <Button
          type="text"
          onClick={handleClear}
          icon={<X size={14} />}
          className="velica-filterbar-clear-btn"
        >
          {t('components.filterBar.clearFilters')}
        </Button>
      )}
    </div>
  );
};
