const { withAndroidManifest } = require("expo/config-plugins");

// Older prebuilds retained the image picker's explicit CAMERA removal directive.
module.exports = config => withAndroidManifest(config, next => {
    const manifest = next.modResults.manifest;
    const permissions = manifest["uses-permission"] ?? [];
    manifest["uses-permission"] = [
        ...permissions.filter(item => item.$["android:name"] !== "android.permission.CAMERA"),
        { $: { "android:name": "android.permission.CAMERA" } },
    ];
    return next;
});
