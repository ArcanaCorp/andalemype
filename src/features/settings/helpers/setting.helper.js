import { Store, CreditCard, Truck, Users, Bell, ShieldCheck, FileText, MessageCircle, WalletCards, CloudUpload, Upload } from "lucide-react-native";

const supportPhone = (process.env.EXPO_PUBLIC_SUPPORT_WHATSAPP || "").replace(/\D/g, "");

export const menu = [
    {
        title: "Mi negocio",
        items: [
            {
                icon: Store,
                title: "Datos del negocio",
                subtext: "Perfil, imagen y datos de contacto",
                url: "/(stack)/settings/business",
            },
            {
                icon: CreditCard,
                title: "Métodos de pago",
                subtext: "Administra los medios que aceptas",
                url: "/(stack)/settings/payments",
            },
            {
                icon: Truck,
                title: "Proveedores",
                subtext: "Organiza tus contactos de compra",
                url: "/(stack)/settings/suppliers",
            },
            {
                icon: Users,
                title: "Clientes",
                subtext: "Administra tus contactos de venta",
                url: "/(stack)/settings/customers",
            },
            {
                icon: Upload,
                title: "Publicar catálogo",
                subtext: "Activa y desactiva tu catálogo",
                url: "/(stack)/settings/catalog",
            },
            {
                icon: WalletCards,
                title: "Planes",
                subtext: "Administra tu suscripción y actualiza",
                url: "/(stack)/settings/plan",
            },
        ],
    },
    {
        title: "Preferencias y datos",
        items: [
            {
                icon: Bell,
                title: "Notificaciones",
                subtext: "Configura tus alertas y recordatorios",
                url: "/(stack)/settings/notifications",
            },
            {
                icon: CloudUpload,
                title: "Copias de seguridad",
                subtext: "Descarga o restaura tus datos",
                url: "/(stack)/settings/backups",
            },
        ],
    },
    {
        title: "Información y soporte",
        items: [
            {
                icon: ShieldCheck,
                title: "Política de privacidad",
                subtext: "Cómo protegemos tus datos",
                url: "/(stack)/settings/legal/privacy",
            },
            {
                icon: FileText,
                title: "Términos y condiciones",
                subtext: "Condiciones de uso de Ándale MYPE!",
                url: "/(stack)/settings/legal/terms",
            },
            {
                icon: MessageCircle,
                title: "Soporte técnico",
                subtext: "Escríbenos por WhatsApp",
                url: supportPhone ? `https://wa.me/${supportPhone}?text=${encodeURIComponent("Hola, necesito ayuda con Ándale MYPE!")}` : null,
                external: true,
            },
        ],
    },
];