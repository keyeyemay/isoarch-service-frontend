import { useEffect, useRef, type FC } from "react";
import {
  Box3,
  DirectionalLight,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  Scene,
  Sphere,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ModelViewerProps } from "./types";

const FOV = 35;
/** Доля оставшегося угла, на которую модель доворачивается за кадр: плавный переход к новому положению. */
const EASING = 0.08;
const EPSILON = 1e-4;

/** Кратчайшая разность углов в радианах, чтобы 350° → 10° поворачивало на 20°, а не на 340°. */
const angleDelta = (from: number, to: number) => {
  const diff = (to - from) % (Math.PI * 2);
  return diff > Math.PI ? diff - Math.PI * 2 : diff < -Math.PI ? diff + Math.PI * 2 : diff;
};

const disposeObject = (object: Object3D) => {
  object.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    child.geometry.dispose();
    const materials: Material[] = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value && typeof value === "object" && "isTexture" in value) (value as { dispose: () => void }).dispose();
      }
      material.dispose();
    }
  });
};

/** Модель в центре сцены и с радиусом ограничивающей сферы 1: любой GLB помещается в кадр одинаково. */
const normalize = (model: Object3D) => {
  const sphere = new Box3().setFromObject(model).getBoundingSphere(new Sphere());
  const scale = sphere.radius > 0 ? 1 / sphere.radius : 1;
  model.scale.setScalar(scale);
  model.position.copy(sphere.center.multiplyScalar(-scale));
  const wrapper = new Group();
  wrapper.add(model);
  return wrapper;
};

/**
 * Просмотр GLB-модели на Three.js. Положение модели задают углы rotationX и rotationY (градусы):
 * при их изменении (Short Polling принёс результат асинхронного сервиса) модель плавно поворачивается.
 */
const ModelViewerCanvas: FC<ModelViewerProps> = ({ src, fallback, rotationX, rotationY, lift = 0, className }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pivotRef = useRef<Group | null>(null);
  const targetRef = useRef({ x: MathUtils.degToRad(rotationX), y: MathUtils.degToRad(rotationY) });
  const requestRenderRef = useRef<() => void>(() => undefined);

  // Сцена, камера, свет и цикл отрисовки создаются один раз на всё время жизни компонента.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const scene = new Scene();
    scene.add(new HemisphereLight(0xffffff, 0x3a3f47, 2.2));
    const key = new DirectionalLight(0xffffff, 2.6);
    key.position.set(3, 5, 4);
    const rim = new DirectionalLight(0xffd9c2, 1.2);
    rim.position.set(-4, -2, -3);
    scene.add(key, rim);

    const pivot = new Group();
    pivot.rotation.set(targetRef.current.x, targetRef.current.y, 0);
    scene.add(pivot);
    pivotRef.current = pivot;

    const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
    const resize = () => {
      const width = container.clientWidth || 1;
      const height = container.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Сфера радиуса 1 должна помещаться и по высоте, и по ширине кадра.
      const vertical = MathUtils.degToRad(FOV) / 2;
      const horizontal = Math.atan(Math.tan(vertical) * camera.aspect);
      const distance = 1.02 / Math.sin(Math.min(vertical, horizontal));
      camera.position.set(0, -lift, distance);
      camera.lookAt(new Vector3(0, -lift, 0));
      camera.updateProjectionMatrix();
      requestRender();
    };

    let frame = 0;
    let dirty = true;
    const tick = () => {
      frame = 0;
      const { x, y } = targetRef.current;
      const dx = angleDelta(pivot.rotation.x, x);
      const dy = angleDelta(pivot.rotation.y, y);
      const moving = Math.abs(dx) > EPSILON || Math.abs(dy) > EPSILON;
      if (moving) {
        pivot.rotation.x += Math.abs(dx) > EPSILON ? dx * EASING : dx;
        pivot.rotation.y += Math.abs(dy) > EPSILON ? dy * EASING : dy;
      }
      if (moving || dirty) {
        renderer.render(scene, camera);
        dirty = false;
      }
      if (moving) frame = requestAnimationFrame(tick);
    };
    const requestRender = () => {
      dirty = true;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    requestRenderRef.current = requestRender;

    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      disposeObject(pivot);
      pivotRef.current = null;
      requestRenderRef.current = () => undefined;
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [lift]);

  // Загрузка модели; при ошибке (нет файла в MinIO, повреждённый GLB) — модель по умолчанию.
  useEffect(() => {
    let cancelled = false;
    let loaded: Object3D | null = null;
    const loader = new GLTFLoader();
    const load = async () => {
      const urls = src && src !== fallback ? [src, fallback] : [fallback];
      for (const url of urls) {
        try {
          const gltf = await loader.loadAsync(url);
          if (cancelled) {
            disposeObject(gltf.scene);
            return;
          }
          loaded = normalize(gltf.scene);
          pivotRef.current?.add(loaded);
          requestRenderRef.current();
          return;
        } catch {
          // следующий адрес — модель по умолчанию
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
      if (loaded) {
        loaded.removeFromParent();
        disposeObject(loaded);
      }
    };
  }, [src, fallback, lift]);

  // Новые углы из Short Polling: меняем только цель, цикл отрисовки доворачивает модель.
  useEffect(() => {
    targetRef.current = { x: MathUtils.degToRad(rotationX), y: MathUtils.degToRad(rotationY) };
    requestRenderRef.current();
  }, [rotationX, rotationY]);

  return <div ref={containerRef} className={className} />;
};

export default ModelViewerCanvas;
