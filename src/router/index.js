import { createWebHashHistory, createRouter } from 'vue-router';


import { routes as autoRoutes } from "vue-router/auto-routes"; // 导入自动生成的路由


const router = createRouter({
    history: createWebHashHistory(),
    routes: [...autoRoutes]
});

export default router;