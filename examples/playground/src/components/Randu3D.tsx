import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  randuTriples, RANDU_PLANE_NORMAL, RANDU_PLANE_COUNT, RANDU_REVEAL_DIRECTION, RANDU_VIEW_HEIGHT,
} from '../scene/randu';
import { useInView } from '../hooks/useInView';

type Direction = readonly [number, number, number];

const POINT_COUNT = 22000;
const POINT_SIZE_PX = 2;
const CAMERA_DISTANCE = 2.3;
const INITIAL_CAMERA_DIRECTION: Direction = [1.7, 1.3, 2.0];
const CAMERA_MOVE_MS = 1000;
const AUTO_ROTATE_SPEED = 0.8;
// the smaller side of the view shows this many scene units. The unit cube's diagonal
// is about 1.73, so the cube fits in the view at any rotation
const VIEW_SIZE_UNITS = 2.1;

interface CameraMove {
  from: THREE.Vector3;
  /** The rotation that takes `from` to the direction the camera is moving to. */
  rotation: THREE.Quaternion;
  startMs: number;
}

interface RenderLoop {
  start(): void;
  stop(): void;
}

const NO_ROTATION = new THREE.Quaternion();

function cameraPosition(direction: Direction): THREE.Vector3 {
  return new THREE.Vector3(...direction).normalize().multiplyScalar(CAMERA_DISTANCE);
}

/** Eases a 0 to 1 progress value, so that a camera move starts and ends slowly. */
function easeInOut(progress: number): number {
  return progress * progress * (3 - 2 * progress);
}

export function Randu3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const moveCameraRef = useRef<(direction: Direction) => void>(() => {});
  const renderLoopRef = useRef<RenderLoop | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const inView = useInView(containerRef);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let width = container.clientWidth || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0f26);

    // we use an orthographic camera, so that a plane seen edge-on is a line wherever it
    // is in the view. With a perspective camera, only the planes near the middle of the
    // view are seen exactly edge-on, and the others stay smeared out.
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
    const fitCamera = () => {
      const aspect = width / RANDU_VIEW_HEIGHT;
      const halfHeight = VIEW_SIZE_UNITS / 2 / Math.min(1, aspect);
      camera.left = -halfHeight * aspect;
      camera.right = halfHeight * aspect;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.updateProjectionMatrix();
    };
    fitCamera();
    camera.position.copy(cameraPosition(INITIAL_CAMERA_DIRECTION));

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, RANDU_VIEW_HEIGHT);
    container.appendChild(renderer.domElement);

    // the RANDU points and a wireframe of the unit cube, both centered on the origin
    const group = new THREE.Group();
    group.position.set(-0.5, -0.5, -0.5);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(randuTriples(POINT_COUNT), 3));
    const material = new THREE.PointsMaterial({ color: 0xb18bff, size: POINT_SIZE_PX, sizeAttenuation: false });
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
    controls.autoRotateSpeed = AUTO_ROTATE_SPEED;
    controls.target.set(0, 0, 0);
    controls.addEventListener('start', () => setAutoRotate(false));
    controlsRef.current = controls;

    // starts moving the camera around the cube to the given direction. The move itself
    // happens a little on every frame (below), and dragging is disabled until it's done
    let cameraMove: CameraMove | null = null;
    moveCameraRef.current = (direction: Direction) => {
      const from = camera.position.clone().normalize();
      const to = new THREE.Vector3(...direction).normalize();
      cameraMove = { from, rotation: new THREE.Quaternion().setFromUnitVectors(from, to), startMs: performance.now() };
      controls.enabled = false;
      controls.autoRotate = false;
      setAutoRotate(false);
    };

    let raf = 0;
    const renderFrame = (nowMs: number) => {
      if (cameraMove) {
        const progress = Math.min(1, Math.max(0, (nowMs - cameraMove.startMs) / CAMERA_MOVE_MS));
        const rotationSoFar = NO_ROTATION.clone().slerp(cameraMove.rotation, easeInOut(progress));
        camera.position.copy(cameraMove.from).applyQuaternion(rotationSoFar).multiplyScalar(CAMERA_DISTANCE);
        if (progress === 1) {
          cameraMove = null;
          controls.enabled = true;
        }
      }
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(renderFrame);
    };
    renderLoopRef.current = {
      start: () => {
        if (raf === 0) raf = requestAnimationFrame(renderFrame);
      },
      stop: () => {
        cancelAnimationFrame(raf);
        raf = 0;
      },
    };

    const onResize = () => {
      if (!container) return;
      width = container.clientWidth || width;
      fitCamera();
      renderer.setSize(width, RANDU_VIEW_HEIGHT);
    };
    window.addEventListener('resize', onResize);

    return () => {
      renderLoopRef.current?.stop();
      renderLoopRef.current = null;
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

  // only render while the view is on screen
  useEffect(() => {
    if (inView) renderLoopRef.current?.start();
    else renderLoopRef.current?.stop();
  }, [inView]);

  // keep the controls in sync with the toggle
  useEffect(() => {
    if (controlsRef.current) controlsRef.current.autoRotate = autoRotate;
  }, [autoRotate]);

  return (
    <div className="randu3d">
      <div className="controls-row">
        <button type="button" className="secondary" onClick={() => setAutoRotate((v) => !v)}>
          {autoRotate ? 'Pause rotation' : 'Auto-rotate'}
        </button>
        <button type="button" onClick={() => moveCameraRef.current(RANDU_REVEAL_DIRECTION)}>
          Reveal the {RANDU_PLANE_COUNT} planes
        </button>
        <button type="button" className="secondary" onClick={() => moveCameraRef.current(RANDU_PLANE_NORMAL)}>
          Back to looking random
        </button>
        <span className="muted">Drag to orbit. The planes only line up from certain directions.</span>
      </div>
      <div ref={containerRef} className="randu3d__canvas" style={{ height: RANDU_VIEW_HEIGHT }} />
    </div>
  );
}
