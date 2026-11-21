// react-native-health-connect needs MainActivity to register its permission
// delegate in onCreate, or the "allow Jax to read your watch data" window can
// never open (the Wearable switch could not turn on).
const { withMainActivity } = require('@expo/config-plugins');

module.exports = function withHealthConnectDelegate(config) {
  return withMainActivity(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes('HealthConnectPermissionDelegate')) return cfg;
    src = src.replace(/^(package [^\n]+\n)/m, `$1\nimport dev.matinzd.healthconnect.permissions.HealthConnectPermissionDelegate\n`);
    if (/super\.onCreate\([^)]*\)/.test(src)) {
      src = src.replace(/(super\.onCreate\([^)]*\))/, `$1\n    HealthConnectPermissionDelegate.setPermissionDelegate(this)`);
    } else {
      if (!src.includes('import android.os.Bundle')) src = src.replace(/^(package [^\n]+\n)/m, `$1\nimport android.os.Bundle\n`);
      src = src.replace(/(class MainActivity[^{]*\{)/, `$1\n  override fun onCreate(savedInstanceState: Bundle?) {\n    super.onCreate(savedInstanceState)\n    HealthConnectPermissionDelegate.setPermissionDelegate(this)\n  }\n`);
    }
    cfg.modResults.contents = src;
    return cfg;
  });
};
