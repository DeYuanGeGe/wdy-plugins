/**
 * 给组件挂上 install 方法，使其既能被 app.use() 全量安装，
 * 也能作为具名导出被按需引入。
 */
export const withInstall = (comp, name) => {
  comp.install = (app) => app.component(name || comp.name, comp)
  return comp
}
