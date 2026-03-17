// Frida script - intercept ALL SSL traffic from the MyKasih app
// Hooks SSL_write and SSL_read to capture raw HTTP request/response

function hookSSL() {
  var SSL_write = Module.findExportByName('libflutter.so', 'SSL_write');
  if (!SSL_write) {
    SSL_write = Module.findExportByName(null, 'SSL_write');
  }

  if (SSL_write) {
    Interceptor.attach(SSL_write, {
      onEnter: function (args) {
        var len = args[2].toInt32();
        if (len > 0 && len < 50000) {
          try {
            var buf = args[1].readCString(len);
            if (buf && buf.length > 10) {
              // Log all traffic to dialogasia/mykasih
              if (
                buf.indexOf('dialogasia') !== -1 ||
                buf.indexOf('mykasih') !== -1 ||
                buf.indexOf('productBarcode') !== -1 ||
                buf.indexOf('programID') !== -1 ||
                buf.indexOf('mobile-svc') !== -1
              ) {
                console.log('\n========== SSL_WRITE (' + len + ' bytes) ==========');
                console.log(buf);
                console.log('==========');
              }
            }
          } catch (e) {}
        }
      },
    });
    console.log('[+] SSL_write hooked at ' + SSL_write);
  } else {
    console.log('[-] SSL_write not found');
  }

  var SSL_read = Module.findExportByName('libflutter.so', 'SSL_read');
  if (!SSL_read) {
    SSL_read = Module.findExportByName(null, 'SSL_read');
  }

  if (SSL_read) {
    Interceptor.attach(SSL_read, {
      onEnter: function (args) {
        this.buf = args[1];
        this.len = args[2].toInt32();
      },
      onLeave: function (retval) {
        var readLen = retval.toInt32();
        if (readLen > 0 && readLen < 50000) {
          try {
            var buf = this.buf.readCString(readLen);
            if (
              buf &&
              (buf.indexOf('isEligible') !== -1 ||
                buf.indexOf('Eligible') !== -1 ||
                buf.indexOf('productCategory') !== -1 ||
                buf.indexOf('categoryName') !== -1 ||
                buf.indexOf('programId') !== -1 ||
                buf.indexOf('mobile-svc') !== -1)
            ) {
              console.log('\n========== SSL_READ (' + readLen + ' bytes) ==========');
              console.log(buf);
              console.log('==========');
            }
          } catch (e) {}
        }
      },
    });
    console.log('[+] SSL_read hooked at ' + SSL_read);
  } else {
    console.log('[-] SSL_read not found');
  }
}

hookSSL();
console.log('[*] SSL hooks installed. Interact with the app now...');
