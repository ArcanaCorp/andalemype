import { useSyncRefresh } from "../../../sync/useSyncRefresh";
import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

import { useBusiness } from "../../business/hooks/useBusiness";

import {
    getReportsOverview,
    getReportRows,
    reportSections,
} from "../services/reports.service";

// ESTADO INICIAL DE UNA SECCIÓN

const emptySection = () => ({
    rows: [],
    hasMore: false,
    offset: 0,
    loading: false,
    error: null,
});

// ESTADO INICIAL DE LAS SECCIONES

const emptySections = () => {
    return Object.fromEntries(
        reportSections.map((section) => [
            section,
            emptySection(),
        ])
    );
};

// ESTADO INICIAL DEL HOOK

const initialState = () => ({
    businessId: null,
    overview: null,
    sections: emptySections(),
    isLoading: true,
    isRefreshing: false,
    error: null,
});

// HOOK DE REPORTES

export const useReports = () => {

    const { businessId } = useBusiness();

    const [state, setState] = useState(initialState);

    const generationRef = useRef(0);

    const currentBusiness = useRef(businessId);

    const locks = useRef(new Set());

    const live = useRef(state);

    currentBusiness.current = businessId;

    // ACTUALIZAR ESTADO

    const commit = useCallback((update) => {

        live.current = update(live.current);

        setState(live.current);

    }, []);

    // CONSULTAR REPORTES

    const refresh = useCallback(
        async (showRefresh = true) => {

            const generation =
                ++generationRef.current;

            locks.current = new Set();

            const sameBusiness =
                live.current.businessId === businessId;

            commit((previous) => ({
                ...(
                    sameBusiness && showRefresh
                        ? previous
                        : initialState()
                ),

                businessId,

                isLoading:
                    !sameBusiness ||
                    !showRefresh ||
                    !previous.overview,

                isRefreshing:
                    sameBusiness &&
                    showRefresh &&
                    Boolean(previous.overview),

                error: null,
            }));

            // VALIDAR NEGOCIO

            if (!businessId) {

                commit(() => ({
                    ...initialState(),
                    businessId,
                    isLoading: false,
                    error: "No se encontró el negocio.",
                }));

                return;
            }

            try {

                // CONSULTAR RESUMEN GENERAL

                const overview = await getReportsOverview(
                    businessId
                );

                // CONSULTAR SECCIONES EN PARALELO

                const pages = await Promise.allSettled(
                    reportSections.map(
                        (section) => getReportRows(
                            businessId,
                            section,
                            overview
                        )
                    )
                );

                // IGNORAR RESPUESTAS OBSOLETAS

                if (
                    generationRef.current !== generation ||
                    currentBusiness.current !== businessId
                ) {
                    return;
                }

                // ORGANIZAR RESULTADOS

                const sections = Object.fromEntries(
                    reportSections.map(
                        (name, index) => {

                            const page = pages[index];

                            if (page.status === "fulfilled") {

                                return [
                                    name,
                                    {
                                        rows:
                                            page.value.rows ?? [],

                                        hasMore:
                                            Boolean(
                                                page.value.has_more
                                            ),

                                        offset:
                                            page.value.next_offset,

                                        loading: false,

                                        error: null,
                                    },
                                ];
                            }

                            return [
                                name,
                                {
                                    ...emptySection(),
                                    error:
                                        page.reason.message,
                                },
                            ];
                        }
                    )
                );

                // GUARDAR INFORMACIÓN

                commit(() => ({
                    businessId,
                    overview,
                    sections,
                    isLoading: false,
                    isRefreshing: false,
                    error: null,
                }));

            } catch (error) {

                if (
                    generationRef.current !== generation ||
                    currentBusiness.current !== businessId
                ) {
                    return;
                }

                commit((previous) => ({
                    ...previous,
                    isLoading: false,
                    isRefreshing: false,
                    error: error.message,
                }));
            }
        },
        [businessId, commit]
    );

    useSyncRefresh(refresh);

    // CARGA INICIAL

    useEffect(() => {

        refresh(false);

        return () => {
            generationRef.current += 1;
        };

    }, [refresh]);

    // CARGAR MÁS REGISTROS DE UNA SECCIÓN

    const loadMore = useCallback(
        async (name, retry = false) => {

            if (!reportSections.includes(name)) {
                return;
            }

            const current = live.current;

            if (
                !current.overview ||
                current.businessId !== businessId ||
                current.isRefreshing ||
                current.isLoading
            ) {
                return;
            }

            const section = current.sections[name];

            if (
                (!section.hasMore && !retry) ||
                locks.current.has(name)
            ) {
                return;
            }

            // BLOQUEAR CONSULTAS DUPLICADAS

            const generation =
                generationRef.current;

            const capturedLocks =
                locks.current;

            capturedLocks.add(name);

            // ACTUALIZAR UNA SECCIÓN

            const updateSection = (patch) => {

                commit((previous) => ({
                    ...previous,

                    sections: {
                        ...previous.sections,

                        [name]: {
                            ...previous.sections[name],
                            ...patch,
                        },
                    },
                }));
            };

            updateSection({
                loading: true,
                error: null,
            });

            try {

                // CONSULTAR SIGUIENTE PÁGINA

                const page = await getReportRows(
                    businessId,
                    name,
                    current.overview,
                    section.offset
                );

                if (
                    generationRef.current !== generation ||
                    currentBusiness.current !== businessId
                ) {
                    return;
                }

                // AGREGAR NUEVOS REGISTROS

                updateSection({
                    rows: [
                        ...section.rows,
                        ...(page.rows ?? []),
                    ],

                    hasMore: Boolean(
                        page.has_more
                    ),

                    offset: page.next_offset,

                    loading: false,

                    error: null,
                });

            } catch (error) {

                if (
                    generationRef.current === generation &&
                    currentBusiness.current === businessId
                ) {

                    updateSection({
                        loading: false,
                        error: error.message,
                    });
                }

            } finally {
                capturedLocks.delete(name);
            }
        },
        [businessId, commit]
    );

    // EXPONER ESTADOS Y ACCIONES

    return {
        ...(
            state.businessId === businessId
                ? state
                : initialState()
        ),

        refresh,
        loadMore,
    };
};
