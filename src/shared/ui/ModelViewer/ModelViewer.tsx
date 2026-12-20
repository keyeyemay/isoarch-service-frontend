import "./ModelViewer.css";
import { lazy, Suspense, type FC } from "react";
import type { ModelViewerProps } from "./types";

// Three.js загружается отдельным чанком только на страницах, где есть 3D-модель.
const ModelViewerCanvas = lazy(() => import("./ModelViewerCanvas"));

export const ModelViewer: FC<ModelViewerProps> = ({ className, ...props }) => {
  const classes = `model-viewer ${className ?? ""}`;
  return (
    <Suspense fallback={<div className={classes} />}>
      <ModelViewerCanvas className={classes} {...props} />
    </Suspense>
  );
};
