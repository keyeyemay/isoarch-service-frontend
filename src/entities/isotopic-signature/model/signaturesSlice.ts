import {
  createAsyncThunk,
  createSlice,
  isFulfilled,
  isPending,
  isRejected,
  type PayloadAction,
} from "@reduxjs/toolkit";
import { useSelector } from "react-redux";
import { api, type LikeResponse, type RandomFeedResponse } from "../../../shared/api";
import { IS_MOCK_ONLY } from "../../../shared/config/api";
import { getErrorMessage, getErrorStatus, isBackendUnavailable } from "../../../shared/lib/apiError";
import { withMediaSrc } from "../lib/mediaUrl";
import { ISOTOPIC_SIGNATURES_MOCK } from "./mock";
import type {
  AppliedSignatureFilter,
  FeedPosition,
  IsotopicSignature,
  NewSignatureData,
  PublishSignatureData,
  SignatureDraft,
  SignatureFilterInput,
} from "./types";

export const C13_MIN = -25;
export const C13_MAX = -10;
/** Карточек на странице каталога: делится на 2, 3 и 4 колонки сетки. Бэкенд допускает limit ≤ 100. */
export const PAGE_SIZE = 12;
/** Размер набора ленты, который бэкенд хранит в Redis. */
export const FEED_SIZE = 100;
/** Период Short Polling ленты: асинхронный сервис меняет положение модели через 5–10 секунд. */
export const POLL_INTERVAL_MS = 2000;

export interface SignaturesState {
  filter: SignatureFilterInput;
  appliedFilter: AppliedSignatureFilter;
  list: IsotopicSignature[];
  currentPage: number;
  totalPages: number;
  total: number;
  current: IsotopicSignature | null;
  feed: FeedPosition | null;
  feedStatus: "idle" | "loading" | "ready" | "failed";
  feedError: string | null;
  draft: SignatureDraft | null;
  pending: number;
  error: string | null;
  isMock: boolean;
}

const initialFilter: SignatureFilterInput = { c13Max: String(C13_MAX), title: "" };
const initialAppliedFilter: AppliedSignatureFilter = { c13Max: null, title: "" };

const initialState: SignaturesState = {
  filter: initialFilter,
  appliedFilter: initialAppliedFilter,
  list: [],
  currentPage: 1,
  totalPages: 0,
  total: 0,
  current: null,
  feed: null,
  feedStatus: "idle",
  feedError: null,
  draft: null,
  pending: 0,
  error: null,
  isMock: false,
};

interface ThunkState {
  signatures: SignaturesState;
  user: { isAuthenticated: boolean };
}

interface ThunkConfig {
  state: ThunkState;
  rejectValue: string;
}

const canUseMock = (error: unknown, state: ThunkState) =>
  !state.user.isAuthenticated && isBackendUnavailable(error);

const filterMock = ({ c13Max, title }: AppliedSignatureFilter) =>
  ISOTOPIC_SIGNATURES_MOCK.filter(
    (item) =>
      (c13Max === null || (item.delta_c13 !== null && item.delta_c13 <= c13Max)) &&
      item.title.toLowerCase().includes(title.trim().toLowerCase()),
  );

interface SignaturesPage {
  items: IsotopicSignature[];
  total: number;
  page: number;
  isMock: boolean;
}

const mockPage = (filter: AppliedSignatureFilter, page: number): SignaturesPage => {
  const items = filterMock(filter);
  return {
    items: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: items.length,
    page,
    isMock: true,
  };
};

/** Одна страница каталога: фильтры и номер страницы берутся из состояния слайса. */
export const getSignaturesList = createAsyncThunk<SignaturesPage, void, ThunkConfig>(
  "signatures/getSignaturesList",
  async (_, { getState, rejectWithValue }) => {
    const { appliedFilter, currentPage } = getState().signatures;
    const { c13Max, title } = appliedFilter;
    if (IS_MOCK_ONLY) return mockPage(appliedFilter, currentPage);
    try {
      const { data } = await api.services.getServices({
        ...(c13Max !== null && { c13_max: c13Max }),
        ...(title.trim() && { filter: title.trim() }),
        page: currentPage,
        limit: PAGE_SIZE,
      });
      return { items: data.data.map(withMediaSrc), total: data.total, page: data.page, isMock: false };
    } catch (error) {
      if (canUseMock(error, getState())) return mockPage(appliedFilter, currentPage);
      return rejectWithValue(getErrorMessage(error, "Не удалось загрузить сигнатуры"));
    }
  },
);

interface FeedCard extends FeedPosition {
  item: IsotopicSignature;
  isMock: boolean;
}

