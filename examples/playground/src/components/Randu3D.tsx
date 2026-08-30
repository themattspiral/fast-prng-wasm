import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { randuTriples, RANDU_PLANE_NORMAL, RANDU_PLANE_COUNT } from '../scene/randu';

const POINT_COUNT = 22000;
const HEIGHT = 380;
const CAMERA_DISTANCE = 2.3;

export function Randu3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const revealRef = useRef<() => void>(() => {});
  const [autoRotate, setAutoRotate] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let width = container.clientWidth || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0f26);

    const camera = new THREE.PerspectiveCamera(45, width / HEIGHT, 0.01, 100);
    camera.position.set(1.7, 1.3, 2.0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, HEIGHT);
    container.appendChild(renderer.domElement);

    // RANDU points, and a wireframe of the unit cube, both centered on the origin.
    const group = new THREE.Group();
    group.position.set(-0.5, -0.5, -0.5);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(randuTriples(POINT_COUNT), 3));
    const material = new THREE.PointsMaterial({ color: 0xb18bff, size: 0.011, sizeAttenuation: true });
    group.add(new THREE.Points(geometry, material));

    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    const boxMaterial = new THREE.LineBasicMaterial({ color: 0x3a4150 });
    const box = new THREE.LineSegments(boxEdges, boxMaterial);
    box.position.set(0.5, 0.5, 0.5);
    group.add(box);
    scene.add(group);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.8;
    controls.target.set(0, 0, 0);
    controls.addEventListener('start', () => setAutoRotate(false));
    controlsRef.current = controls;

    // Snap to the plane-normal direction so the 15 planes stack into visible sheets.
    revealRef.current = () => {
      const [nx, ny, nz] = RANDU_PLANE_NORMAL;
      const len = Math.hypot(nx, ny, nz);
      camera.position.set((nx / len) * CAMERA_DISTANCE, (ny / len) * CAMERA_DISTANCE, (nz / len) * CAMERA_DISTANCE);
      camera.lookAt(0, 0, 0);
      controls.update();
      setAutoRotate(false);
    };

    let raf = 0;
    const animate = () => {
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      width = container.clientWidth || width;
      camera.aspect = width / HEIGHT;
      camera.updateProjectionMatrix();
      renderer.setSize(width, HEIGHT);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      geometry.dispose();
      material.dispose();
      boxEdges.dispose();
      boxMaterial.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      controlsRef.current = null;
    };
  }, []);

  // Keep the live controls in sync with the toggle.
  useEffect(() => {
    if (controlsRef.current) controlsRef.current.autoRotate = autoRotate;
  }, [autoRotate]);

  return (
    <div className="randu3d">
      <div className="controls-row">
        <button type="button" className="secondary" onClick={() => setAutoRotate((v) => !v)}>
          {autoRotate ? 'Pause rotation' : 'Auto-rotate'}
        </button>
        <button type="button" onClick={() => revealRef.current()}>Reveal the {RANDU_PLANE_COUNT} planes</button>
        <span className="muted">Drag to orbit. The planes only line up from one direction.</span>
      </div>
      <div ref={containerRef} className="randu3d__canvas" style={{ height: HEIGHT }} />
    </div>
  );
}
