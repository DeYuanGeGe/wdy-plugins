<template>
	<el-container class="common-layout">
		<el-header>
			<el-menu mode="horizontal">
				<el-menu-item @click="handleClick('/kbox')" index="/kbox">首页</el-menu-item>
				<el-menu-item index="/theme">
					<el-switch v-model="isDark" active-value="dark" inactive-value="light" active-text="暗黑" inactive-text="亮色" />
				</el-menu-item>
			</el-menu>
		</el-header>
		<el-container class="content-container">
			<el-aside width="200px">
				<el-menu>
					<el-menu-item @click="handleClick('/kbox')" index="/kbox">Kbox案例</el-menu-item>
					<el-menu-item @click="handleClick('/survey')" index="/survey">Survery案例</el-menu-item>
					<el-menu-item @click="handleClick('/kcropper')" index="/kcropper">KCropper去底案例</el-menu-item>
				</el-menu>
			</el-aside>
			<el-main>
				<RouterView />
			</el-main>
		</el-container>
	</el-container>
</template>
<script setup>
import { ref, watch } from "vue";
import { useRouter } from "vue-router";
const $router = useRouter();

function handleClick(index) {
	$router.push(index);
}
const isDark = ref("light");

watch(isDark, (newVal) => {
	document.documentElement.setAttribute("class", newVal);
});
</script>
