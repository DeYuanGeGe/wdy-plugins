<template>
    <el-container  class="common-layout">
      <el-header>wdy-plugins</el-header>
      <el-container class="content-container">
        <el-aside width="200px">
          <el-menu router>
            <el-menu-item index="/kbox">Kbox案例</el-menu-item>
            <el-menu-item index="/survey">Survery案例</el-menu-item>
            <el-menu-item index="/kcropper">Kcropper去底案例</el-menu-item>
          </el-menu>
        </el-aside>
        <el-main>
          <RouterView />
        </el-main>
      </el-container>
    </el-container>
</template>