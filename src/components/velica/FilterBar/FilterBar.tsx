import React, { useState, useEffect, useRef } from 'react';
import { Input, Button } from 'antd';
import { Search, X } from 'lucide-react';

interface FilterBarProps {
  placeholder?: string;
  initialSearch?: string;
  onSearchChange: (value: string) => void;
  children?: React.ReactNode;
  onClearFilters?: () => void;
  hasActiveFilters?: boolean;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  placeholder = 'Tìm kiếm...',
  initialSearch = '',
  onSearchChange,
  children,
  onClearFilters,
  hasActiveFilters = false,
}) => {
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const lastSearch = useRef(initialSearch);
  const notifySearch = useRef(onSearchChange);
  useEffect(() => { notifySearch.current = onSearchChange; }, [onSearchChange]);

  // 300ms debounce
  useEffect(() => {
    if (searchTerm === lastSearch.current) return;
    const timer = setTimeout(() => {
      lastSearch.current = searchTerm;
      notifySearch.current(searchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleClear = () => {
    setSearchTerm('');
    if (lastSearch.current !== '') {
      lastSearch.current = '';
      onSearchChange('');
    }
    onClearFilters?.();
  };

  return (
    <div className="velica-filterbar-container">
      <div className="velica-filterbar-left">
        <div className="velica-filterbar-search-wrap">
          <Input
            placeholder={placeholder}
            aria-label={placeholder}
            prefix={<Search size={16} aria-hidden />}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            allowClear
            className="velica-filterbar-input"
          />
        </div>
        {children}
      </div>

      {onClearFilters && hasActiveFilters && (
        <Button
          type="text"
          onClick={handleClear}
          className="velica-filterbar-clear-btn"
        >
          Xóa bộ lọc
        </Button>
      )}
    </div>
  );
};
