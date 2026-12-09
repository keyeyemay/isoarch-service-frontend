import "./AppLayout.css";
import { useEffect, type FC } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { startFeed, useSignaturesLoading } from "../entities/isotopic-signature";
import { useIsAuthenticated } from "../entities/user";
import { ROUTES } from "../shared/config/routes";
import { useAppDispatch } from "../shared/lib/redux";
import { LoadingOverlay } from "../shared/ui/LoadingOverlay";
import { TabBar } from "../widgets/tab-bar";

export const AppLayout: FC = () => {
  const location = useLocation();
  const loading = useSignaturesLoading();
  const dispatch = useAppDispatch();
  const isAuthenticated = useIsAuthenticated();

  // Лента формируется в Redis при загрузке приложения: у гостя — по cookie feed_id,
  // после входа — по аккаунту, поэтому при смене сессии запрашивается заново.
  useEffect(() => {
    dispatch(startFeed());
  }, [dispatch, isAuthenticated]);

  return (
    <div className="app-shell">
      <Outlet />
      <TabBar onVideo={location.pathname.startsWith(ROUTES.FEED)} />
      {loading && <LoadingOverlay />}
    </div>
  );
};
