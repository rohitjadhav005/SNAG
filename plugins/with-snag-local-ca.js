const fs = require('node:fs');
const path = require('node:path');
const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');

module.exports = function withSnagLocalCa(config) {
  config = withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    if (!application) throw new Error('SNAG Android application manifest entry was not found.');
    application.$['android:networkSecurityConfig'] = '@xml/snag_network_security_config';
    application.$['android:usesCleartextTraffic'] = 'false';
    return config;
  });

  return withDangerousMod(config, ['android', async (config) => {
    const projectRoot = config.modRequest.projectRoot;
    const resRoot = path.join(config.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res');
    const rawDir = path.join(resRoot, 'raw');
    const xmlDir = path.join(resRoot, 'xml');
    fs.mkdirSync(rawDir, { recursive: true });
    fs.mkdirSync(xmlDir, { recursive: true });
    fs.copyFileSync(path.join(projectRoot, 'assets', 'brand', 'snag-local-ca.crt'), path.join(rawDir, 'snag_local_ca.crt'));
    fs.writeFileSync(path.join(xmlDir, 'snag_network_security_config.xml'), `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false">
    <trust-anchors><certificates src="system" /></trust-anchors>
  </base-config>
  <domain-config cleartextTrafficPermitted="false">
    <domain includeSubdomains="false">192.168.0.119</domain>
    <trust-anchors>
      <certificates src="system" />
      <certificates src="@raw/snag_local_ca" />
    </trust-anchors>
  </domain-config>
</network-security-config>
`);
    return config;
  }]);
};
