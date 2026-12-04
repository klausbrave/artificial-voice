<script lang="ts">
  import { onMount } from 'svelte';
  import { decrementLoadingTerminalsAmount, RENODE_WS_PORT } from '$lib/store.svelte';
  let host: HTMLElement;
  let error = $state('');
  onMount(() => {
    let closed = false;
    let dispose: (() => void) | undefined;
    const asset = new URL('/hardware/panel.js', window.location.href).href;
    import(/* @vite-ignore */ asset).then(({ mountHardware }) => {
      if (!closed) dispose = mountHardware(host, RENODE_WS_PORT.value);
    }).catch(e => { error = String(e); });
    decrementLoadingTerminalsAmount();
    return () => { closed = true; dispose?.(); };
  });
</script>
<div class="board-panel" bind:this={host}></div>
{#if error}<p role="alert">{error}</p>{/if}
<style>.board-panel {width:100%;height:100%;min-height:0}</style>
