import { ShieldCheck } from "lucide-react-native";
import LegalDocument from "../../../../features/legal/components/LegalDocument";
import { LEGAL_DOCUMENT_TYPES } from "../../../../features/legal/services/legal.service";

export default function Privacy() {
    return (
        <LegalDocument
            type={LEGAL_DOCUMENT_TYPES.PRIVACY}
            title="Política de privacidad"
            icon={ShieldCheck}
        />
    );
}