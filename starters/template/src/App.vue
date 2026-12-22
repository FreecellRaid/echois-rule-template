<script setup lang="ts">
import { ref } from 'vue';
const name = ref('');
const preview = ref('');
function send(message: object) {
    if (parent === window) preview.value = JSON.stringify(message, null, 2);
    else parent.postMessage(message, '*');
}
function save(event: Event) {
    name.value = (event.target as HTMLInputElement).value;
    send({ type: 'echoisland-save-draft', data: { name: name.value } });
}
window.addEventListener('message', ({ source, data }) => {
    if (
        source === parent &&
        data?.type === 'echoisland-restore-draft' &&
        typeof data.data?.name === 'string'
    )
        name.value = data.data.name;
});
function submit() {
    if (name.value.trim())
        send({
            type: 'echoisland-character-result',
            version: 1,
            name: name.value.trim(),
            attributes: { 力量: { value: 50 } },
        });
}
</script>
<template>
    <form @submit.prevent="submit">
        <label>
            角色名
            <input required :value="name" @input="save" />
        </label>
        <button :disabled="!name.trim()">提交角色</button>
    </form>
    <pre v-if="preview">{{ preview }}</pre>
</template>
