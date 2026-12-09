import "./FeedPage.css";
import { useEffect, type FC } from "react";
import { Button } from "react-bootstrap";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  getSignature,
  nextFeedCard,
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
import { SignatureSlide } from "../../../widgets/signature-slide";

export const FeedPage: FC = () => {
  const { id } = useParams();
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

  // Ленту в Redis формирует AppLayout при загрузке приложения (startFeed).
  // /feed без ID → карточка, на которой остановилась сессия ленты.
  useEffect(() => {
    if (!id && feed) navigate(`${ROUTES.FEED}/${feed.id}`, { replace: true });
  }, [id, feed, navigate]);

  // /feed/:id из каталога или по прямой ссылке. Карточку, уже полученную из ленты, повторно не запрашиваем;
  // current намеренно не в зависимостях: nextFeedCard меняет его раньше, чем меняется id в URL.
  useEffect(() => {
    if (id && current?.id !== Number(id)) dispatch(getSignature(Number(id)));
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- см. комментарий выше
  }, [dispatch, id]);

  const signature = current && String(current.id) === id ? current : null;
  const isFeedCard = feed !== null && signature?.id === feed.id;

  const handleNext = () => {
    dispatch(nextFeedCard())
      .unwrap()
      .then((card) => navigate(`${ROUTES.FEED}/${card.id}`))
      .catch(() => undefined);
  };

  const handleLike = () => {
    if (!signature) return;
    if (!isAuthenticated) {
      navigate(ROUTES.LOGIN, { state: { from: location.pathname } });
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
