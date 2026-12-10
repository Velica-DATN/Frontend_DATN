import React from 'react';
import { Button, Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { ChevronDown, MoreHorizontal } from 'lucide-react';

export interface ActionMenuItem {
  key: string;
  label: string;
  disabled?: boolean;
  danger?: boolean;
  onClick: () => void;
}

interface ActionMenuProps {
  items: ActionMenuItem[];
  label?: string;
  compact?: boolean;
}

export const ActionMenu: React.FC<ActionMenuProps> = ({
  items,
  label = 'Thao tác',
  compact = false,
}) => {
  const menuItems: MenuProps['items'] = items.map((item) => ({
    key: item.key,
    label: item.label,
    disabled: item.disabled,
    danger: item.danger,
    onClick: item.onClick,
  }));

  return (
    <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="bottomRight">
      <Button
        type={compact ? 'text' : 'default'}
        size={compact ? 'small' : 'middle'}
        className={compact ? 'velica-compact-action' : undefined}
        aria-label={label}
        title={compact ? label : undefined}
        icon={compact ? <MoreHorizontal size={16} aria-hidden /> : undefined}
      >
        {!compact && <>{label}<ChevronDown size={14} aria-hidden /></>}
      </Button>
    </Dropdown>
  );
};
