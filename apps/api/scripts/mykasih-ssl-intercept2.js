// Frida script to intercept SSL traffic from Flutter/Dart apps
// Uses BoringSSL hooks which Flutter links statically into libflutter.so

function findSymbol(name) {
  // Try all loaded modules
  var modules = Process.enumerateModules();
  for (var i = 0; i < modules.length; i++) {
    var mod = modules[i];
    try {
      var exports = mod.enumerateExports();
      for (var j = 0; j < exports.length; j++) {
        if (exports[j].name === name) {
          return exports[j].address;
        }
      }
    } catch (e) {}
  }
  return null;
}

// Try to find SSL_write
var targets = ['SSL_write', 'ssl_write', 'BIO_write'];
for (var t = 0; t < targets.length; t++) {
  var addr = findSymbol(targets[t]);
  if (addr) {
    console.log('[+] Found ' + targets[t] + ' at ' + addr);
    Interceptor.attach(addr, {
      onEnter: function (args) {
        var len = args[2].toInt32();
        if (len > 0 && len < 50000) {
          try {
            var data = args[1].readCString(len);
            if (data && data.length > 5) {
              if (
                data.indexOf('dialogasia') !== -1 ||
                data.indexOf('mykasih') !== -1 ||
                data.indexOf('productBarcode') !== -1 ||
                data.indexOf('mobile-svc') !== -1
              ) {
                console.log('\n[>>>SEND ' + len + 'b] ' + data);
              }
            }
          } catch (e) {}
        }
      },
    });
  }
}

// Try to find SSL_read
var readTargets = ['SSL_read', 'ssl_read', 'BIO_read'];
for (var t = 0; t < readTargets.length; t++) {
  var addr = findSymbol(readTargets[t]);
  if (addr) {
    console.log('[+] Found ' + readTargets[t] + ' at ' + addr);
    Interceptor.attach(addr, {
      onEnter: function (args) {
        this.buf = args[1];
      },
      onLeave: function (retval) {
        var readLen = retval.toInt32();
        if (readLen > 0 && readLen < 50000) {
          try {
            var data = this.buf.readCString(readLen);
            if (
              data &&
              (data.indexOf('isEligible') !== -1 ||
                data.indexOf('Eligible') !== -1 ||
                data.indexOf('categoryName') !== -1 ||
                data.indexOf('programId') !== -1)
            ) {
              console.log('\n[<<<RECV ' + readLen + 'b] ' + data);
            }
          } catch (e) {}
        }
      },
    });
  }
}

console.log('[*] Hooks installed. Scan a barcode in the app now!');
