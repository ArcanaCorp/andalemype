const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const babel = require("@babel/core");
const { getRoutes } = require("expo-router/build/getRoutesCore");

test("Expo Router finds a protected stack with nested screens", () => {
    const context = () => ({ default: () => null });
    context.keys = () => fs.readdirSync("src/app", { recursive: true })
        .filter(name => name.endsWith(".jsx")).map(name => "./" + name.replaceAll("\\", "/"));
    for (const platform of ["android", "ios"]) {
        const root = getRoutes(context, { platform, skipGenerated:true, ignoreEntryPoints:true, importMode:"lazy" });
        const stack = root.children.find(node => node.route === "(stack)");
        assert.ok(stack?.children.some(node => node.route === "sales/new"));
        assert.ok(stack?.children.some(node => node.route === "settings/notifications"));
    }
});

function service(name, dependencies) {
    const source = babel.transformFileSync("src/features/notifications/services/" + name + ".js", {
        configFile:false, babelrc:false, plugins:["@babel/plugin-transform-modules-commonjs"]
    }).code;
    const result = {};
    const resolve = id => {
        if (id in dependencies) return dependencies[id];
        assert.ok(id.startsWith("expo-notifications/build/"), "Unexpected import " + id);
        require.resolve(id);
        return {};
    };
    new Function("exports","require",source)(result,resolve);
    return result;
}

for (const mode of ["Expo Go", "APK", "missing listener"]) {
    test("notification startup in " + mode, async () => {
        let listeners=0, removed=0;
        const deps = { expo:{isRunningInExpoGo:()=>mode==="Expo Go"}, "react-native":{Platform:{OS:"android"}} };
        if (mode !== "Expo Go") deps["expo-notifications"] = {
            addPushTokenListener() {
                listeners++;
                if (mode === "missing listener") throw Error("unavailable");
                return {remove(){removed++;}};
            }
        };
        const runtime=service("notification-runtime",deps);
        const push=service("push",{"./notification-runtime":runtime,"./notification-device.service":{},
            "expo-constants":{}, "../../../database/supabase/client":{}});
        const watcher=push.watchPush("business",async()=>false);
        await watcher?.refresh();
        watcher?.remove();
        assert.equal(listeners,mode === "Expo Go" ? 0 : 1);
        assert.equal(removed,mode === "APK" ? 1 : 0);
        if (mode === "Expo Go") await assert.rejects(push.testPush("business"), /app instalada/);
    });
}
