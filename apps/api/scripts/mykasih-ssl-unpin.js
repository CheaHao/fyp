/**
 * Frida SSL-pinning bypass for MyKasih app.
 *
 * Usage:
 *   frida -U -f com.dialog.mykasih -l scripts/mykasih-ssl-unpin.js
 *
 * This hooks common SSL/TLS pinning implementations:
 *   - OkHttp CertificatePinner
 *   - TrustManagerFactory
 *   - X509TrustManager (Android default)
 *   - SSL context pinning
 */

Java.perform(function () {
  console.log('[*] Frida SSL-unpin loaded');

  // ─── 1. Override default TrustManager to accept all certs ───
  var TrustManager = Java.registerClass({
    name: 'com.frida.bypass.TrustManager',
    implements: [Java.use('javax.net.ssl.X509TrustManager')],
    methods: {
      checkClientTrusted: function (chain, authType) {},
      checkServerTrusted: function (chain, authType) {},
      getAcceptedIssuers: function () {
        return [];
      },
    },
  });

  // ─── 2. Hook SSLContext.init to inject our TrustManager ───
  var SSLContext = Java.use('javax.net.ssl.SSLContext');
  SSLContext.init.overload(
    '[Ljavax.net.ssl.KeyManager;',
    '[Ljavax.net.ssl.TrustManager;',
    'java.security.SecureRandom',
  ).implementation = function (km, tm, sr) {
    console.log('[*] SSLContext.init intercepted — injecting permissive TrustManager');
    this.init(km, [TrustManager.$new()], sr);
  };

  // ─── 3. Hook OkHttp3 CertificatePinner (if present) ───
  try {
    var CertificatePinner = Java.use('okhttp3.CertificatePinner');
    CertificatePinner.check.overload('java.lang.String', 'java.util.List').implementation =
      function (hostname, peerCerts) {
        console.log('[*] OkHttp3 CertificatePinner.check bypassed for: ' + hostname);
      };
    console.log('[+] OkHttp3 CertificatePinner hooked');
  } catch (e) {
    console.log('[-] OkHttp3 CertificatePinner not found (skip)');
  }

  // ─── 4. Hook OkHttp3 CertificatePinner$check$okhttp (Kotlin variant) ───
  try {
    var CertificatePinner2 = Java.use('okhttp3.CertificatePinner');
    if (CertificatePinner2['check$okhttp']) {
      CertificatePinner2['check$okhttp'].implementation = function (hostname, fn) {
        console.log('[*] OkHttp3 CertificatePinner$check$okhttp bypassed for: ' + hostname);
      };
      console.log('[+] OkHttp3 CertificatePinner$check$okhttp hooked');
    }
  } catch (e) {
    console.log('[-] OkHttp3 check$okhttp not found (skip)');
  }

  // ─── 5. Hook TrustManagerFactory ───
  try {
    var TrustManagerFactory = Java.use('javax.net.ssl.TrustManagerFactory');
    TrustManagerFactory.getTrustManagers.implementation = function () {
      console.log('[*] TrustManagerFactory.getTrustManagers intercepted');
      return [TrustManager.$new()];
    };
    console.log('[+] TrustManagerFactory hooked');
  } catch (e) {
    console.log('[-] TrustManagerFactory hook failed (skip)');
  }

  // ─── 6. Hook HostnameVerifier to accept all hostnames ───
  try {
    var HttpsURLConnection = Java.use('javax.net.ssl.HttpsURLConnection');
    var HostnameVerifier = Java.registerClass({
      name: 'com.frida.bypass.HostnameVerifier',
      implements: [Java.use('javax.net.ssl.HostnameVerifier')],
      methods: {
        verify: function (hostname, session) {
          return true;
        },
      },
    });
    HttpsURLConnection.setDefaultHostnameVerifier.call(HttpsURLConnection, HostnameVerifier.$new());
    console.log('[+] Default HostnameVerifier replaced');
  } catch (e) {
    console.log('[-] HostnameVerifier hook failed: ' + e);
  }

  // ─── 7. Hook Android WebViewClient SSL errors ───
  try {
    var WebViewClient = Java.use('android.webkit.WebViewClient');
    WebViewClient.onReceivedSslError.implementation = function (view, handler, error) {
      console.log('[*] WebView SSL error bypassed');
      handler.proceed();
    };
    console.log('[+] WebViewClient SSL error hooked');
  } catch (e) {
    console.log('[-] WebViewClient hook failed (skip)');
  }

  // ─── 8. Hook network_security_config if using custom NetworkSecurityPolicy ───
  try {
    var NetworkSecurityPolicy = Java.use('android.security.NetworkSecurityPolicy');
    NetworkSecurityPolicy.isCleartextTrafficPermitted.overload().implementation = function () {
      return true;
    };
    try {
      NetworkSecurityPolicy.isCleartextTrafficPermitted.overload(
        'java.lang.String',
      ).implementation = function (hostname) {
        return true;
      };
    } catch (e) {}
    console.log('[+] NetworkSecurityPolicy hooked');
  } catch (e) {
    console.log('[-] NetworkSecurityPolicy hook failed (skip)');
  }

  console.log('[*] SSL-unpin hooks installed — all TLS pinning should be bypassed');
});
