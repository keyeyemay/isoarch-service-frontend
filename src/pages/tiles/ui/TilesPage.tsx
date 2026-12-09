import "../../../shared/ui/page.css";
import "./TilesPage.css";
import { useEffect, type FC } from "react";
import { Alert } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import {
  applyFilterAction,
  deleteSignature,
  getSignaturesList,
  resetFilterAction,
  setC13InputAction,
  setCurrentPageAction,
  setTitleInputAction,
  useAppliedSignatureFilter,
  useSignatureFilter,
  useSignatures,
  useSignaturesCurrentPage,
  useSignaturesError,
  useSignaturesIsMock,
  useSignaturesLoading,
  useSignaturesTotal,
  useSignaturesTotalPages,
} from "../../../entities/isotopic-signature";
import { useIsAuthenticated } from "../../../entities/user";
import { C13Filter } from "../../../features/c13-filter";
import { IS_MOCK_ONLY } from "../../../shared/config/api";
import { ROUTES } from "../../../shared/config/routes";
import { useAppDispatch } from "../../../shared/lib/redux";
import { Pagination } from "../../../shared/ui/Pagination";
import { SignatureGrid } from "../../../widgets/signature-grid";
import { TopNav } from "../../../widgets/top-nav";

export const TilesPage: FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const signatures = useSignatures();
  const filter = useSignatureFilter();
  const appliedFilter = useAppliedSignatureFilter();
  const loading = useSignaturesLoading();
  const error = useSignaturesError();
  const isMock = useSignaturesIsMock();
  const isAuthenticated = useIsAuthenticated();
  const currentPage = useSignaturesCurrentPage();
  const totalPages = useSignaturesTotalPages();
  const total = useSignaturesTotal();

  // Страница, фильтр (applyFilter/resetFilter сбрасывают страницу на 1) или сессия изменились — запрос одной страницы.
  useEffect(() => {
    dispatch(getSignaturesList());
  }, [dispatch, isAuthenticated, currentPage, appliedFilter]);

  // После удаления последней карточки на последней странице страница может «исчезнуть».
  useEffect(() => {
    if (!loading && totalPages > 0 && currentPage > totalPages) {
      dispatch(setCurrentPageAction(totalPages));
    }
  }, [dispatch, loading, currentPage, totalPages]);

  const handleApply = () => {
    dispatch(applyFilterAction());
  };

  const handleReset = () => {
    dispatch(resetFilterAction());
  };

  const handlePageChange = (page: number) => {
    dispatch(setCurrentPageAction(page));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpen = (id: number) => {
    navigate(`${ROUTES.FEED}/${id}`);
  };

  const handleDelete = (id: number) => {
    // Перезапросить страницу, чтобы на её место подтянулась следующая карточка и обновился total.
    dispatch(deleteSignature(id))
      .unwrap()
      .then(() => dispatch(getSignaturesList()))
      .catch(() => undefined);
  };

  return (
    <>
      <TopNav />
      <main className="page-main">
        <div className="page-header">
          <h1 className="page-title">Изотопные сигнатуры</h1>
          <div className="page-title__bar" />
        </div>

        <div className="tiles-layout">
          <aside className="tiles-layout__filters">
            <C13Filter
              c13Value={filter.c13Max}
              title={filter.title}
              setC13Value={(value) => dispatch(setC13InputAction(value))}
              setTitle={(value) => dispatch(setTitleInputAction(value))}
              onApply={handleApply}
              onReset={handleReset}
              isApplied={appliedFilter.c13Max !== null || appliedFilter.title !== ""}
              disabled={loading}
            />

            {isMock && (
              <Alert variant="warning" className="page-alert">
                {IS_MOCK_ONLY
                  ? "Демо-версия на GitHub Pages — показаны mock-данные"
                  : "Сервер недоступен — показаны демонстрационные данные"}
              </Alert>
            )}
            {error && <Alert variant="danger" className="page-alert">{error}</Alert>}
          </aside>

          <section className="tiles-layout__grid" aria-label="Каталог сигнатур">
            {totalPages > 0 && (
              <p className="tiles-layout__summary">
                Найдено {total.toLocaleString("ru-RU")} · страница {currentPage.toLocaleString("ru-RU")} из{" "}
                {totalPages.toLocaleString("ru-RU")}
              </p>
            )}
            <SignatureGrid
              signatures={signatures}
              canDelete={isAuthenticated}
              disabled={loading}
              onOpen={handleOpen}
              onDelete={handleDelete}
              onReset={handleReset}
            />
            <nav className="tiles-layout__pagination" aria-label="Пагинация каталога">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                disabled={loading}
              />
            </nav>
          </section>
        </div>
      </main>
    </>
  );
};
