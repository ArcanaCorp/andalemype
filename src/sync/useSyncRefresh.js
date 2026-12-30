import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { snapshot, subscribe } from "./client";

// Only refresh visible lists. Never reset a form or an in-progress cart on sync.
export function useSyncRefresh(refresh) {
    useFocusEffect(useCallback(() => {
        let previous = snapshot();
        return subscribe(() => {
            const next = snapshot();
            if (next?.ready && (next.cursor !== previous?.cursor ||
                next.pending !== previous?.pending || next.offline !== previous?.offline)) {
                refresh();
            }
            previous = next;
        });
    }, [refresh]));
}
