const fs = require("node:fs/promises");
const path = require("node:path");
const { withFinalizedMod } = require("expo/config-plugins");

// Expo generates both launcher XML files during prebuild. Keep the artwork
// within Android's 66 dp safe circle on a 108 dp canvas, including themed icons.
module.exports = config => withFinalizedMod(config, ["android", async next => {
    const dir = path.join(next.modRequest.platformProjectRoot, "app/src/main/res/mipmap-anydpi-v26");
    for (const name of ["ic_launcher.xml", "ic_launcher_round.xml"]) {
        const file = path.join(dir, name);
        const xml = await fs.readFile(file, "utf8");
        const padded = xml.replace(
            /<(foreground|monochrome)\s+android:drawable="([^"]+)"\s*\/>/g,
            '<$1><inset android:inset="21%" android:drawable="$2"/></$1>'
        );
        if (padded !== xml) await fs.writeFile(file, padded);
    }
    return next;
}]);
