import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Table as AntTable } from 'antd';
import type { TableProps } from 'antd';
import {
  Eye,
  Edit3,
  Trash2,
  CheckCircle2,
  Copy,
  History,
  Tv,
  FileText,
  FileCheck,
  BarChart2,
  BookOpen,
  Award,
  KeyRound,
  Lock,
  Archive,
  RotateCcw,
  XCircle,
  Play,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';

export type RowContextMenuTone =
  | 'primary'
  | 'edit'
  | 'success'
  | 'info'
  | 'violet'
  | 'warning'
  | 'danger';

export interface RowContextMenuItem {
  key: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
  tone?: RowContextMenuTone;
  danger?: boolean;
  disabled?: boolean;
  dividerBefore?: boolean;
  onClick?: () => void;
}

const CONTEXT_ITEM_STYLE_MAP: Record<
  string,
  { tone: RowContextMenuTone; renderIcon: () => React.ReactNode }
> = {
  view: { tone: 'primary', renderIcon: () => <Eye size={14} /> },
  details: { tone: 'primary', renderIcon: () => <Eye size={14} /> },
  preview: { tone: 'primary', renderIcon: () => <Eye size={14} /> },
  overview: { tone: 'primary', renderIcon: () => <FileText size={14} /> },
  review: { tone: 'primary', renderIcon: () => <FileCheck size={14} /> },
  submission: { tone: 'primary', renderIcon: () => <FileText size={14} /> },

  edit: { tone: 'edit', renderIcon: () => <Edit3 size={14} /> },
  compose: { tone: 'edit', renderIcon: () => <Edit3 size={14} /> },
  override: { tone: 'edit', renderIcon: () => <SlidersHorizontal size={14} /> },
  regrade: { tone: 'edit', renderIcon: () => <Award size={14} /> },
  grade: { tone: 'edit', renderIcon: () => <Award size={14} /> },
  grading: { tone: 'edit', renderIcon: () => <FileCheck size={14} /> },

  publish: { tone: 'success', renderIcon: () => <CheckCircle2 size={14} /> },
  approve: { tone: 'success', renderIcon: () => <CheckCircle2 size={14} /> },
  start: { tone: 'success', renderIcon: () => <Play size={14} /> },
  restore: { tone: 'success', renderIcon: () => <RotateCcw size={14} /> },

  monitor: { tone: 'info', renderIcon: () => <Tv size={14} /> },
  analytics: { tone: 'info', renderIcon: () => <BarChart2 size={14} /> },
  analysis: { tone: 'info', renderIcon: () => <BarChart2 size={14} /> },
  results: { tone: 'info', renderIcon: () => <BarChart2 size={14} /> },
  syllabus: { tone: 'info', renderIcon: () => <BookOpen size={14} /> },
  lessons: { tone: 'info', renderIcon: () => <BookOpen size={14} /> },
  audit: { tone: 'info', renderIcon: () => <History size={14} /> },

  duplicate: { tone: 'violet', renderIcon: () => <Copy size={14} /> },
  appeals: { tone: 'violet', renderIcon: () => <ShieldAlert size={14} /> },
  appeal: { tone: 'violet', renderIcon: () => <ShieldAlert size={14} /> },

  visibility: { tone: 'warning', renderIcon: () => <Eye size={14} /> },
  resetPwd: { tone: 'warning', renderIcon: () => <KeyRound size={14} /> },
  suspend: { tone: 'warning', renderIcon: () => <Lock size={14} /> },
  archive: { tone: 'warning', renderIcon: () => <Archive size={14} /> },
  unassign: { tone: 'warning', renderIcon: () => <XCircle size={14} /> },

  reject: { tone: 'danger', renderIcon: () => <XCircle size={14} /> },
  finalize: { tone: 'danger', renderIcon: () => <XCircle size={14} /> },
  ban: { tone: 'danger', renderIcon: () => <Lock size={14} /> },
  remove: { tone: 'danger', renderIcon: () => <Trash2 size={14} /> },
  delete: { tone: 'danger', renderIcon: () => <Trash2 size={14} /> },
  permDelete: { tone: 'danger', renderIcon: () => <Trash2 size={14} /> },
};

function resolveContextItemAppearance(item: RowContextMenuItem): {
  tone: RowContextMenuTone;
  icon: React.ReactNode;
} {
  const mapped = CONTEXT_ITEM_STYLE_MAP[item.key];
  const tone: RowContextMenuTone = item.danger
    ? 'danger'
    : item.tone || mapped?.tone || 'primary';
  const icon = item.icon || (mapped ? mapped.renderIcon() : <Eye size={14} />);
  return { tone, icon };
}

export interface ActionTableProps<RecordType extends object = any>
  extends TableProps<RecordType> {
  /** Called when user left-clicks a non-interactive area of a table row. */
  onRowView?: (record: RecordType, index?: number) => void;
  /** Returns context menu items shown when user right-clicks a table row. */
  rowContextMenu?: (record: RecordType, index?: number) => RowContextMenuItem[];
}

const INTERACTIVE_TARGET_SELECTOR =
  'button, a, input, textarea, select, [role="button"], .ant-btn, .ant-select, .ant-switch, .ant-checkbox-wrapper, .ant-radio-wrapper, .ant-dropdown-trigger, .ant-popover, .ant-image, .ant-input-number';

interface ContextMenuState<RecordType> {
  x: number;
  y: number;
  rowIndex: number;
  record: RecordType;
  items: RowContextMenuItem[];
}

/**
 * Shared Data Table with left-click row view and right-click context menu support.
 */
export function ActionTable<RecordType extends object = any>(
  props: ActionTableProps<RecordType>
) {
  const { onRowView, rowContextMenu, onRow, className, ...restProps } = props;
  const [contextMenu, setContextMenu] = useState<ContextMenuState<RecordType> | null>(null);
  const [menuPos, setMenuPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const menuRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!contextMenu || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const pad = 8;
    const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - rect.height - pad);
    setMenuPos({
      left: Math.min(contextMenu.x, maxLeft),
      top: Math.min(contextMenu.y, maxTop),
    });
  }, [contextMenu]);

  useEffect(() => {
    if (!contextMenu) return;

    const handleClose = () => setContextMenu(null);

    const handleMouseDown = (e: MouseEvent) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) {
        return;
      }
      setContextMenu(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);

    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleClose, true);
      window.removeEventListener('resize', handleClose);
    };
  }, [contextMenu]);

  const mergedOnRow: TableProps<RecordType>['onRow'] = (record, index) => {
    const origRow = onRow ? onRow(record, index) : {};
    const isActiveContextRow = contextMenu !== null && contextMenu.rowIndex === index;

    const mergedClassName = [
      origRow?.className,
      onRowView ? 'velica-row-clickable' : '',
      isActiveContextRow ? 'velica-row-context-active' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return {
      ...origRow,
      className: mergedClassName || undefined,
      onClick: (e) => {
        origRow?.onClick?.(e);
        if (!onRowView) return;
        const target = e.target as HTMLElement | null;
        if (target && target.closest(INTERACTIVE_TARGET_SELECTOR)) {
          return;
        }
        onRowView(record, index);
      },
      onContextMenu: (e) => {
        origRow?.onContextMenu?.(e);
        if (!rowContextMenu) return;
        const items = rowContextMenu(record, index).filter(Boolean);
        if (items.length === 0) return;

        e.preventDefault();
        e.stopPropagation();
        setMenuPos({ left: e.clientX, top: e.clientY });
        setContextMenu({
          x: e.clientX,
          y: e.clientY,
          rowIndex: index ?? -1,
          record,
          items,
        });
      },
    };
  };

  return (
    <>
      <AntTable<RecordType>
        {...restProps}
        className={className}
        onRow={onRowView || rowContextMenu || onRow ? mergedOnRow : undefined}
      />

      {contextMenu &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            className="velica-context-menu"
            style={{ left: menuPos.left, top: menuPos.top }}
            onContextMenu={(e) => e.preventDefault()}
          >
            {contextMenu.items.map((item, idx) => {
              const { tone, icon } = resolveContextItemAppearance(item);
              return (
                <React.Fragment key={item.key}>
                  {item.dividerBefore && idx > 0 && <div className="velica-context-menu-divider" />}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    className={`velica-context-menu-item velica-ctx-tone-${tone} ${
                      item.danger ? 'velica-context-menu-item-danger' : ''
                    }`}
                    onClick={() => {
                      if (item.disabled) return;
                      setContextMenu(null);
                      item.onClick?.();
                    }}
                  >
                    <span className="velica-context-menu-icon">{icon}</span>
                    <span className="velica-context-menu-label">{item.label}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}

ActionTable.Summary = AntTable.Summary;
ActionTable.Column = AntTable.Column;
ActionTable.ColumnGroup = AntTable.ColumnGroup;
ActionTable.SELECTION_ALL = AntTable.SELECTION_ALL;
ActionTable.SELECTION_INVERT = AntTable.SELECTION_INVERT;
ActionTable.SELECTION_NONE = AntTable.SELECTION_NONE;
ActionTable.EXPAND_COLUMN = AntTable.EXPAND_COLUMN;
