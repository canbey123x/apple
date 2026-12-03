<?php
// ElmaCloud ayarları.
// MySQL kullanmak için cPanel > MySQL Veritabanları'nda bir veritabanı ve kullanıcı oluşturup bilgileri aşağıya yazın.
// db_name boş bırakılırsa veritabanı kullanılmaz; her şey "api/data" klasöründe dosya olarak saklanır.
return [
  'db_host' => 'localhost',
  'db_name' => '',        // örn: kullaniciadi_elmaos
  'db_user' => '',        // örn: kullaniciadi_elma
  'db_pass' => '',
  'quota_mb' => 200,      // kullanıcı başına depolama kotası (MB)
  'allow_register' => true, // false yaparsan yeni hesap açılamaz
];
