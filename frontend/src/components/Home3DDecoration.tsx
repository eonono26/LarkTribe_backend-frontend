"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

/** Lightweight abstract 3D ornament; independent of product models and safe to skip on reduced-motion devices. */
export default function Home3DDecoration() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The ornament is desktop-only; skip WebGL setup entirely on smaller screens.
    if (!window.matchMedia("(min-width: 1280px)").matches || node.clientWidth < 1 || node.clientHeight < 1) return;
    let visible = true;
    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 0, 7);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    node.appendChild(renderer.domElement);

    const sculpture = new THREE.Group();
    scene.add(sculpture);
    const gold = new THREE.MeshPhysicalMaterial({ color: 0xc8a86a, metalness: 0.72, roughness: 0.24, clearcoat: 0.8 });
    const ivory = new THREE.MeshPhysicalMaterial({ color: 0xf2e8d8, metalness: 0.18, roughness: 0.28, clearcoat: 0.9 });
    const dark = new THREE.MeshPhysicalMaterial({ color: 0x544438, metalness: 0.55, roughness: 0.3 });

    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.92, 0.19, 112, 12, 2, 3), gold);
    knot.rotation.set(0.45, 0.2, -0.25);
    sculpture.add(knot);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.025, 8, 96), ivory);
    ring.rotation.set(1.1, 0.2, 0.55);
    sculpture.add(ring);

    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 72), dark);
    innerRing.rotation.set(0.2, 1.15, 0.2);
    sculpture.add(innerRing);

    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 20), ivory);
    pearl.position.set(1.35, 0.45, 0.2);
    sculpture.add(pearl);

    scene.add(new THREE.AmbientLight(0xffffff, 1.5));
    const key = new THREE.DirectionalLight(0xfff0d8, 3.1);
    key.position.set(3, 4, 5);
    scene.add(key);
    const rim = new THREE.PointLight(0xc9a66b, 12, 12);
    rim.position.set(-3, -1, 2);
    scene.add(rim);

    const resize = () => {
      const w = Math.max(1, node.clientWidth);
      const h = Math.max(1, node.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !reduced && !frame) animate();
      else if (!visible && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }, { threshold: 0.05 });
    visibility.observe(node);

    const onPointerMove = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      targetY = ((event.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 0.65;
      targetX = ((event.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * -0.45;
    };
    const onPointerLeave = () => { targetX = 0; targetY = 0; };
    node.addEventListener("pointermove", onPointerMove);
    node.addEventListener("pointerleave", onPointerLeave);

    const animate = () => {
      if (!visible || reduced) return;
      sculpture.rotation.y += 0.0022 + (targetY - sculpture.rotation.y) * 0.035;
      sculpture.rotation.x += (targetX - sculpture.rotation.x) * 0.035;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    };
    resize();
    if (!reduced) animate();

    return () => {
      observer.disconnect();
      visibility.disconnect();
      node.removeEventListener("pointermove", onPointerMove);
      node.removeEventListener("pointerleave", onPointerLeave);
      if (frame) cancelAnimationFrame(frame);
      sculpture.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const material = object.material;
          if (Array.isArray(material)) material.forEach((m) => m.dispose());
          else material.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute right-[2%] top-[8%] z-20 hidden h-[min(28vw,360px)] w-[min(28vw,360px)] opacity-80 xl:block">
      <div ref={host} className="pointer-events-auto h-full w-full cursor-grab active:cursor-grabbing" />
    </div>
  );
}
