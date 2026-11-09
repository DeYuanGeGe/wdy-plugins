import { createApp } from 'vue'
import App from './App.vue'
import KBox from '../src/index.js'
import './style.css'

const app = createApp(App)
app.use(KBox)
app.mount('#app')
