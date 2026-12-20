export const formatDelta = (value: number | null): string =>
  value === null ? "—" : `${value.toFixed(1)} ‰`;

/** Угол поворота 3D-модели в градусах. */
export const formatAngle = (value: number): string => `${value.toFixed(1)}°`;