const toFeedCard = ({ item, ...position }: RandomFeedResponse, isMock = false): FeedCard => ({
  ...position,
  id: item.id,
  item: withMediaSrc(item),
  isMock,
});

/** GitHub Pages / офлайн: та же логика наборов, но в памяти вкладки вместо Redis. */
let mockFeed: { batch: number; ids: number[]; ordinal: number } | null = null;

const shuffle = <T,>(values: T[]): T[] => {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

const mockFeedCard = (advance: boolean): FeedCard => {
  if (!mockFeed || (advance && mockFeed.ordinal >= mockFeed.ids.length)) {
    const ids = shuffle(ISOTOPIC_SIGNATURES_MOCK.map((item) => item.id)).slice(0, FEED_SIZE);
    mockFeed = { batch: (mockFeed?.batch ?? 0) + 1, ids, ordinal: 1 };
  } else if (advance) {
    mockFeed.ordinal += 1;
  }
  const id = mockFeed.ids[mockFeed.ordinal - 1];
  const item = ISOTOPIC_SIGNATURES_MOCK.find((signature) => signature.id === id)!;
  return toFeedCard({ batch: mockFeed.batch, ordinal: mockFeed.ordinal, size: mockFeed.ids.length, item }, true);
};

const feedErrorMessage = (error: unknown) =>
  getErrorStatus(error) === 404 ? "Лента пуста" : getErrorMessage(error, "Не удалось загрузить ленту");

/**
 * Вызывается при загрузке приложения: бэкенд формирует в Redis набор из 100 случайных
 * неповторяющихся карточек для сессии (гость — cookie feed_id, пользователь — аккаунт)
 * или возвращает карточку, на которой сессия остановилась.
 */
export const startFeed = createAsyncThunk<FeedCard, void, ThunkConfig>(
  "signatures/startFeed",
  async (_, { getState, rejectWithValue }) => {
    if (IS_MOCK_ONLY) return mockFeedCard(false);
    try {
      const { data } = await api.services.startRandomFeed();
      return toFeedCard(data);
    } catch (error) {
      if (canUseMock(error, getState())) return mockFeedCard(false);
      return rejectWithValue(feedErrorMessage(error));
    }
  },
);

/** Следующий порядковый номер; после 100-й карточки бэкенд формирует новый набор. */
export const nextFeedCard = createAsyncThunk<FeedCard, void, ThunkConfig>(
  "signatures/nextFeedCard",
  async (_, { getState, rejectWithValue }) => {
    if (IS_MOCK_ONLY || getState().signatures.feed?.isMock) return mockFeedCard(true);
    try {
      const { data } = await api.services.nextRandomFeed();
      return toFeedCard(data);
    } catch (error) {
      if (canUseMock(error, getState())) return mockFeedCard(true);
      return rejectWithValue(feedErrorMessage(error));
    }
  },
);

export const getSignature = createAsyncThunk<
  { item: IsotopicSignature; isMock: boolean },
  number,
  ThunkConfig
>("signatures/getSignature", async (id, { getState, rejectWithValue }) => {
  if (IS_MOCK_ONLY) {
    const item = ISOTOPIC_SIGNATURES_MOCK.find((signature) => signature.id === id);
    return item ? { item, isMock: true } : rejectWithValue("Сигнатура не найдена");
  }
  try {
    const { data } = await api.services.getFeedById(id);
    return { item: withMediaSrc(data), isMock: false };
  } catch (error) {
    if (canUseMock(error, getState())) {
      const item = ISOTOPIC_SIGNATURES_MOCK.find((signature) => signature.id === id);
      if (item) return { item, isMock: true };
      return rejectWithValue("Сигнатура не найдена");
    }
    if (getErrorStatus(error) === 404) return rejectWithValue("Сигнатура не найдена");
    return rejectWithValue(getErrorMessage(error, "Не удалось загрузить сигнатуру"));
  }
});

const nextMock = (id: number): IsotopicSignature | undefined => {
  const published = [...ISOTOPIC_SIGNATURES_MOCK].sort((a, b) => a.id - b.id);
  return published.find((item) => item.id > id) ?? published[0];
};

/**
 * Лента с ?next=true: GET /services/feed/{id}?next=true возвращает следующую по ID публикацию,
 * а бэкенд после ответа отправляет её углы в асинхронный сервис (Rust). Через 5–10 секунд
 * сервис внесёт новое положение модели, и его покажет Short Polling (pollSignature).
 */
export const getNextSignature = createAsyncThunk<
  { item: IsotopicSignature; isMock: boolean },
  number,
  ThunkConfig
>("signatures/getNextSignature", async (id, { getState, rejectWithValue }) => {
  const fromMock = () => {
    const item = nextMock(id);
    return item ? { item, isMock: true } : rejectWithValue("Сигнатура не найдена");
  };
  if (IS_MOCK_ONLY) return fromMock();
  try {
    const { data } = await api.services.getFeedById(id, { next: true });
    return { item: withMediaSrc(data), isMock: false };
  } catch (error) {
    if (canUseMock(error, getState())) return fromMock();
    if (getErrorStatus(error) === 404) return rejectWithValue("Сигнатура не найдена");
    return rejectWithValue(getErrorMessage(error, "Не удалось загрузить сигнатуру"));
  }
});

/**
 * Short Polling: метод «лента по id услуги» без next, только чтение. Не меняет счётчик загрузки
 * и не показывает ошибки — страница просто ждёт следующего опроса.
 */
export const pollSignature = createAsyncThunk<IsotopicSignature, number, ThunkConfig>(
  "signatures/pollSignature",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await api.services.getFeedById(id);
      return withMediaSrc(data);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Опрос ленты не удался"));
    }
  },
  { condition: (_, { getState }) => !IS_MOCK_ONLY && !getState().signatures.isMock },
);

