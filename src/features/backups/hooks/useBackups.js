import {
    useCallback,
    useRef,
    useState,
} from "react";

import { useFocusEffect } from "expo-router";

import {
    getBackups,
    createBackup,
    deleteBackup,
    downloadBackup,
    importBackupFile,
    MAX_BACKUPS,
} from "../services/backups.service";

export function useBackups(businessId) {
    const [backups, setBackups] = useState([]);
    const [importedBackup, setImportedBackup] =
        useState(null);

    const [loading, setLoading] = useState(true);
    const [activeAction, setActiveAction] =
        useState(null);

    const [error, setError] = useState(null);

    const busyRef = useRef(false);
    const loadingRef = useRef(false);

    const loadBackups = useCallback(async () => {
        if (
            !businessId ||
            loadingRef.current ||
            busyRef.current
        ) {
            return;
        }

        loadingRef.current = true;

        setLoading(true);
        setError(null);

        try {
            const data =
                await getBackups(businessId);

            setBackups(data);
        } catch (err) {
            setError(
                err.message ||
                    "No se pudieron cargar los respaldos."
            );
        } finally {
            loadingRef.current = false;
            setLoading(false);
        }
    }, [businessId]);

    useFocusEffect(
        useCallback(() => {
            loadBackups();
        }, [loadBackups])
    );

    const execute = useCallback(
        async (action, callback) => {
            if (
                busyRef.current ||
                loadingRef.current
            ) {
                return {
                    success: false,
                    error: "Hay una operación en curso.",
                };
            }

            busyRef.current = true;
            setActiveAction(action);

            try {
                const data = await callback();

                return {
                    success: true,
                    data,
                };
            } catch (err) {
                return {
                    success: false,
                    error:
                        err.message ||
                        "No se pudo completar la operación.",
                };
            } finally {
                busyRef.current = false;
                setActiveAction(null);
            }
        },
        []
    );

    const handleCreate = useCallback(
        () =>
            execute("create", async () => {
                const backup = await createBackup(
                    businessId
                );

                setBackups((current) => [
                    backup,
                    ...current.filter(
                        (item) => item.id !== backup.id
                    ),
                ]);

                return backup;
            }),
        [businessId, execute]
    );

    const handleDownload = useCallback(
        (backup) =>
            execute(
                `download:${backup.id}`,
                () =>
                    downloadBackup(
                        businessId,
                        backup
                    )
            ),
        [businessId, execute]
    );

    const handleDelete = useCallback(
        (backupId) =>
            execute(
                `delete:${backupId}`,
                async () => {
                    const result = await deleteBackup(
                        businessId,
                        backupId
                    );

                    setBackups((current) =>
                        current.filter(
                            (item) => item.id !== backupId
                        )
                    );

                    return result;
                }
            ),
        [businessId, execute]
    );

    const handleImport = useCallback(
        () =>
            execute("import", async () => {
                const result =
                    await importBackupFile(businessId);

                if (result) {
                    setImportedBackup(result);
                }

                return result;
            }),
        [businessId, execute]
    );

    const clearImportedBackup = useCallback(() => {
        setImportedBackup(null);
    }, []);

    return {
        backups,
        importedBackup,

        loading,
        error,

        activeAction,

        isBusy: Boolean(activeAction),
        isCreating: activeAction === "create",
        isImporting: activeAction === "import",

        maxBackups: MAX_BACKUPS,
        canCreate: backups.length < MAX_BACKUPS,

        refresh: loadBackups,

        create: handleCreate,
        download: handleDownload,
        remove: handleDelete,
        importFile: handleImport,

        clearImportedBackup,
    };
}