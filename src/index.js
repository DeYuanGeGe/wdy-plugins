import ToolBar from './components/ToolBar/index.js'
import KBox from './components/KBox/index.js'
import KBoxItem from './components/KBoxItem/index.js'
import './styles/index.css'

const components = [KBox, KBoxItem, ToolBar]

export const install = (app) => {
  components.forEach((component) => app.use(component))
}

export { KBox, KBoxItem, ToolBar }

export default { install }
