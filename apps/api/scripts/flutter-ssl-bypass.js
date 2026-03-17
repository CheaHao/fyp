/**
 * Flutter SSL Pinning Bypass via BoringSSL hooking
 * Targets ssl_verify_peer_cert in libflutter.so
 */

function findPattern(module, pattern) {
  // Search for the ssl_verify_peer_cert function pattern in libflutter.so
  var ranges = module.enumerateRanges('r-x');
  for (var i = 0; i < ranges.length; i++) {
    var range = ranges[i];
    try {
      var results = Memory.scanSync(range.base, range.size, pattern);
      if (results.length > 0) {
        return results;
      }
    } catch (e) {}
  }
  return [];
}

function hookFlutterSSL() {
  var libflutter = Process.findModuleByName('libflutter.so');
  if (!libflutter) {
    console.log('[-] libflutter.so not found, waiting...');
    return false;
  }

  console.log('[*] libflutter.so found at: ' + libflutter.base);
  console.log('[*] Size: ' + libflutter.size);

  // Method 1: Hook ssl_crypto_x509_session_verify_cert_chain
  // This function returns 1 (success) when cert chain is valid
  // We need to find it and make it always return 1

  // Common pattern for the verify function in Flutter's BoringSSL
  // The function signature varies by Flutter version, try multiple patterns

  // For ARM64, look for the ssl_verify_peer_cert function
  // Pattern: function that calls x509_session_verify_cert_chain and can return 0 (fail)

  var patterns = [
    // Flutter 3.x ARM64 pattern for ssl_verify_peer_cert
    'FF 03 05 D1 FD 7B 0F A9 F6 57 0E A9 F4 4F 0D A9',
    // Alternative pattern
    'F5 0F 1D F8 F4 4F 01 A9 FD 7B 02 A9 FD 83 00 91',
    // x86_64 pattern for emulator
    '55 48 89 E5 41 57 41 56 41 55 41 54 53 48 83 EC',
  ];

  var hooked = false;

  // Method 2: Search for exported symbols
  var exports = libflutter.enumerateExports();
  console.log('[*] Checking ' + exports.length + ' exports...');

  for (var i = 0; i < exports.length; i++) {
    var exp = exports[i];
    if (
      exp.name.indexOf('ssl_verify') !== -1 ||
      exp.name.indexOf('verify_cert') !== -1 ||
      exp.name.indexOf('verify_peer') !== -1
    ) {
      console.log('[+] Found: ' + exp.name + ' at ' + exp.address);
      Interceptor.attach(exp.address, {
        onLeave: function (retval) {
          retval.replace(0x1);
          console.log('[+] SSL verify bypassed (export)');
        },
      });
      hooked = true;
    }
  }

  // Method 3: Search for symbols in all ranges
  if (!hooked) {
    var symbols = libflutter.enumerateSymbols();
    console.log('[*] Checking ' + symbols.length + ' symbols...');
    for (var i = 0; i < symbols.length; i++) {
      var sym = symbols[i];
      if (
        sym.name.indexOf('ssl_verify') !== -1 ||
        sym.name.indexOf('verify_cert') !== -1 ||
        sym.name.indexOf('verify_peer') !== -1 ||
        sym.name.indexOf('session_verify') !== -1
      ) {
        console.log('[+] Found symbol: ' + sym.name + ' at ' + sym.address);
        Interceptor.attach(sym.address, {
          onLeave: function (retval) {
            retval.replace(0x1);
            console.log('[+] SSL verify bypassed (symbol)');
          },
        });
        hooked = true;
      }
    }
  }

  // Method 4: For x86_64 emulator - find and patch the function by searching for
  // the string "ssl_client" or "CERTIFICATE" near cert verification code
  if (!hooked) {
    console.log('[*] Trying pattern-based search...');

    // Find references to "handshake_client" or "ssl_x509" strings
    var ranges = libflutter.enumerateRanges('r--');
    for (var i = 0; i < ranges.length; i++) {
      var range = ranges[i];
      try {
        var results = Memory.scanSync(range.base, range.size, '73 73 6C 5F 76 65 72 69 66 79'); // "ssl_verif"
        if (results.length > 0) {
          console.log("[+] Found 'ssl_verif' string at: " + results[0].address);
        }
      } catch (e) {}
    }
  }

  if (!hooked) {
    console.log('[*] No direct symbol found. Trying to hook session_verify_cert_chain...');

    // Method 5: Hook at the Dart level - intercept SecurityContext methods
    // In newer Flutter, we can hook dart:io SecurityContext
    try {
      // Search for the function that performs certificate verification
      // by looking for cross-references to error strings
      var searchStrings = ['CERTIFICATE_VERIFY_FAILED', 'ssl_verify_peer_cert', 'BAD_CERTIFICATE'];

      var readRanges = libflutter.enumerateRanges('r--');
      for (var si = 0; si < searchStrings.length; si++) {
        var searchBytes = [];
        for (var ci = 0; ci < searchStrings[si].length; ci++) {
          searchBytes.push(searchStrings[si].charCodeAt(ci).toString(16));
        }
        var pattern = searchBytes.join(' ');

        for (var ri = 0; ri < readRanges.length; ri++) {
          try {
            var results = Memory.scanSync(readRanges[ri].base, readRanges[ri].size, pattern);
            if (results.length > 0) {
              console.log("[+] Found '" + searchStrings[si] + "' at: " + results[0].address);
            }
          } catch (e) {}
        }
      }
    } catch (e) {
      console.log('[-] Error in string search: ' + e);
    }
  }

  // Method 6: NOP the ssl_verify_peer_cert function entirely on x86_64
  // Find it by searching for a specific instruction pattern in executable ranges
  var execRanges = libflutter.enumerateRanges('r-x');
  console.log('[*] Searching ' + execRanges.length + ' executable ranges...');

  // For x86_64, look for the pattern of ssl_verify_peer_cert
  // which typically starts with push rbp; mov rbp, rsp and calls ssl_verify_cert_chain
  // We'll search for references to known cert-related strings

  return hooked;
}

setTimeout(function () {
  console.log('[*] Flutter SSL Bypass Script');
  console.log('[*] Architecture: ' + Process.arch);
  console.log('[*] Platform: ' + Process.platform);

  var result = hookFlutterSSL();
  if (!result) {
    console.log('[!] Direct hooking failed. Trying alternative approach...');

    // Alternative: hook at the Dart VM level
    var libapp = Process.findModuleByName('libapp.so');
    if (libapp) {
      console.log('[*] libapp.so found at: ' + libapp.base + ' size: ' + libapp.size);
    }
  }
}, 1000);
