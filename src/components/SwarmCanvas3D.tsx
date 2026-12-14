'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { AgentId } from '@/lib/agents/schemas';

const AGENT_X: Record<AgentId, number> = {
  scout: -4.2,
  chaos: -1.4,
  critic: 1.4,
  synthesizer: 4.2,
};

export function SwarmCanvas3D({ activeAgent, running }: { activeAgent: AgentId | null; running: boolean }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ activeAgent, running });
  stateRef.current = { activeAgent, running };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050506, 0.075);

    const camera = new THREE.PerspectiveCamera(44, el.clientWidth / Math.max(1, el.clientHeight), 0.1, 80);
    camera.position.set(0, 2.5, 9.2);
    camera.lookAt(0, 0.2, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);

    // 1. Monochrome 3D Point-Cloud Flowing Terrain (single draw call)
    const cols = 110;
    const rows = 70;
    const count = cols * rows;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const baseXZ = new Float32Array(count * 2);

    let ptr = 0;
    let xzPtr = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = (c / (cols - 1) - 0.5) * 16;
        const z = (r / (rows - 1) - 0.5) * 10;
        baseXZ[xzPtr++] = x;
        baseXZ[xzPtr++] = z;
        positions[ptr] = x;
        positions[ptr + 1] = 0;
        positions[ptr + 2] = z;
        colors[ptr] = 0.8;
        colors[ptr + 1] = 0.8;
        colors[ptr + 2] = 0.84;
        ptr += 3;
      }
    }

    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const terrainMat = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      sizeAttenuation: true,
      depthWrite: false,
    });
    const terrain = new THREE.Points(terrainGeo, terrainMat);
    scene.add(terrain);

    // 2. Ambient Starfield Dust (single draw call)
    const starCount = 220;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 20;
      starPos[i * 3 + 1] = 1.2 + Math.random() * 6.5;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 14 - 2;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.04,
      transparent: true,
      opacity: 0.45,
      sizeAttenuation: true,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 0.9;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 0.45;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / Math.max(1, el.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener('resize', onResize);

    let last = performance.now();
    let elapsed = 0;

    renderer.setAnimationLoop((now) => {
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const { activeAgent: active, running: isRunning } = stateRef.current;
      elapsed += dt * (isRunning ? 1.35 : 0.48);

      const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
      const colAttr = terrainGeo.attributes.color as THREE.BufferAttribute;
      const posArr = posAttr.array as Float32Array;
      const colArr = colAttr.array as Float32Array;
      const activeX = active ? AGENT_X[active] : null;

      for (let i = 0; i < count; i++) {
        const x = baseXZ[i * 2];
        const z = baseXZ[i * 2 + 1];

        // Flowing organic ridges inspired by point-cloud topographic dunes
        const ridge1 = Math.sin(x * 0.42 + elapsed * 0.8 + z * 0.25) * 0.65;
        const ridge2 = Math.cos(z * 0.55 - elapsed * 0.6 + x * 0.18) * 0.48;
        const crest = Math.exp(-Math.pow((z + Math.sin(x * 0.35 + elapsed * 0.4) * 1.4) * 0.48, 2)) * 1.15;
        let y = (ridge1 + ridge2) * 0.55 + crest - 0.45;

        // Subtle luminous vertical beacon pulse at active agent coordinate
        let glow = 0;
        if (activeX !== null) {
          const dist = Math.hypot(x - activeX, z);
          if (dist < 2.2) {
            const wave = Math.exp(-dist * 1.1) * (0.9 + Math.sin(elapsed * 5 - dist * 3) * 0.25);
            y += wave;
            glow = Math.min(1, wave * 0.9);
          }
        }

        const idx = i * 3;
        posArr[idx + 1] = y;

        // Monochrome luminance: bright crisp white on crests, deep silver-gray in troughs
        const lum = Math.max(0.14, Math.min(1, 0.28 + (y + 0.6) * 0.42 + glow * 0.45));
        colArr[idx] = lum;
        colArr[idx + 1] = lum;
        colArr[idx + 2] = Math.min(1, lum * 1.03);
      }

      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;

      camera.position.x += (pointerX - camera.position.x) * dt * 2.5;
      camera.position.y += (2.5 - pointerY - camera.position.y) * dt * 2.5;
      camera.lookAt(0, 0.25, 0);
      stars.rotation.y = elapsed * 0.025;

      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      terrainGeo.dispose();
      terrainMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={mountRef} className="w-full h-[320px] sm:h-[400px]" aria-label="3D Monochrome Swarm Terrain" />;
}
