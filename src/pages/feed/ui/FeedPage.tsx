import "./FeedPage.css";
import { useEffect, useRef, useState, type FC } from "react";
import { Button } from "react-bootstrap";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  getNextSignature,
  getSignature,
  nextFeedCard,
  pollSignature,
  POLL_INTERVAL_MS,
  toggleLike,
  useCurrentSignature,
  useFeedError,
  useFeedPosition,
  useFeedStatus,
  useSignaturesError,
  useSignaturesLoading,
} from "../../../entities/isotopic-signature";
import { useIsAuthenticated } from "../../../entities/user";
import { ROUTES } from "../../../shared/config/routes";
import { useAppDispatch } from "../../../shared/lib/redux";
import { SignatureSlide, type RotationStatus } from "../../../widgets/signature-slide";

/** Карточка, показанная по ?next=true, и углы её модели в момент запуска асинхронного сервиса. */
interface NextCard {
  sourceId: number;
  id: number;
  rotation_x: number;
  rotation_y: number;
}

export const FeedPage: FC = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();

  const current = useCurrentSignature();
  const feed = useFeedPosition();
  const feedStatus = useFeedStatus();
  const feedError = useFeedError();
  const loading = useSignaturesLoading();
  const error = useSignaturesError();
  const isAuthenticated = useIsAuthenticated();

  // /feed/:id?next=true — показать следующую по ID публикацию и запустить асинхронный поворот её модели.
  const nextMode = searchParams.get("next") === "true";
  const [nextCard, setNextCard] = useState<NextCard | null>(null);
  // Одно открытие страницы — один запуск асинхронного сервиса (StrictMode в dev вызывает эффект дважды).
  const nextStartedFor = useRef<string | null>(null);

  // Ленту в Redis формирует AppLayout при загрузке приложения (startFeed).
  // /feed без ID → карточка, на которой остановилась сессия ленты.
  useEffect(() => {
    if (!id && feed) navigate(`${ROUTES.FEED}/${feed.id}`, { replace: true });
  }, [id, feed, navigate]);

  // /feed/:id из каталога или по прямой ссылке. Карточку, уже полученную из ленты, повторно не запрашиваем;
  // current намеренно не в зависимостях: nextFeedCard меняет его раньше, чем меняется id в URL.
  useEffect(() => {
    if (!id) return;
    if (nextMode) {
      if (nextStartedFor.current === location.key) return;
      nextStartedFor.current = location.key;
      dispatch(getNextSignature(Number(id)))
        .unwrap()
        .then(({ item }) =>
          setNextCard({ sourceId: Number(id), id: item.id, rotation_x: item.rotation_x, rotation_y: item.rotation_y }),
        )
        .catch(() => undefined);
    } else if (current?.id !== Number(id)) {
      dispatch(getSignature(Number(id)));
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- см. комментарий выше
  }, [dispatch, id, nextMode]);

  const activeNext = nextMode && nextCard?.sourceId === Number(id) ? nextCard : null;
  const shownId = nextMode ? (activeNext?.id ?? null) : Number(id);
  const signature = current && shownId !== null && current.id === shownId ? current : null;
  const isFeedCard = feed !== null && signature?.id === feed.id;

  // Short Polling: каждые POLL_INTERVAL_MS запрашиваем «ленту по id услуги» (GET /services/feed/{id} без next)
  // и показываем новое положение модели. Следующий запрос ставится только после ответа на предыдущий.
  const signatureId = signature?.id ?? null;
  useEffect(() => {
    if (signatureId === null) return;
    let stopped = false;
    let timer = 0;
    const poll = async () => {
      if (!document.hidden) await dispatch(pollSignature(signatureId));
      if (!stopped) timer = window.setTimeout(poll, POLL_INTERVAL_MS);
    };
    timer = window.setTimeout(poll, POLL_INTERVAL_MS);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [dispatch, signatureId]);

  const rotationStatus: RotationStatus | undefined =
    activeNext && signature
      ? signature.rotation_x === activeNext.rotation_x && signature.rotation_y === activeNext.rotation_y
        ? "waiting"
        : "updated"
      : undefined;

  const handleNext = () => {
    dispatch(nextFeedCard())
      .unwrap()
      .then((card) => navigate(`${ROUTES.FEED}/${card.id}`))
      .catch(() => undefined);
  };

  const handleLike = () => {
    if (!signature) return;
    if (!isAuthenticated) {
      navigate(ROUTES.LOGIN, { state: { from: location.pathname + location.search } });
      return;
    }
    dispatch(toggleLike({ id: signature.id, like: signature.is_liked ? 0 : 1 }));
  };

  const emptyMessage = id ? (error ?? "Сигнатура не найдена") : (feedError ?? "Лента пуста");
  const waiting = loading || (!id && (feedStatus === "idle" || feedStatus === "loading"));

  return (
    <main className="feed">
      <div className="feed__stage">
        {signature ? (
          <SignatureSlide
            key={signature.id}
            {...signature}
            rotationStatus={rotationStatus}
            position={isFeedCard ? { ordinal: feed.ordinal, size: feed.size, batch: feed.batch } : undefined}
            liked={isAuthenticated && signature.is_liked === 1}
            disabled={loading}
            onLike={handleLike}
            onNext={handleNext}
          />
        ) : (
          !waiting && (
            <div className="feed__empty">
              <p>{emptyMessage}</p>
              <Button variant="secondary" size="sm" onClick={() => navigate(ROUTES.TILES)}>
                К плитке
              </Button>
            </div>
          )
        )}
      </div>
    </main>
  );
};
