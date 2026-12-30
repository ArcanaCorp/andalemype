import { View } from "react-native";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react-native";
import { tokens } from "../../theme/tokens";

export default function MovementIcon({ delta, compact = false }) {
    const incoming = Number(delta) > 0;
    const Icon = incoming ? ArrowDownLeft : ArrowUpRight;

    return (
        <View style={{
            padding: tokens.spacing[compact ? 2 : 3],
            borderRadius: tokens.radius.md,
            backgroundColor: incoming ? tokens.colors.successSoft : tokens.colors.infoSoft,
        }}>
            <Icon
                size={tokens.iconSize.lg}
                color={incoming ? tokens.colors.successHover : tokens.colors.infoHover}
            />
        </View>
    );
}
