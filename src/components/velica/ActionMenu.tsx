import React from 'react';
import { Button, Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { MoreHorizontal } from 'lucide-react';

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
        size={compact ? 'small' : 'middle'}
        aria-label={label}
        icon={<MoreHorizontal size={16} />}
      >
        {!compact && label}
      </Button>
    </Dropdown>
  );
};
