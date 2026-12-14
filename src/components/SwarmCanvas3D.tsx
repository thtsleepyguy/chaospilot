'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { AgentId } from '@/lib/agents/schemas';

const NODES: { id: AgentId; pos: [number, number, number]; color: number }[] = [
  { id: 'scout', pos: [-2.4, 0.35, 0], color: 0xf2bd61 },
  { id: 'chaos', pos: [-0.8, -0.35, 0.4], color: 0xe32222 },
  { id: 'critic', pos: [0.8, 0.35, -0.3], color: 0x8bc8d9 },
  { id: 'synthesizer', pos: [2.4, -0.25, 0], color: 0x9bc98d },
];

export function SwarmCanvas3D({ activeAgent, running }: { activeAgent: AgentId | null; running: boolean }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ activeAgent, running });
  stateRef.current = { activeAgent, running };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, el.clientWidth / Math.max(1, el.clientHeight), 0.1, 50);
    camera.position.set(0, 0.35, 5.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(4, 5, 6);
    scene.add(keyLight);

    // 4 agent nodes (shared geometry)
    const nodeGeo = new THREE.IcosahedronGeometry(0.32, 1);
    const meshes: Record<AgentId, THREE.Mesh> = {} as Record<AgentId, THREE.Mesh>;
    const mats: THREE.MeshStandardMaterial[] = [];

    NODES.forEach((n) => {
      const mat = new THREE.MeshStandardMaterial({
        color: n.color,
        emissive: n.color,
        emissiveIntensity: 0.25,
        roughness: 0.3,
        metalness: 0.6,
      });
      mats.push(mat);
      const mesh = new THREE.Mesh(nodeGeo, mat);
      mesh.position.set(...n.pos);
      scene.add(mesh);
      meshes[n.id] = mesh;
    });

    // Connecting topology line (1 draw call)
    const lineGeo = new THREE.BufferGeometry().setFromPoints(NODES.map((n) => new THREE.Vector3(...n.pos)));
    const lineMat = new THREE.LineBasicMaterial({ color: 0x3a3a44, transparent: true, opacity: 0.85 });
    scene.add(new THREE.Line(lineGeo, lineMat));

    // Instanced telemetry particles (1 draw call for 48 particles)
    const pCount = 48;
    const pGeo = new THREE.SphereGeometry(0.028, 6, 6);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xe32222 });
    const particles = new THREE.InstancedMesh(pGeo, pMat, pCount);
    const dummy = new THREE.Object3D();
    scene.add(particles);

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
      elapsed += dt * (isRunning ? 1.8 : 0.65);

      NODES.forEach((n, idx) => {
        const mesh = meshes[n.id];
        const mat = mats[idx];
        const isHot = active === n.id;
        mesh.rotation.y += dt * (isHot ? 2.4 : 0.55);
        mesh.rotation.x += dt * (isHot ? 1.2 : 0.25);
        mesh.position.y = n.pos[1] + Math.sin(elapsed * 1.4 + idx) * 0.08;
        const targetScale = isHot ? 1.28 : 1.0;
        mesh.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), dt * 6);
        mat.emissiveIntensity += ((isHot ? 0.95 : 0.2) - mat.emissiveIntensity) * dt * 6;
      });

      for (let i = 0; i < pCount; i++) {
        const t = ((elapsed * 0.18 + i / pCount) % 1) * (NODES.length - 1);
        const seg = Math.min(NODES.length - 2, Math.floor(t));
        const f = t - seg;
        const a = NODES[seg].pos;
        const b = NODES[seg + 1].pos;
        dummy.position.set(
          a[0] + (b[0] - a[0]) * f,
          a[1] + (b[1] - a[1]) * f + Math.sin(elapsed * 3 + i) * 0.06,
          a[2] + (b[2] - a[2]) * f,
        );
        dummy.updateMatrix();
        particles.setMatrixAt(i, dummy.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', onResize);
      nodeGeo.dispose();
      mats.forEach((m) => m.dispose());
      lineGeo.dispose();
      lineMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={mountRef} className="w-full h-44 sm:h-52" aria-label="3D Agent Swarm Topology" />;
}
