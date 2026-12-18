import KCropper from './components/KCropper/index.js'
import './styles/index.css'

const components = [KCropper]

export const install = (app) => {
  components.forEach((component) => app.use(component))
}

export { KCropper }

export default { install }
