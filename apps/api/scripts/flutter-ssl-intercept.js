/**
 * Frida script to intercept Flutter/BoringSSL HTTPS traffic.
 * Hooks SSL_write and SSL_read in libflutter.so to log raw HTTP request/response data.
 * Focus: capture the exact request body sent to saraforall-GetProductEligible
 */

// Wait for libflutter.so to be loaded
function hookSSL() {
  var libflutter = Process.findModuleByName('libflutter.so');
  if (!libflutter) {
    console.log('[!] libflutter.so not loaded yet, retrying in 1s...');
    setTimeout(hookSSL, 1000);
    return;
  }

  console.log('[+] Found libflutter.so at ' + libflutter.base);

  // Find SSL_write and SSL_read exports
  var ssl_write = Module.findExportByName('libflutter.so', 'SSL_write');
  var ssl_read = Module.findExportByName('libflutter.so', 'SSL_read');

  if (!ssl_write) {
    console.log('[!] SSL_write not found as export, searching symbols...');
    // Try finding by enumerating exports
    var exports = libflutter.enumerateExports();
    for (var i = 0; i < exports.length; i++) {
      if (exports[i].name.indexOf('SSL_write') !== -1) {
        ssl_write = exports[i].address;
        console.log('[+] Found SSL_write: ' + exports[i].name + ' at ' + ssl_write);
        break;
      }
    }
    for (var i = 0; i < exports.length; i++) {
      if (exports[i].name.indexOf('SSL_read') !== -1) {
        ssl_read = exports[i].address;
        console.log('[+] Found SSL_read: ' + exports[i].name + ' at ' + ssl_read);
        break;
      }
    }
  } else {
    console.log('[+] SSL_write at ' + ssl_write);
    console.log('[+] SSL_read at ' + ssl_read);
  }

  if (ssl_write) {
    // int SSL_write(SSL *ssl, const void *buf, int num)
    Interceptor.attach(ssl_write, {
      onEnter: function (args) {
        var ssl = args[0];
        var buf = args[1];
        var num = args[2].toInt32();

        if (num > 0 && num < 65536) {
          try {
            var data = Memory.readUtf8String(buf, num);
            if (
              data &&
              (data.indexOf('dialogasia') !== -1 ||
                data.indexOf('GetProductEligible') !== -1 ||
                data.indexOf('GetEligibleProduct') !== -1 ||
                data.indexOf('saraforall') !== -1 ||
                data.indexOf('mobile-svc') !== -1)
            ) {
              console.log('\n[SSL_WRITE] ===== REQUEST (' + num + ' bytes) =====');
              console.log(data);
              console.log('[SSL_WRITE] ===== END =====\n');
            }
          } catch (e) {
            // Binary data, try hex
            try {
              var bytes = Memory.readByteArray(buf, Math.min(num, 512));
              var hex = Array.from(new Uint8Array(bytes))
                .map((b) => b.toString(16).padStart(2, '0'))
                .join(' ');
              if (hex.length > 0) {
                // Check if it looks like HTTP
                var first = Memory.readUtf8String(buf, Math.min(num, 50));
                if (
                  first &&
                  (first.indexOf('POST') === 0 ||
                    first.indexOf('GET') === 0 ||
                    first.indexOf('HTTP') === 0)
                ) {
                  console.log('\n[SSL_WRITE] ===== BINARY REQUEST (' + num + ' bytes) =====');
                  console.log('First 50: ' + first);
                  console.log('[SSL_WRITE] ===== END =====\n');
                }
              }
            } catch (e2) {}
          }
        }
      },
    });
    console.log('[+] Hooked SSL_write');
  }

  if (ssl_read) {
    // int SSL_read(SSL *ssl, void *buf, int num)
    Interceptor.attach(ssl_read, {
      onEnter: function (args) {
        this.ssl = args[0];
        this.buf = args[1];
        this.num = args[2].toInt32();
      },
      onLeave: function (retval) {
        var bytesRead = retval.toInt32();
        if (bytesRead > 0 && bytesRead < 65536) {
          try {
            var data = Memory.readUtf8String(this.buf, bytesRead);
            if (
              data &&
              (data.indexOf('dialogasia') !== -1 ||
                data.indexOf('ProductEligible') !== -1 ||
                data.indexOf('Model State') !== -1 ||
                data.indexOf('product') !== -1)
            ) {
              console.log('\n[SSL_READ] ===== RESPONSE (' + bytesRead + ' bytes) =====');
              console.log(data.substring(0, 2000));
              console.log('[SSL_READ] ===== END =====\n');
            }
          } catch (e) {}
        }
      },
    });
    console.log('[+] Hooked SSL_read');
  }

  if (!ssl_write && !ssl_read) {
    console.log('[!] Could not find SSL_write or SSL_read');
    console.log('[*] Listing libflutter.so exports containing "SSL"...');
    var exports = libflutter.enumerateExports();
    var sslExports = [];
    for (var i = 0; i < exports.length; i++) {
      if (exports[i].name.indexOf('SSL') !== -1 || exports[i].name.indexOf('ssl') !== -1) {
        sslExports.push(exports[i].name);
      }
    }
    console.log('[*] SSL exports: ' + JSON.stringify(sslExports.slice(0, 30)));
  }
}

// Also hook any Dart HTTP layer if accessible
function hookDartIO() {
  // Look for _SecureFilter symbols
  var libapp = Process.findModuleByName('libapp.so');
  if (!libapp) {
    console.log('[!] libapp.so not loaded yet');
    return;
  }
  console.log('[+] Found libapp.so at ' + libapp.base + ' size: ' + libapp.size);
}

console.log('[*] Flutter SSL Interceptor starting...');
hookSSL();
setTimeout(hookDartIO, 2000);
