import { useContext } from "react";
import { BusinessContext } from "../../../providers/BusinessProvider";

export const useBusiness = () => {
    const context = useContext(BusinessContext);

    if (!context) {
        throw new Error(
            "useBusiness debe utilizarse dentro de BusinessProvider."
        );
    }

    return context;
};