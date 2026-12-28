import { useEffect, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Package } from "lucide-react-native";
import { tokens } from "../../../theme/tokens";
import { getProductImageUrl } from "../services/products-detail.service";

export default function ProductImage({ businessId, image, large = false }) {
    const [source, setSource] = useState(null);
    const key = businessId + ":" + (image?.object_path ?? "");
    useEffect(() => {
        let active = true;
        setSource(null);
        if (businessId && image?.object_path) {
            getProductImageUrl(businessId, image).then((url) => {
                if (active && url) setSource({ key, url });
            }).catch(() => {});
        }
        return () => { active = false; };
    }, [key, image?.id]);
    return (
        <View style={[styles.frame, large && styles.large]}>
            {source?.key === key ? (
                <Image source={{ uri: source.url }} style={styles.image} resizeMode="cover"
                    onError={() => setSource(null)} accessibilityLabel="Imagen del producto" />
            ) : (
                <Package size={tokens.iconSize.xl} color={tokens.colors.gray} />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    frame: {
        width: tokens.size.touch + tokens.spacing[3],
        aspectRatio: 1,
        borderRadius: tokens.radius.md,
        backgroundColor: tokens.colors.surfaceSecondary,
        overflow: "hidden", alignItems: "center", justifyContent: "center",
    },
    large: { width: "100%", aspectRatio: 1.5 },
    image: { width: "100%", height: "100%" },
});
