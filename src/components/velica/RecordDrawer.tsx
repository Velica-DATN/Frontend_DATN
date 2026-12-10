import { Drawer, type DrawerProps } from 'antd';

export function RecordDrawer({ width = 'min(720px, 100vw)', ...props }: DrawerProps) {
  return <Drawer placement="right" width={width} {...props} />;
}