export const getDraft = createAsyncThunk<SignatureDraft | null, void, ThunkConfig>(
  "signatures/getDraft",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await api.services.getDraft();
      return data ? withMediaSrc(data) : null;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Не удалось загрузить черновик"));
    }
  },
);

export const createDraft = createAsyncThunk<SignatureDraft, NewSignatureData, ThunkConfig>(
  "signatures/createDraft",
  async (body, { rejectWithValue }) => {
    try {
      const { data } = await api.services.createDraft(body);
      return withMediaSrc(data);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Не удалось создать черновик"));
    }
  },
);

export const publishDraft = createAsyncThunk<
  IsotopicSignature,
  { id: number; data: PublishSignatureData },
  ThunkConfig
>("signatures/publishDraft", async ({ id, data: body }, { rejectWithValue }) => {
  try {
    const { data } = await api.services.publishDraft(id, body);
    return withMediaSrc(data);
  } catch (error) {
    return rejectWithValue(getErrorMessage(error, "Не удалось опубликовать сигнатуру"));
  }
});

export const deleteSignature = createAsyncThunk<number, number, ThunkConfig>(
  "signatures/deleteSignature",
  async (id, { rejectWithValue }) => {
    try {
      await api.services.deleteService(id);
      return id;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Не удалось удалить сигнатуру"));
    }
  },
);

export const toggleLike = createAsyncThunk<
  LikeResponse & { id: number },
  { id: number; like: 0 | 1 },
  ThunkConfig
>("signatures/toggleLike", async ({ id, like }, { rejectWithValue }) => {
  try {
    const { data } = await api.services.toggleLike(id, { like });
    return { ...data, id };
  } catch (error) {
    return rejectWithValue(getErrorMessage(error, "Не удалось изменить лайк"));
  }
});

const thunks = [
  getSignaturesList,
  nextFeedCard,
  getSignature,
  getNextSignature,
  getDraft,
  createDraft,
  publishDraft,
  deleteSignature,
  toggleLike,
] as const;

