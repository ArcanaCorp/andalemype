import { Tabs } from "expo-router";
import { StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { House, Package, ArrowLeftRight, ChartColumn, Menu } from "lucide-react-native";
import { tokens } from "../../theme/tokens";
import Screen from "../../components/ui/Screen";

const tabItems = [
    { name: "index", title: "Inicio", icon: House },
    { name: "products", title: "Productos", icon: Package },
    { name: "movements", title: "Movimientos", icon: ArrowLeftRight },
    { name: "reports", title: "Reportes", icon: ChartColumn },
    { name: "settings", title: "Más", icon: Menu },
];

export default function TabsLayout() {

    const insets = useSafeAreaInsets();

    return (
        <Screen edges={["top", "left", "right"]}>
            <Tabs
                screenOptions={{
                    headerShown: false,
                    sceneStyle: { backgroundColor: tokens.colors.background },

                    tabBarShowLabel: true,
                    tabBarHideOnKeyboard: true,
                    tabBarLabelPosition: "below-icon",

                    tabBarActiveTintColor: tokens.colors.primary,
                    tabBarInactiveTintColor: tokens.colors.textSecondary,

                    tabBarStyle: [
                        styles.tabBar,
                        {
                            height: tokens.size.tabBar + insets.bottom,
                            paddingBottom: tokens.spacing[2] + insets.bottom,
                        },
                    ],

                    tabBarLabelStyle: styles.label,
                }}
            >
                {tabItems.map(({ name, title, icon: Icon }) => (
                    <Tabs.Screen
                        key={name}
                        name={name}
                        options={{
                            title,
                            tabBarIcon: ({ color, focused }) => (
                                <Icon
                                    color={color}
                                    size={tokens.iconSize.md}
                                    strokeWidth={
                                        focused
                                            ? tokens.borderWidth.thick
                                            : tokens.borderWidth.medium
                                    }
                                />
                            ),
                        }}
                    />
                ))}
            </Tabs>
        </Screen>
    );
}

const styles = StyleSheet.create({
    tabBar: {
        backgroundColor: tokens.colors.surface,
        borderTopColor: tokens.colors.border,
        borderTopWidth: tokens.borderWidth.thin,
        paddingTop: tokens.spacing[2],
    },

    label: {
        fontFamily: tokens.font.medium,
        fontSize: tokens.fontSize.xs,
    },
});