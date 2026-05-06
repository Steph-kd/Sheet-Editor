/**
 * 同步功能全局开关判断
 * @returns true=同步功能开启，false=同步功能关闭
 */
export const isSyncEnabled = (): boolean => {
  return import.meta.env.VITE_ENABLE_SYNC === 'true';
};
