import { supabase } from "../database/supabase/client";

// Web keeps the existing transport without bundling native SQLite.
export const invokeCloud = (...args) => supabase.functions.invoke(...args);
export const setSyncUser = () => {};
export const currentSeller = async () => (await supabase.auth.getSession()).data?.session?.user?.id;
export const startSync = () => () => {};
export const retrySync = () => {};
export const subscribe = () => () => {};
export const snapshot = () => null;
export const hasPending = async () => false;
export const eraseAccount = async () => {};
