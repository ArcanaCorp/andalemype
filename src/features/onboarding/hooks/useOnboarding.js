import { useContext } from "react";
import { OnboardingContext } from "../../../providers/OnboardingProvider";

export const useOnboarding = () => {
    const context = useContext(OnboardingContext);

    if (context === undefined) {
        throw new Error(
            "useOnboarding debe utilizarse dentro de OnboardingProvider."
        );
    }

    return context;
};