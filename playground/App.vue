<script setup>
import { ToolBar } from '../src/index.js'
</script>

<template>
  <main class="playground">
    <h1>KBox Playground</h1>

    <section>
      <h2>全量安装（app.use）</h2>
      <KToolBar>
        <button>新建</button>
        <button>保存</button>
        <button>导出</button>
      </KToolBar>
    </section>

    <section>
      <h2>按需引入（import { ToolBar }）</h2>
      <ToolBar>
        <button>复制</button>
        <button>粘贴</button>
      </ToolBar>
    </section>
  </main>
</template>
