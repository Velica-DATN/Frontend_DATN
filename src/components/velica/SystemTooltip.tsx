import { Tooltip } from 'antd';
import type { TooltipProps } from 'antd';

export function SystemTooltip({ placement = 'top', ...props }: TooltipProps) {
  return <Tooltip {...props} placement={placement} trigger={['hover', 'focus']}
    mouseEnterDelay={0.35} mouseLeaveDelay={0.1} />;
}
