export interface ModelViewerProps {
  /** Адрес GLB-модели (MinIO через /s3 или blob: для предпросмотра выбранного файла). */
  src: string;
  /** Модель по умолчанию, если src пустой или не загрузился. */
  fallback: string;
  /** Угол поворота вокруг оси X, градусы. */
  rotationX: number;
  /** Угол поворота вокруг оси Y, градусы. */
  rotationY: number;
  /** Сдвиг модели вверх в долях её радиуса: в ленте нижнюю часть кадра закрывает описание. */
  lift?: number;
  className?: string;
}
