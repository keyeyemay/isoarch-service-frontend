import "./MediaUpload.css";
import type { FC } from "react";
import { formatAngle } from "../../../entities/isotopic-signature";
import { DEFAULT_IMAGE, DEFAULT_MODEL } from "../../../shared/config/media";
import { useFallbackSrc } from "../../../shared/lib/useFallbackSrc";
import { ModelViewer } from "../../../shared/ui/ModelViewer";

interface Props {
  imageSrc: string;
  modelSrc: string;
  rotationX: number;
  rotationY: number;
}

export const MediaUpload: FC<Props> = ({ imageSrc, modelSrc, rotationX, rotationY }) => {
  const image = useFallbackSrc(imageSrc, DEFAULT_IMAGE);

  return (
    <div className="media-upload">
      <div className="upload-card">
        <div className="upload-card__preview">
          <img src={image.src} alt="Фото образца" onError={image.onError} />
        </div>
        <span className="upload-card__label">Фото образца</span>
      </div>
      <div className="upload-card">
        <div className="upload-card__preview upload-card__preview--model">
          <ModelViewer src={modelSrc} fallback={DEFAULT_MODEL} rotationX={rotationX} rotationY={rotationY} />
        </div>
        <span className="upload-card__label">
          3D-модель · X {formatAngle(rotationX)} · Y {formatAngle(rotationY)}
        </span>
      </div>
    </div>
  );
};
