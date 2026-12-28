const amaranth = {
    50: '#ffeff2',
    100: '#ffe0e5',
    200: '#ffc6d3',
    300: '#ff97ae',
    400: '#ff5d85',
    500: '#ff2460',
    600: '#f90050',
    700: '#d7004a',
    800: '#b40044',
    900: '#990240',
    950: '#570021',
}

const woodsmoke = {
    50: '#fafafa',
    100: '#f5f5f5',
    200: '#e6e6e6',
    300: '#d6d6d6',
    400: '#a5a5a5',
    500: '#767676',
    600: '#575757',
    700: '#434343',
    800: '#292929',
    900: '#181818',
    950: '#0a0a0a',
}

const emerald = {
    50: '#ecfdf5',
    100: '#d1fae5',
    200: '#a7f3d0',
    500: '#10b981',
    600: '#059669',
    700: '#047857',
}

const amber = {
    50: '#fffbeb',
    100: '#fef3c7',
    200: '#fde68a',
    500: '#f59e0b',
    600: '#d97706',
    700: '#b45309',
}

const red = {
    50: '#fef2f2',
    100: '#fee2e2',
    200: '#fecaca',
    500: '#ef4444',
    600: '#dc2626',
    700: '#b91c1c',
}

const blue = {
    50: '#eff6ff',
    100: '#dbeafe',
    200: '#bfdbfe',
    500: '#3b82f6',
    600: '#2563eb',
    700: '#1d4ed8',
}

export const tokens = {

    colors: {

        // =====================================
        // BRAND / PRIMARY
        // =====================================

        primary: amaranth[600],
        primaryHover: amaranth[700],
        primaryActive: amaranth[800],
        primaryDisabled: amaranth[300],

        primarySoft: amaranth[50],
        primarySoftHover: amaranth[100],
        primarySoftActive: amaranth[200],

        onPrimary: woodsmoke[50],


        // =====================================
        // BACKGROUNDS
        // =====================================

        background: woodsmoke[50],
        backgroundSecondary: woodsmoke[100],
        backgroundTertiary: woodsmoke[200],

        // =====================================
        // SURFACES
        // =====================================

        surface: '#ffffff',
        surfaceSecondary: woodsmoke[50],
        surfaceTertiary: woodsmoke[100],

        surfaceHover: woodsmoke[100],
        surfaceActive: woodsmoke[200],
        surfaceDisabled: woodsmoke[100],

        // =====================================
        // TEXT
        // =====================================

        text: woodsmoke[900],
        textSecondary: woodsmoke[600],
        textMuted: woodsmoke[500],
        textPlaceholder: woodsmoke[400],
        textDisabled: woodsmoke[400],
        textInverse: woodsmoke[50],

        // =====================================
        // BORDERS
        // =====================================

        border: woodsmoke[200],
        borderSecondary: woodsmoke[100],
        borderStrong: woodsmoke[300],

        borderHover: woodsmoke[400],
        borderFocus: amaranth[600],
        borderDisabled: woodsmoke[200],

        // =====================================
        // INTERACTION / FOCUS
        // =====================================

        focus: amaranth[600],
        focusSoft: amaranth[50],

        overlay: 'rgba(10, 10, 10, 0.5)',

        // =====================================
        // ICONS
        // =====================================

        icon: woodsmoke[700],
        iconSecondary: woodsmoke[500],
        iconMuted: woodsmoke[400],
        iconInverse: woodsmoke[50],
        iconPrimary: amaranth[600],
        iconDisabled: woodsmoke[300],

        // =====================================
        // SUCCESS
        // =====================================

        success: emerald[600],
        successHover: emerald[700],
        successSoft: emerald[50],
        successBorder: emerald[200],
        onSuccess: '#ffffff',

        // =====================================
        // WARNING
        // =====================================

        warning: amber[600],
        warningHover: amber[700],
        warningSoft: amber[50],
        warningBorder: amber[200],
        onWarning: woodsmoke[900],

        // =====================================
        // DANGER / ERROR
        // =====================================

        danger: red[600],
        dangerHover: red[700],
        dangerSoft: red[50],
        dangerBorder: red[200],
        onDanger: '#ffffff',

        // =====================================
        // INFO
        // =====================================

        info: blue[600],
        infoHover: blue[700],
        infoSoft: blue[50],
        infoBorder: blue[200],
        onInfo: '#ffffff',

        // =====================================
        // COMMON
        // =====================================

        white: '#ffffff',
        black: woodsmoke[950],

        // Compatibilidad con nombres anteriores
        gray: woodsmoke[500],
        muted: woodsmoke[400],
    },

    font: {
        light: "Outfit-Light",
        regular: "Outfit-Regular",
        medium: "Outfit-Medium",
        semibold: "Outfit-SemiBold",
        bold: "Outfit-Bold",
    },

    fontSize: {
        xs: 10,
        sm: 12,
        md: 14,
        lg: 16,
        xl: 18,
        "2xl": 20,
        "3xl": 24,
        "4xl": 28,
        "5xl": 32,
        "6xl": 40,
    },

    spacing: {
        0: 0,
        1: 4,
        2: 8,
        3: 12,
        4: 16,
        5: 20,
        6: 24,
        8: 32,
        10: 40,
        12: 48,
        16: 64,
        20: 80,
    },

    radius: {
        none: 0,
        xs: 4,
        sm: 6,
        md: 10,
        lg: 14,
        xl: 20,
        "2xl": 24,
        "3xl": 32,
        full: 999,
    },

    borderWidth: {
        none: 0,
        hairline: 0.5,
        thin: 1,
        medium: 1.5,
        thick: 2,
    },

    iconSize: {
        xs: 14,
        sm: 16,
        md: 20,
        lg: 24,
        xl: 28,
        "2xl": 32,
        "3xl": 40,
    },

    size: {
        inputSm: 40,
        inputMd: 48,
        inputLg: 56,

        buttonSm: 36,
        buttonMd: 46,
        buttonLg: 56,

        touch: 44,

        header: 60,
        tabBar: 64,

        avatarSm: 32,
        avatarMd: 40,
        avatarLg: 56,

        placeCardImage: 116,

        chipSm: 28,
        chipMd: 36,
        chipLg: 44,

        bottomSheetHandleWidth: 40,
        bottomSheetHandleHeight: 4,
        bottomSheetOption: 52,

        switchSm: {
            width: 36,
            height: 20,
            thumb: 14,
        },

        switchMd: {
            width: 44,
            height: 24,
            thumb: 18,
        },

        switchLg: {
            width: 52,
            height: 28,
            thumb: 22,
        },

    },

    opacity: {
        disabled: 0.5,
        pressed: 0.75,
        muted: 0.6,
        overlay: 0.45,
    },

    animation: {
        fast: 150,
        normal: 250,
        slow: 350,
    },

    layout: {
        bottomSheetMaxHeight: 0.85,
    },
}