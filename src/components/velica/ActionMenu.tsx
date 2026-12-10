import { SystemTooltip } from "./SystemTooltip";
import React from 'react';
import { Button, Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { ChevronDown, MoreHorizontal } from 'lucide-react';
import { useI18n } from '../../i18n/I18n';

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
  const { t } = useI18n();
  const displayLabel = t(label);
  const menuItems: MenuProps['items'] = items.map((item) => ({
    key: item.key,
    label: t(item.label),
    disabled: item.disabled,
    danger: item.danger,
    onClick: item.onClick,
  }));

  return (
    <SystemTooltip title={compact ? displayLabel : undefined}><span className="velica-action-trigger">
      <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="bottomRight">
      <Button
        size={compact ? 'small' : 'middle'}
        className={compact ? 'velica-compact-action' : undefined}
        aria-label={displayLabel}
        icon={compact ? <MoreHorizontal size={16} aria-hidden /> : undefined}
      >
        {!compact && <>{displayLabel}<ChevronDown size={14} aria-hidden /></>}
      </Button>
      </Dropdown>
    </span></SystemTooltip>
  );
};
