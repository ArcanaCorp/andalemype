import AuthProvider from "./AuthProvider";
import { BillingProvider } from "./BillingProvider";
import { BusinessProvider } from "./BusinessProvider";
import { OnboardingProvider } from "./OnboardingProvider";

export default function AppProviders({ children }) {
    return (
        <AuthProvider>
            <OnboardingProvider>
                <BillingProvider>
                    <BusinessProvider>
                        {children}
                    </BusinessProvider>
                </BillingProvider>
            </OnboardingProvider>
        </AuthProvider>
    );
}