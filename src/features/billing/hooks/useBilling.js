import { useContext } from "react";
import { BillingContext } from "../../../providers/BillingProvider";

export const useBilling = () => {
    const context = useContext(BillingContext);

    if (context === undefined) {
        throw new Error(
            "useBilling debe utilizarse dentro de BillingProvider."
        );
    }

    return context;
};