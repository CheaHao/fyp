// Frida script to intercept HTTP requests from Flutter/Dart
// Hook the Dart HTTP client to capture actual request bodies

Java.perform(function () {
  console.log('[*] Hooking HTTP traffic...');

  // Hook OkHttp3 (many Flutter apps use it under the hood via plugins)
  try {
    var OkHttpClient = Java.use('okhttp3.OkHttpClient');
    var Call = Java.use('okhttp3.Call');
    var RealCall = Java.use('okhttp3.internal.connection.RealCall');

    RealCall.execute.implementation = function () {
      var request = this.request();
      var url = request.url().toString();
      var method = request.method();
      var body = request.body();

      console.log('\n[OkHttp] ' + method + ' ' + url);

      if (body !== null) {
        try {
          var buffer = Java.use('okio.Buffer').$new();
          body.writeTo(buffer);
          var bodyStr = buffer.readUtf8();
          console.log('[OkHttp Body] ' + bodyStr);
        } catch (e) {
          console.log('[OkHttp Body Error] ' + e);
        }
      }

      // Get headers
      var headers = request.headers();
      console.log('[OkHttp Headers] ' + headers.toString());

      var response = this.execute();
      console.log('[OkHttp Response] ' + response.code());

      return response;
    };
    console.log('[+] OkHttp hooked');
  } catch (e) {
    console.log('[-] OkHttp not found: ' + e);
  }

  // Hook java.net.HttpURLConnection
  try {
    var URL = Java.use('java.net.URL');
    var HttpURLConnection = Java.use('java.net.HttpURLConnection');

    URL.openConnection.overload().implementation = function () {
      var conn = this.openConnection();
      console.log('\n[URL] ' + this.toString());
      return conn;
    };
    console.log('[+] URL.openConnection hooked');
  } catch (e) {
    console.log('[-] URL hook failed: ' + e);
  }

  // Hook Dart's _HttpClient via native functions
  // Flutter uses dart:io HttpClient which goes through native layer

  // Hook Android's HttpsURLConnection
  try {
    var HttpsURLConnection = Java.use('javax.net.ssl.HttpsURLConnection');
    HttpsURLConnection.connect.implementation = function () {
      console.log('[HTTPS] connect to: ' + this.getURL().toString());
      this.connect();
    };
    console.log('[+] HttpsURLConnection hooked');
  } catch (e) {
    console.log('[-] HttpsURLConnection hook failed: ' + e);
  }

  // Hook OutputStream.write to capture POST bodies
  try {
    var OutputStream = Java.use('java.io.OutputStream');
    var BufferedOutputStream = Java.use('java.io.BufferedOutputStream');

    BufferedOutputStream.write.overload('[B', 'int', 'int').implementation = function (
      b,
      off,
      len,
    ) {
      try {
        var data = Java.array('byte', b);
        var str = '';
        for (var i = off; i < off + len && i < data.length; i++) {
          str += String.fromCharCode(data[i] & 0xff);
        }
        if (
          str.indexOf('productBarcode') !== -1 ||
          str.indexOf('programID') !== -1 ||
          str.indexOf('dialogasia') !== -1 ||
          str.indexOf('mykasih') !== -1
        ) {
          console.log('[OutputStream] ' + str);
        }
      } catch (e) {}
      this.write(b, off, len);
    };
    console.log('[+] OutputStream hooked');
  } catch (e) {
    console.log('[-] OutputStream hook failed: ' + e);
  }
});

// Also try to hook native Dart HTTP functions
// The Dart VM has specific symbols for HTTP operations
Interceptor.attach(Module.findExportByName(null, 'SSL_write'), {
  onEnter: function (args) {
    try {
      var len = args[2].toInt32();
      if (len > 0 && len < 10000) {
        var buf = args[1].readUtf8String(len);
        if (
          buf &&
          (buf.indexOf('dialogasia') !== -1 ||
            buf.indexOf('mykasih') !== -1 ||
            buf.indexOf('productBarcode') !== -1)
        ) {
          console.log('\n[SSL_write] ' + buf);
        }
      }
    } catch (e) {}
  },
});

Interceptor.attach(Module.findExportByName(null, 'SSL_read'), {
  onLeave: function (retval) {
    try {
      var len = retval.toInt32();
      if (len > 0 && len < 10000) {
        var buf = this.buf.readUtf8String(len);
        if (
          buf &&
          (buf.indexOf('Eligible') !== -1 ||
            buf.indexOf('isEligible') !== -1 ||
            buf.indexOf('productCategory') !== -1)
        ) {
          console.log('\n[SSL_read] ' + buf);
        }
      }
    } catch (e) {}
  },
  onEnter: function (args) {
    this.buf = args[1];
  },
});

console.log('[*] All hooks installed. Now scan a barcode in the app...');
