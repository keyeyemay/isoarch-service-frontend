import "../../../shared/ui/roundIconButton.css";
import "./SignatureSlide.css";
import type { FC } from "react";
import { formatAngle, formatDelta } from "../../../entities/isotopic-signature";
import { ExpandableDescription } from "../../../features/expand-description";
import { NextSignatureButton } from "../../../features/next-signature";
import { LikeButton } from "../../../features/toggle-like";
import { DEFAULT_MODEL } from "../../../shared/config/media";
import { ModelViewer } from "../../../shared/ui/ModelViewer";

/** Состояние отложенного поворота после открытия ленты с ?next=true. */
export type RotationStatus = "waiting" | "updated";

const ROTATION_STATUS_TEXT: Record<RotationStatus, string> = {
  waiting: "Асинхронный сервис поворачивает модель…",
  updated: "Положение модели обновлено",
};

interface Props {
  title: string;
  description: string | null;
  delta_c13: number | null;
  delta_n15: number | null;
  model_url: string;
  rotation_x: number;
  rotation_y: number;
  likes_count: number;
  rotationStatus?: RotationStatus;
  /** Порядковый номер в наборе ленты из Redis; не задан для карточки, открытой из каталога. */
  position?: { ordinal: number; size: number; batch: number };
  liked: boolean;
  disabled: boolean;
  onLike: () => void;
  onNext: () => void;
}

export const SignatureSlide: FC<Props> = ({
  title,
  description,
  delta_c13,
  delta_n15,
  model_url,
  rotation_x,
  rotation_y,
  likes_count,
  rotationStatus,
  position,
  liked,
  disabled,
  onLike,
  onNext,
}) => {
  return (
    <>
      <ModelViewer
        className="feed__model"
        src={model_url}
        fallback={DEFAULT_MODEL}
        rotationX={rotation_x}
        rotationY={rotation_y}
        lift={0.35}
      />
      <div className="feed__gradient" />
      <div className="feed__rotation" title="Положение 3D-модели: углы поворота вокруг осей X и Y">
        <span>X {formatAngle(rotation_x)}</span>
        <span>Y {formatAngle(rotation_y)}</span>
      </div>
      {rotationStatus && (
        <div className={`feed__rotation-status feed__rotation-status--${rotationStatus}`} role="status">
          {ROTATION_STATUS_TEXT[rotationStatus]}
        </div>
      )}
      {position && (
        <div className="feed__position" title={`Набор ${position.batch}: карточка ${position.ordinal} из ${position.size}`}>
          <span className="feed__position-ordinal">
            {position.ordinal}/{position.size}
          </span>
          <span className="feed__position-batch">набор {position.batch}</span>
        </div>
      )}

      <div className="feed__overlay">
        <div className="feed__row">
          <div className="feed__info">
            <h1 className="feed__title">{title}</h1>
            {description && <ExpandableDescription text={description} />}
          </div>

          <div className="feed__actions">
            <div className="feed__param-chip" title="Углерод δ¹³C">
              <span className="feed__param-name">δ¹³C</span>
              <span className="feed__param-val">{formatDelta(delta_c13)}</span>
            </div>
            <div className="feed__param-chip" title="Азот δ¹⁵N">
              <span className="feed__param-name">δ¹⁵N</span>
              <span className="feed__param-val">{formatDelta(delta_n15)}</span>
            </div>

            <LikeButton liked={liked} likesCount={likes_count} onToggle={onLike} disabled={disabled} />

            <NextSignatureButton onClick={onNext} disabled={disabled} />
          </div>
        </div>
      </div>
    </>
  );
};
