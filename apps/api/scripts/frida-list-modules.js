/**
 * Frida script to enumerate loaded modules and find SSL functions.
 */
console.log('[*] Enumerating all loaded modules...');

var modules = Process.enumerateModules();
console.log('[*] Total modules: ' + modules.length);

// Find flutter/dart/ssl related
for (var i = 0; i < modules.length; i++) {
  var m = modules[i];
  var name = m.name.toLowerCase();
  if (
    name.indexOf('flutter') !== -1 ||
    name.indexOf('dart') !== -1 ||
    name.indexOf('ssl') !== -1 ||
    name.indexOf('app.so') !== -1 ||
    name.indexOf('boringssl') !== -1 ||
    name.indexOf('crypto') !== -1
  ) {
    console.log('[MOD] ' + m.name + ' base=' + m.base + ' size=' + m.size + ' path=' + m.path);
  }
}

// List all modules
console.log('\n[*] All modules:');
for (var i = 0; i < modules.length; i++) {
  console.log('  ' + modules[i].name + ' (' + modules[i].path + ')');
}