const signaturesSlice = createSlice({
  name: "signatures",
  initialState,
  reducers: {
    setC13Input(state, { payload }: PayloadAction<string>) {
      state.filter.c13Max = payload;
    },
    setTitleInput(state, { payload }: PayloadAction<string>) {
      state.filter.title = payload;
    },
    setCurrentPage(state, { payload }: PayloadAction<number>) {
      state.currentPage = Math.max(1, Math.trunc(payload) || 1);
    },
    applyFilter(state) {
      const value = Number(state.filter.c13Max);
      const c13Max =
        state.filter.c13Max === "" || Number.isNaN(value)
          ? C13_MAX
          : Math.min(C13_MAX, Math.max(C13_MIN, value));
      state.filter.c13Max = String(c13Max);
      state.appliedFilter = { c13Max, title: state.filter.title.trim() };
      state.currentPage = 1;
    },
    resetFilter(state) {
      state.filter = initialFilter;
      state.appliedFilter = { ...initialAppliedFilter };
      state.currentPage = 1;
    },
    clearError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getSignaturesList.fulfilled, (state, { payload }) => {
        state.list = payload.items;
        state.total = payload.total;
        state.totalPages = Math.ceil(payload.total / PAGE_SIZE);
        state.isMock = payload.isMock;
      })
      .addCase(startFeed.pending, (state) => {
        state.feedStatus = "loading";
        state.feedError = null;
      })
      .addCase(startFeed.rejected, (state, { payload }) => {
        state.feedStatus = "failed";
        state.feedError = payload ?? "Не удалось загрузить ленту";
      })
      .addCase(nextFeedCard.rejected, (state, { payload }) => {
        state.feedError = payload ?? "Не удалось загрузить ленту";
      })
      .addCase(getSignature.fulfilled, (state, { payload }) => {
        state.current = payload.item;
        state.isMock = payload.isMock;
      })
      .addCase(getNextSignature.fulfilled, (state, { payload }) => {
        state.current = payload.item;
        state.isMock = payload.isMock;
      })
      .addCase(pollSignature.fulfilled, (state, { payload }) => {
        // Ответ опроса мог прийти после перехода к другой карточке.
        if (state.current?.id === payload.id) state.current = payload;
      })
      .addCase(getDraft.fulfilled, (state, { payload }) => {
        state.draft = payload;
      })
      .addCase(createDraft.fulfilled, (state, { payload }) => {
        state.draft = payload;
      })
      .addCase(publishDraft.fulfilled, (state, { payload }) => {
        state.draft = null;
        state.current = payload;
        state.list = [];
      })
      .addCase(deleteSignature.fulfilled, (state, { payload: id }) => {
        state.list = state.list.filter((item) => item.id !== id);
        if (state.draft?.id === id) state.draft = null;
        if (state.current?.id === id) state.current = null;
      })
      .addCase(toggleLike.fulfilled, (state, { payload }) => {
        for (const item of [state.current, ...state.list]) {
          if (item?.id === payload.id) {
            item.is_liked = payload.like;
            item.likes_count = payload.likes_count;
          }
        }
      })
      .addMatcher(isFulfilled(startFeed, nextFeedCard), (state, { payload, type }) => {
        const { item, isMock, ...position } = payload;
        state.feed = { ...position, isMock };
        state.feedStatus = "ready";
        state.feedError = null;
        // Старт ленты при загрузке не должен подменять карточку, открытую по /feed/:id.
        if (type === nextFeedCard.fulfilled.type || !state.current) state.current = item;
      })
      .addMatcher(isPending(...thunks), (state) => {
        state.pending += 1;
        state.error = null;
      })
      .addMatcher(isFulfilled(...thunks), (state) => {
        state.pending -= 1;
      })
      .addMatcher(isRejected(...thunks), (state, { payload }) => {
        state.pending -= 1;
        state.error = typeof payload === "string" ? payload : "Ошибка запроса";
      });
  },
});

interface StateWithSignatures {
  signatures: SignaturesState;
}

export const useSignatures = () =>
  useSelector((state: StateWithSignatures) => state.signatures.list);
export const useCurrentSignature = () =>
  useSelector((state: StateWithSignatures) => state.signatures.current);
export const useSignatureDraft = () =>
  useSelector((state: StateWithSignatures) => state.signatures.draft);
export const useSignatureFilter = () =>
  useSelector((state: StateWithSignatures) => state.signatures.filter);
export const useAppliedSignatureFilter = () =>
  useSelector((state: StateWithSignatures) => state.signatures.appliedFilter);
export const useSignaturesLoading = () =>
  useSelector((state: StateWithSignatures) => state.signatures.pending > 0);
export const useSignaturesError = () =>
  useSelector((state: StateWithSignatures) => state.signatures.error);
export const useSignaturesIsMock = () =>
  useSelector((state: StateWithSignatures) => state.signatures.isMock);
export const useSignaturesCurrentPage = () =>
  useSelector((state: StateWithSignatures) => state.signatures.currentPage);
export const useSignaturesTotalPages = () =>
  useSelector((state: StateWithSignatures) => state.signatures.totalPages);
export const useSignaturesTotal = () =>
  useSelector((state: StateWithSignatures) => state.signatures.total);
export const useFeedPosition = () =>
  useSelector((state: StateWithSignatures) => state.signatures.feed);
export const useFeedStatus = () =>
  useSelector((state: StateWithSignatures) => state.signatures.feedStatus);
export const useFeedError = () =>
  useSelector((state: StateWithSignatures) => state.signatures.feedError);

export const {
  setC13Input: setC13InputAction,
  setTitleInput: setTitleInputAction,
  setCurrentPage: setCurrentPageAction,
  applyFilter: applyFilterAction,
  resetFilter: resetFilterAction,
  clearError: clearErrorAction,
} = signaturesSlice.actions;

export default signaturesSlice.reducer;
