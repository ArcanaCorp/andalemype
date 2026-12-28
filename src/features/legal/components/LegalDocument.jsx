import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";

import {
    FileText,
    CalendarDays,
    CircleAlert,
} from "lucide-react-native";

import Screen from "../../../components/ui/Screen";
import Text from "../../../components/ui/Text";
import Button from "../../../components/ui/Button";

import { tokens } from "../../../theme/tokens";

import { useLegalDocument } from "../hooks/useLegalDocument";

function formatDate(value) {
    if (!value) return null;

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return new Intl.DateTimeFormat("es-PE", {
        day: "numeric",
        month: "long",
        year: "numeric",
    }).format(date);
}

export default function LegalDocument({
    type,
    title,
    icon: Icon = FileText,
}) {
    const {
        document,
        loading,
        error,
        refresh,
    } = useLegalDocument(type);

    const documentTitle =
        document?.title || title;

    const publishedDate =
        formatDate(document?.published_at);

    const paragraphs = document?.content
        ?.trim()
        .split(/\r?\n\s*\r?\n/)
        .filter(Boolean) ?? [];

    return (
        <Screen>
            <ScrollView
                style={styles.screen}
                contentContainerStyle={styles.container}
                showsVerticalScrollIndicator={false}
            >
                {/* ENCABEZADO */}
                <View style={styles.header}>
                    <View style={styles.featureIcon}>
                        <Icon
                            size={tokens.iconSize.xl}
                            color={tokens.colors.primary}
                        />
                    </View>

                    <View style={styles.heading}>
                        <Text size="3xl" weight="bold">
                            {documentTitle}
                        </Text>

                        <Text color="textSecondary">
                            Ándale MYPE!
                        </Text>
                    </View>

                    {document && (
                        <View style={styles.metadata}>
                            {document.version && (
                                <Text
                                    size="sm"
                                    color="textSecondary"
                                >
                                    Versión {document.version}
                                </Text>
                            )}

                            {publishedDate && (
                                <View style={styles.dateRow}>
                                    <CalendarDays
                                        size={tokens.iconSize.sm}
                                        color={tokens.colors.gray}
                                    />

                                    <Text
                                        size="sm"
                                        color="textSecondary"
                                    >
                                        Publicado el {publishedDate}
                                    </Text>
                                </View>
                            )}
                        </View>
                    )}
                </View>

                {/* CARGANDO */}
                {loading && (
                    <View style={styles.center}>
                        <ActivityIndicator
                            color={tokens.colors.primary}
                        />

                        <Text color="textSecondary">
                            Cargando documento...
                        </Text>
                    </View>
                )}

                {/* ERROR */}
                {!loading && error && (
                    <View style={styles.section}>
                        <View style={styles.statusCard}>
                            <CircleAlert
                                size={tokens.iconSize.xl}
                                color={tokens.colors.gray}
                            />

                            <Text weight="semibold">
                                No se pudo cargar el documento
                            </Text>

                            <Text
                                size="sm"
                                color="textSecondary"
                                style={styles.centerText}
                            >
                                {error}
                            </Text>

                            <Button
                                variant="outline"
                                fullWidth
                                onPress={refresh}
                            >
                                Reintentar
                            </Button>
                        </View>
                    </View>
                )}

                {/* DOCUMENTO NO PUBLICADO */}
                {!loading && !error && !document && (
                    <View style={styles.section}>
                        <View style={styles.statusCard}>
                            <FileText
                                size={tokens.iconSize.xl}
                                color={tokens.colors.gray}
                            />

                            <Text weight="semibold">
                                Documento no disponible
                            </Text>

                            <Text
                                size="sm"
                                color="textSecondary"
                                style={styles.centerText}
                            >
                                Este documento todavía no ha sido publicado.
                            </Text>

                            <Button
                                variant="outline"
                                onPress={refresh}
                            >
                                Actualizar
                            </Button>
                        </View>
                    </View>
                )}

                {/* CONTENIDO DEL DOCUMENTO */}
                {!loading && !error && document && (
                    <View style={styles.content}>
                        {paragraphs.map((paragraph, index) => (
                            <Text
                                key={index}
                                selectable
                                size="base"
                                style={styles.paragraph}
                            >
                                {paragraph}
                            </Text>
                        ))}
                    </View>
                )}
            </ScrollView>
        </Screen>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
    },

    container: {
        gap: tokens.spacing[4],
        paddingBottom: tokens.spacing[8],
    },

    header: {
        padding: tokens.spacing[4],
        gap: tokens.spacing[4],
        backgroundColor: tokens.colors.white,
    },

    featureIcon: {
        width: tokens.size.touch,
        height: tokens.size.touch,
        borderRadius: tokens.radius.lg,
        alignItems: "center",
        justifyContent: "center",
    },

    heading: {
        gap: tokens.spacing[1],
    },

    metadata: {
        gap: tokens.spacing[2],
    },

    dateRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing[2],
    },

    section: {
        paddingHorizontal: tokens.spacing[4],
    },

    content: {
        padding: tokens.spacing[4],
        gap: tokens.spacing[4],
        backgroundColor: tokens.colors.white,
    },

    paragraph: {
        color: tokens.colors.black,
    },

    center: {
        padding: tokens.spacing[8],
        alignItems: "center",
        justifyContent: "center",
        gap: tokens.spacing[3],
    },

    statusCard: {
        padding: tokens.spacing[6],
        gap: tokens.spacing[3],
        alignItems: "center",
        borderRadius: tokens.radius.lg,
        borderWidth: tokens.borderWidth.thin,
        borderColor: tokens.colors.border,
        backgroundColor: tokens.colors.white,
    },

    centerText: {
        textAlign: "center",
    },
});