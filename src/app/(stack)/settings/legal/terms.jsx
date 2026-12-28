import { FileText } from "lucide-react-native";
import LegalDocument from "../../../../features/legal/components/LegalDocument";
import { LEGAL_DOCUMENT_TYPES } from "../../../../features/legal/services/legal.service";

export default function Terms() {
    return (
        <LegalDocument
            type={LEGAL_DOCUMENT_TYPES.TERMS}
            title="Términos y condiciones"
            icon={FileText}
        />
    );
}