<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import * as THREE from 'three';
  import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';

  let container: HTMLDivElement;
  let arStarted = $state(false);
  let capturedColor = $state('#ffffff');
  let loadingMsg = $state('Memuat AR...');

  let mindarThree: any = null;
  let object3D: THREE.Object3D | null = null;
  let videoElement: HTMLVideoElement | null = null;

  onMount(async () => {
    try {
      loadingMsg = 'Menginisialisasi MindAR...';

      // ✅ Dynamic import — hanya berjalan di browser, bukan SSR
      const { MindARThree } = await import('mind-ar/dist/mindar-image-three.prod.js');

      mindarThree = new MindARThree({
        container: container,
        imageTargetSrc: '/targets.mind',
      });

      const { renderer, scene, camera } = mindarThree;

      // Pencahayaan
      const ambientLight = new THREE.AmbientLight(0xffffff, 1);
      scene.add(ambientLight);
      const dirLight = new THREE.DirectionalLight(0xffffff, 2);
      dirLight.position.set(0, 5, 5);
      scene.add(dirLight);

      // Anchor ke target gambar index 0
      const anchor = mindarThree.addAnchor(0);

      loadingMsg = 'Memuat model 3D...';

      // Coba load model GLB, fallback ke kotak merah jika tidak ada
      try {
        const loader = new GLTFLoader();
        const gltf = await loader.loadAsync('/objek.glb');
        object3D = gltf.scene;
        object3D.scale.set(0.5, 0.5, 0.5);
      } catch (modelErr) {
        console.warn('Model /objek.glb tidak ditemukan, pakai fallback kotak:', modelErr);
        const geometry = new THREE.BoxGeometry(1, 1, 1);
        const material = new THREE.MeshStandardMaterial({ color: 0xff6b6b });
        object3D = new THREE.Mesh(geometry, material);
      }

      object3D!.position.set(0, 0, 0);
      anchor.group.add(object3D!);

      loadingMsg = 'Memulai kamera...';
      await mindarThree.start();
      arStarted = true;

      videoElement = container.querySelector('video');

      // Render loop
      renderer.setAnimationLoop(() => {
        renderer.render(scene, camera);
      });
    } catch (err) {
      console.error('Error inisialisasi AR:', err);
      loadingMsg = `Error: ${err instanceof Error ? err.message : String(err)}`;
    }
  });

  onDestroy(() => {
    if (mindarThree) {
      try { mindarThree.stop(); } catch (_) {}
    }
  });

  // Ambil warna dari titik tengah frame kamera
  function captureColor() {
    if (!videoElement) return;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = videoElement.videoWidth;
    canvas.height = videoElement.videoHeight;
    ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);

    const x = Math.floor(canvas.width / 2);
    const y = Math.floor(canvas.height / 2);
    const pixel = ctx.getImageData(x, y, 1, 1).data;

    const hex =
      '#' + ((1 << 24) | (pixel[0] << 16) | (pixel[1] << 8) | pixel[2])
        .toString(16)
        .slice(1);

    if (object3D) {
      object3D.traverse((child: THREE.Object3D) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh && mesh.material) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mesh.material = mat.clone();
          (mesh.material as THREE.MeshStandardMaterial).color.set(hex);
        }
      });
      capturedColor = hex;
    }
  }
</script>

<div class="ar-wrapper">
  <div bind:this={container} class="ar-container"></div>

  <div class="ui-layer">
    {#if arStarted}
      <div class="crosshair">＋</div>

      <div class="bottom-ui">
        <div class="color-display" style="background-color: {capturedColor}">
          Warna: {capturedColor}
        </div>
        <button class="scan-btn" onclick={captureColor}>
          📸 Ambil Warna Marker
        </button>
        <p class="instruction">
          Arahkan kamera ke gambar outline, lalu tekan tombol.
        </p>
      </div>
    {:else}
      <div class="loading-screen">
        <div class="spinner"></div>
        <p>{loadingMsg}</p>
      </div>
    {/if}
  </div>
</div>

<style>
  .ar-wrapper {
    position: relative;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    background: #000;
  }
  .ar-container {
    width: 100%;
    height: 100%;
  }
  .ui-layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }
  .crosshair {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    font-size: 2rem;
    color: rgba(255, 255, 255, 0.65);
    text-shadow: 0 0 6px rgba(0, 0, 0, 0.9);
    user-select: none;
  }
  .bottom-ui {
    position: absolute;
    bottom: 40px;
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }
  .scan-btn {
    pointer-events: auto;
    background: #fff;
    border: 2px solid #333;
    padding: 14px 36px;
    font-size: 1.1rem;
    border-radius: 50px;
    font-weight: bold;
    cursor: pointer;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45);
    transition: transform 0.1s, box-shadow 0.1s;
  }
  .scan-btn:active {
    transform: scale(0.95);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
  }
  .color-display {
    padding: 8px 22px;
    border-radius: 8px;
    color: #fff;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
    font-weight: bold;
    border: 2px solid rgba(255, 255, 255, 0.8);
    font-size: 0.95rem;
  }
  .instruction {
    background: rgba(0, 0, 0, 0.6);
    color: #fff;
    padding: 6px 14px;
    border-radius: 6px;
    font-size: 0.85rem;
    margin: 0;
  }
  .loading-screen {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    color: #fff;
    font-size: 1rem;
  }
  .spinner {
    width: 46px;
    height: 46px;
    border: 4px solid rgba(255, 255, 255, 0.25);
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin 0.75s linear infinite;
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
</style>
