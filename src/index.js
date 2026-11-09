import ToolBar from './components/ToolBar/index.js'
import './styles/index.css'

const components = [ToolBar]

export const install = (app) => {
  components.forEach((component) => app.use(component))
}

export { ToolBar }

export default { install }
