import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { describeCupSide, getResultMessage } from '../domain/shengbei';
import {
  THROW_SETTLE_SECONDS,
  createCupRollPlan,
  getCupRollPose,
  type CupRollPlan,
} from '../domain/throwMotion';
import type { CupPair, CupResult, GesturePhase } from '../domain/types';

type ShengbeiSceneProps = {
  cupSides: CupPair | null;
  result: CupResult | null;
  phase: GesturePhase;
  webglSupported: boolean;
};

export function detectWebglSupport(): boolean {
  if (typeof document === 'undefined' || typeof WebGLRenderingContext === 'undefined') {
    return false;
  }

  const canvas = document.createElement('canvas');
  return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
}

export default function ShengbeiScene({
  cupSides,
  result,
  phase,
  webglSupported,
}: ShengbeiSceneProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ cupSides, phase });
  const [renderFailed, setRenderFailed] = useState(false);

  stateRef.current = { cupSides, phase };

  useEffect(() => {
    if (!webglSupported || !hostRef.current) {
      return;
    }

    if (typeof WebGLRenderingContext === 'undefined') {
      setRenderFailed(true);
      return;
    }

    const host = hostRef.current;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 6.25, 2.65);
    camera.lookAt(0, 0.02, -0.18);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setRenderFailed(true);
      return;
    }
    setRenderFailed(false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const tableTexture = createWoodTexture(0x9b6639, 0xd6a66a, 22);
    const cupTexture = createWoodTexture(0x8d4d27, 0xd38a4a, 32);

    const ambient = new THREE.HemisphereLight(0xfff4dc, 0x26352f, 1.65);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffdfaa, 4.2);
    keyLight.position.set(-3.6, 5.4, 4.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 18;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8fb6a4, 1.1);
    rimLight.position.set(4, 2.7, -3);
    scene.add(rimLight);

    const table = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 0.28, 4.45),
      new THREE.MeshStandardMaterial({
        map: tableTexture,
        color: 0xb57943,
        roughness: 0.68,
        metalness: 0.05,
      }),
    );
    table.position.set(0, -0.22, -0.22);
    table.receiveShadow = true;
    table.castShadow = true;
    scene.add(table);

    const altarEdge = new THREE.Mesh(
      new THREE.BoxGeometry(7.72, 0.18, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x6d3e24, roughness: 0.76 }),
    );
    altarEdge.position.set(0, -0.08, 2.04);
    altarEdge.castShadow = true;
    scene.add(altarEdge);

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 8),
      new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.18 }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -0.075, -0.2);
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const cups = [createCup(cupTexture), createCup(cupTexture)];
    cups[0].position.x = -0.72;
    cups[1].position.x = 0.72;
    cups.forEach((cup) => scene.add(cup));

    const clock = new THREE.Clock();

    function resize() {
      const width = host.clientWidth || 640;
      const height = host.clientHeight || 480;
      camera.aspect = width / height;
      if (camera.aspect > 1.45) {
        camera.position.set(0, 6.25, 2.65);
      } else {
        camera.position.set(0, 6.75, 3.15);
      }
      camera.lookAt(0, 0.02, -0.18);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    }

    let throwPlans: [CupRollPlan, CupRollPlan] = [
      createCupRollPlan(0, 0.34),
      createCupRollPlan(1, 0.72),
    ];

    function animateCup(cup: THREE.Group, index: number, elapsed: number) {
      const { cupSides: sides, phase: currentPhase } = stateRef.current;
      const side = sides?.[index];
      const baseX = index === 0 ? -0.56 : 0.56;

      if (currentPhase === 'throwing' && side) {
        const pose = getCupRollPose(throwPlans[index], elapsed, side);
        cup.position.set(...pose.position);
        cup.rotation.set(...pose.rotation);
        return;
      }

      if (currentPhase === 'revealed' && side) {
        const pose = getCupRollPose(throwPlans[index], THROW_SETTLE_SECONDS, side);
        cup.position.set(...pose.position);
        cup.rotation.set(...pose.rotation);
        return;
      }

      const idle = Math.sin(clock.elapsedTime * 1.2 + index) * 0.04;
      cup.position.set(baseX, 0.2 + idle, -0.12);
      cup.rotation.set(0.05, index === 0 ? 0.22 : -0.22, index === 0 ? -0.08 : 0.08);
    }

    let throwingStartedAt = 0;
    let lastPhase: GesturePhase = stateRef.current.phase;

    let frameId = 0;

    function renderLoop() {
      resize();
      const phaseNow = stateRef.current.phase;
      if (phaseNow === 'throwing' && lastPhase !== 'throwing') {
        throwingStartedAt = clock.elapsedTime;
        throwPlans = [
          createCupRollPlan(0, Math.random()),
          createCupRollPlan(1, Math.random()),
        ];
      }
      lastPhase = phaseNow;

      const elapsed = clock.elapsedTime - throwingStartedAt;
      cups.forEach((cup, index) => animateCup(cup, index, elapsed));
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(renderLoop);
    }

    renderLoop();

    return () => {
      cancelAnimationFrame(frameId);
      host.removeChild(renderer.domElement);
      renderer.dispose();
      table.geometry.dispose();
      altarEdge.geometry.dispose();
      shadowPlane.geometry.dispose();
      tableTexture.dispose();
      cupTexture.dispose();
      cups.forEach(disposeObject);
    };
  }, [webglSupported]);

  if (!webglSupported || renderFailed) {
    return (
      <div className="simple-result" aria-label="简化圣杯结果">
        <p>当前浏览器无法启用 3D 画面，将以简化方式显示结果。</p>
        {cupSides ? (
          <div className="simple-cups">
            <span>{describeCupSide(cupSides[0])}</span>
            <span>{describeCupSide(cupSides[1])}</span>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="scene-wrap">
      <div ref={hostRef} className="scene-canvas" aria-label="木质圣杯投掷场景" />
      {result && phase === 'revealed' ? (
        <div className="scene-result" aria-live="polite">
          <span>{getResultMessage(result).title}</span>
        </div>
      ) : null}
    </div>
  );
}

function createCup(woodTexture: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const backMaterial = new THREE.MeshStandardMaterial({
    map: woodTexture,
    color: 0x9f4a2a,
    roughness: 0.57,
    metalness: 0.02,
  });
  const faceMaterial = new THREE.MeshStandardMaterial({
    map: woodTexture,
    color: 0xeab17a,
    roughness: 0.6,
    metalness: 0.01,
    side: THREE.DoubleSide,
  });
  const edgeMaterial = new THREE.MeshStandardMaterial({
    map: woodTexture,
    color: 0xc87942,
    roughness: 0.55,
    metalness: 0.02,
  });
  const shadowMaterial = new THREE.MeshStandardMaterial({
    map: woodTexture,
    color: 0x6f2d1d,
    roughness: 0.72,
    metalness: 0.01,
    side: THREE.DoubleSide,
  });

  const cupShape = createJiaobeiShape();
  const bodyGeometry = new THREE.ExtrudeGeometry(cupShape, {
    depth: 0.084,
    bevelEnabled: true,
    bevelSize: 0.018,
    bevelThickness: 0.02,
    bevelSegments: 8,
    curveSegments: 36,
  });
  bodyGeometry.rotateX(Math.PI / 2);
  bodyGeometry.center();

  const body = new THREE.Mesh(bodyGeometry, backMaterial);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const face = new THREE.Mesh(new THREE.ShapeGeometry(cupShape, 36), faceMaterial);
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.078;
  face.scale.set(0.995, 0.995, 1);
  face.castShadow = false;
  group.add(face);

  const underside = new THREE.Mesh(new THREE.ShapeGeometry(cupShape, 36), shadowMaterial);
  underside.rotation.x = Math.PI / 2;
  underside.position.y = -0.064;
  underside.scale.set(0.94, 0.94, 1);
  underside.castShadow = true;
  group.add(underside);

  [
    { y: -0.089, scale: 0.76, color: backMaterial },
    { y: -0.111, scale: 0.55, color: shadowMaterial },
  ].forEach((layer) => {
    const bulge = new THREE.Mesh(new THREE.ShapeGeometry(createJiaobeiDomeShape(), 28), layer.color);
    bulge.rotation.x = Math.PI / 2;
    bulge.position.y = layer.y;
    bulge.scale.set(layer.scale, layer.scale, 1);
    bulge.castShadow = true;
    group.add(bulge);
  });

  const edge = new THREE.Mesh(new THREE.ExtrudeGeometry(createJiaobeiRimShape(), {
    depth: 0.026,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 5,
    curveSegments: 28,
  }), edgeMaterial);
  edge.geometry.rotateX(Math.PI / 2);
  edge.geometry.center();
  edge.position.y = 0.088;
  edge.castShadow = true;
  group.add(edge);

  group.scale.set(0.62, 0.62, 0.62);

  return group;
}

function createJiaobeiShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-0.86, -0.4);
  shape.bezierCurveTo(-0.26, -0.75, 0.56, -0.6, 0.92, -0.08);
  shape.bezierCurveTo(0.74, 0.42, 0.14, 0.64, -0.64, 0.44);
  shape.bezierCurveTo(-0.34, 0.15, -0.5, -0.12, -0.86, -0.4);
  return shape;
}

function createJiaobeiRimShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-0.68, 0.32);
  shape.bezierCurveTo(-0.1, 0.14, 0.45, 0.12, 0.77, -0.02);
  shape.bezierCurveTo(0.34, 0.21, -0.24, 0.27, -0.68, 0.32);
  return shape;
}

function createJiaobeiDomeShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-0.72, -0.34);
  shape.bezierCurveTo(-0.24, -0.58, 0.45, -0.46, 0.78, -0.04);
  shape.bezierCurveTo(0.48, 0.28, -0.08, 0.38, -0.62, 0.25);
  shape.bezierCurveTo(-0.4, 0.05, -0.48, -0.16, -0.72, -0.34);
  return shape;
}

function createWoodTexture(base: number, line: number, lineCount: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) {
    return new THREE.CanvasTexture(canvas);
  }

  context.fillStyle = `#${base.toString(16).padStart(6, '0')}`;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = `#${line.toString(16).padStart(6, '0')}`;
  context.globalAlpha = 0.28;
  context.lineWidth = 2;

  for (let index = 0; index < lineCount; index += 1) {
    const y = (index / lineCount) * canvas.height;
    context.beginPath();
    context.moveTo(0, y);
    for (let x = 0; x <= canvas.width; x += 42) {
      context.lineTo(x, y + Math.sin(index * 0.8 + x * 0.018) * 9);
    }
    context.stroke();
  }

  context.globalAlpha = 0.16;
  for (let index = 0; index < 1800; index += 1) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    context.fillRect(x, y, 1.2, 1.2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.6, 2.6);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function disposeObject(object: THREE.Object3D) {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((material) => material.dispose());
    }
  });
}
