/*
 * The HTML URL selects the language. The build reads S for static text.
 * D and R translate live calculator results. Add translations here only.
 */
(function () {
  'use strict';
  var root = document.documentElement;
  var lang = root.lang === 'id' ? 'id' : 'en';
  var missing = [];

  // ---------------------------------------------------------------- static html text (key -> indonesian html)
  // voice: casual and understated. "gw" and "lu" only where a pronoun is needed, plain clean indonesian elsewhere.
  var S = {
    // privacy and worked examples
    'privacy.desc': 'cara situs ini menangani input kalkulator, link ip, pilihan bahasa, analitik, dan cookie, serta cara menghubungi adiew.',
    'nav.privacy': 'privasi',
    'privacy.title': 'kebijakan privasi',
    'privacy.date': 'adi3www.fun · diperbarui 30 desember 2026',
    'privacy.local.h': 'yang tetap di browser lu',
    'privacy.local.1': 'kalkulator ip, dca, dan balik modal jalan di perangkat lu. tools ini nggak ngirim input atau hasil ke gw dan nggak menyimpannya di penyimpanan lokal. ketiga kalkulator dan halaman ini nggak memuat google analytics.',
    'privacy.local.2': 'di ip calc, “salin link” memasukkan input tab aktif, termasuk nama subnet, setelah tanda # di link. siapa pun yang dapat link itu bisa membacanya. “hapus semua” mengosongkan kolom di semua tab, termasuk yang tersembunyi. isi clipboard, riwayat browser, dan salinan yang sudah lu bagikan tetap ada.',
    'privacy.local.3': 'kalau lu ganti bahasa, browser ini mengingat pilihan lu lewat <code>adi3www-lang</code>. hapus data situs di browser buat mereset pilihan itu.',
    'privacy.network.h': 'hosting dan keamanan',
    'privacy.network.1': 'cloudflare menyajikan situs ini dan menyaring trafik otomatis. cloudflare memproses detail permintaan seperti alamat ip, browser, halaman yang diminta, dan waktu akses. pemeriksaan keamanan bisa memakai cookie.',
    'privacy.network.2': 'browser lu bisa mengirim laporan keamanan ke situs ini kalau ada sumber daya atau skrip yang melanggar aturan. laporan bisa memuat alamat halaman dan url yang diblokir. fungsi penerima cuma mencatat jenis aturan dan jumlahnya. cloudflare mengelola log jaringan secara terpisah sesuai <a href="https://www.cloudflare.com/privacypolicy/">kebijakan privasinya</a>.',
    'privacy.cookies.h': 'analitik dan cookie',
    'privacy.cookies.1': 'di beranda, halaman tentang, jurnal, dan daftar tools, gw pakai google analytics lewat google tag manager buat melihat halaman mana yang dipakai. google bisa menerima url halaman, sumber kunjungan, info perangkat dan koneksi, serta memakai cookie atau pengenal untuk membedakan kunjungan.',
    'privacy.cookies.2': 'lu bisa memblokir atau menghapus cookie di browser dan memakai <a href="https://tools.google.com/dlpage/gaoptout">add-on untuk menonaktifkan analytics</a>. cek <a href="https://policies.google.com/technologies/partner-sites">cara google mengelola data dari situs partner</a>.',
    'privacy.ads.h': 'iklan dan link referral',
    'privacy.ads.1': 'situs ini punya tag verifikasi google adsense. kalau iklan tayang, google dan vendor lain bisa memakai cookie, alamat ip, atau pengenal lain untuk menampilkan dan mengukur iklan, termasuk iklan yang disesuaikan dengan kunjungan sebelumnya di sini atau di situs lain. atur personalisasi di <a href="https://myadcenter.google.com/">my ad center</a>.',
    'privacy.ads.2': 'link bertanda “ref” berisi kode referral. gw bisa dapat imbalan kalau lu pakai link itu. situs tujuan punya kebijakan sendiri untuk kunjungan lu.',
    'privacy.contact.h': 'kontak',
    'privacy.contact.1': 'gw <a href="/about/">adiew</a>. kalau ada pertanyaan soal privasi atau permintaan terkait data, hubungi <a href="https://x.com/adi3www">@adi3www di x</a>. sebutkan halaman yang lu pakai dan kapan. nggak perlu kirim detail jaringan atau angka keuangan asli.',
    'example.dca.h': 'tambah $300, rugi berkurang?',
    'example.dca.1': 'lu masuk $500 di market cap $200k. saat turun ke $100k, nilainya tinggal $250. kalau lu tambah $300 di situ, nilai posisi jadi <strong>$550 dari modal $800</strong>. ruginya masih $250.',
    'example.dca.2': 'coba ubah pembelian baru dari $300 ke $0. kenaikan yang dibutuhkan buat balik modal berubah dari 45,45% ke 100%. nominal ruginya tetap. hitungan ini menganggap suplai token tetap, tanpa fee dan slippage.',
    'example.dca.button': '[ coba contoh $300 ]',
    'example.busy': 'isian lu tetap aman. kosongkan kolom contoh dulu atau pakai “hapus semua” buat mereset semua tab.',
    'example.loss.h': 'kenapa naik 75% masih kurang',
    'example.loss.1': 'misalnya $400 turun jadi $100. naik 75% cuma menambah $75 dari sisa $100. totalnya $175, masih kurang $225. buat menutup selisih awal $300 dari $100, lu butuh <strong>kenaikan 300%, alias jadi 4× lipat</strong>.',
    'example.loss.2': 'coba ganti ruginya ke 80%. dari $400 tadi tinggal $80, jadi targetnya 5×. rugi bertambah lima poin persentase, tapi pengalinya naik satu penuh. kalau rugi 100%, nggak ada saldo tersisa yang bisa tumbuh.',
    'example.loss.button': '[ coba rugi 75% ]',
    'example.subnet.h': 'apakah .63 bisa dipakai host?',
    'example.subnet.1': 'coba <strong>192.0.2.21/26</strong>. enam bit host menghasilkan 64 alamat. network mulai di .0 dan broadcast di .63, jadi host bisa pakai .1 sampai .62. ubah ke /25 dan .63 bisa dipakai karena broadcast pindah ke .127.',
    'example.subnet.button': '[ coba /26 ]',
    'example.plan.h': 'satu /24, tiga jaringan',
    'example.plan.1': 'lab butuh 60 host, wi-fi 30, dan kamera 12. pakai aturan ipv4 standar dan alokasikan blok terbesar dulu. dari 192.0.2.0/24 lu dapat <strong>.0/26, .64/27, dan .96/28</strong>. alamat pertama yang belum dialokasikan adalah .112.',
    'example.plan.2': 'coba ubah wi-fi jadi 31 host. /27 cuma punya 30 alamat yang bisa dipakai, jadi wi-fi butuh /26 dan blok kamera bergeser ke .128/28. ikut hitung gateway kalau butuh alamat sendiri.',
    'example.plan.button': '[ coba skema vlsm ini ]',

    // navigation and shared
    'nav.home': 'beranda',
    'nav.about': 'tentang',
    'nav.site': 'navigasi situs',
    'nav.crumb': 'jejak halaman',
    'hint.mc': 'market cap dalam usd. bisa pakai k, m, atau b, misalnya 200k atau 1.5m.',
    'how': 'cara kerjanya',

    // about
    'about.bio': 'siapa itu adiew?',
    'about.roles': 'peran',
    'about.intro': 'versi singkatnya: gw hidup di antara spreadsheet, instrumen, terminal, dan chart memecoin.',
    'about.accountant.h': '[ akuntan ]',
    'about.accountant.p': 'dilatih menghargai neraca, margin, dan hitungan yang dingin dan keras. gw tahu cara menghitung risiko, meski sering memilih mengabaikannya.',
    'about.musician.h': '[ musisi ]',
    'about.musician.p': 'di musik, aturan boleh dimatikan. bermusik menjaga otak gw supaya nggak berubah jadi kalkulator berjalan.',
    'about.tinkerer.h': '[ tukang utak-atik ]',
    'about.tinkerer.p': 'kalau ada cli, file config, atau api, gw pengin membongkarnya. router mikrotik, website, aplikasi web, dan belakangan ini ai. biasanya rusak dulu, baru paham.',
    'about.degen.p': 'on-chain karena pilihan, unapologetic degen karena bawaan. berburu taruhan asimetris, bikin <a href="/tools/">tools</a> kecil untuk bertahan di tengah volatilitas, dan belajar dengan cara yang menyakitkan.',

    // tools index
    'tools.bio': 'tools kecil buatan adiew',
    'tools.list': 'tools yang tersedia',
    'tools.dca': 'beli lagi, lalu lihat seberapa jauh rata-rata market cap turun.',
    'tools.be': 'lagi boncos? cek seberapa tinggi harus pump untuk balik modal.',
    'tools.ip': 'kalkulator subnet ipv4 &amp; ipv6 dengan vlsm, cidr merge, dan alamat cadangan cloud.',

    // journal (the posts themselves are never translated, only the interface around them)
    'journal.bio': 'catatan buat diri sendiri. jarang diposting.',
    'journal.empty': 'belum ada tulisan.',
    'journal.list': 'tulisan journal',
    'journal.back': '[ kembali ke journal ]',
    'journal.newer': '[ lebih baru ]',
    'journal.older': '[ lebih lama ]',

    'calc.privacy': 'semua dihitung di browser lu. halaman ini nggak pakai google analytics.',
    'calc.clear': '[ hapus semua ]',

    // dca calc
    'dca.bio': 'beli lagi. lihat avg lu turun.',
    'dca.avg': 'rata-rata beli sekarang (mc)',
    'dca.inv': 'modal sekarang (usd)',
    'dca.now': 'mc sekarang',
    'dca.amt': 'pembelian baru (usd)',
    'dca.p1': 'dca artinya beli koin yang sama berulang kali dari waktu ke waktu. kalau lu beli lagi di market cap yang lebih rendah, rata-rata beli lu ikut turun mendekati harga sekarang.',
    'dca.p2': 'rumusnya: avg baru = (modal + pembelian baru) / (modal / avg buy + pembelian baru / mc sekarang). di mc yang lebih rendah, tiap dolar dapat lebih banyak koin, makanya rata-ratanya turun.',
    'dca.p3': 'contoh: lu masuk $500 di avg 200k, lalu tambah $300 di 100k. avg lu turun jadi sekitar 145k, atau 27% lebih rendah. koinnya tetap harus naik dulu, tapi pump yang dibutuhkan untuk balik modal jadi lebih kecil.',
    'dca.p4': 'beli lagi memang menurunkan rata-rata, tapi dana yang lu pertaruhkan juga bertambah. tambah hanya di koin yang hari ini pun masih mau lu beli.',
    'dca.p5': 'hanya estimasi, sebelum fee dan slippage. bukan saran keuangan. lihat juga: <a href="/tools/be/">break even calc</a>.',

    // break even calc
    'be.bio': 'lagi boncos? balik modal dulu.',
    'be.tab.mc': '[ dari mc ]',
    'be.tab.loss': '[ dari rugi % ]',
    'be.avg': 'avg buy (mc)',
    'be.now': 'mc sekarang',
    'be.loss': 'rugi sekarang (%)',
    'be.p1': 'rugi itu lebih susah dipulihkan daripada kelihatannya. kalau koin turun 50%, dia harus naik 100% supaya lu balik modal, karena modal yang tersisa tinggal separuh.',
    'be.p2': 'rumusnya: kenaikan yang dibutuhkan = rugi / (100 - rugi). rugi 50% butuh +100%. rugi 75% butuh +300%. rugi 90% butuh +900%.',
    'be.p3': 'pakai tab mc untuk membandingkan avg buy lu dengan market cap sekarang, atau tab rugi kalau lu sudah tahu persentase ruginya. multiple itu berapa kali harga sekarang harus naik, misalnya 2x untuk rugi 50%.',
    'be.p4': 'hanya estimasi, sebelum fee dan slippage. bukan saran keuangan. lihat juga: <a href="/tools/dca/">dca calc</a>.',

    // ip calc
    'ip.bio': 'kalkulator subnet ipv4 &amp; ipv6',
    'ip.tab.calc': '[ hitung ]',
    'ip.tab.range': '[ rentang ]',
    'ip.tab.check': '[ cek ]',
    'ip.calc.label': 'alamat atau network',
    'ip.calc.ph': '192.168.0.1/24 atau 2001:db8::/32',
    'ip.calc.hint': 'bisa pakai cidr (/24), netmask (255.255.255.0), atau wildcard (0.0.0.255). ipv6 juga bisa. tanpa mask, dianggap satu host.',
    'ip.sub.prefix': 'prefix atau netmask baru',
    'ip.sub.count': 'atau jumlah subnet',
    'ip.sub.hint': 'prefix yang lebih panjang memecah network jadi subnet. prefix yang lebih pendek mencari supernet yang memuatnya.',
    'ip.vlsm.net': 'network induk (ipv4)',
    'ip.vlsm.req': 'subnet yang dibutuhkan, satu per baris (nama dan jumlah host)',
    'ip.vlsm.model': 'alamat cadangan per subnet',
    'ip.vlsm.std': 'standar (network + broadcast)',
    'ip.vlsm.aws': 'aws vpc (5 dicadangkan)',
    'ip.vlsm.azure': 'azure vnet (5 dicadangkan)',
    'ip.vlsm.gcp': 'google cloud (4 dicadangkan)',
    'ip.vlsm.hint': 'planner menempatkan subnet terbesar lebih dulu supaya tidak terfragmentasi, lalu menampilkan sisanya.',
    'ip.range.label': 'rentang, cidr, atau alamat, satu per baris',
    'ip.range.hint': 'mengubah rentang jadi daftar blok cidr paling ringkas dan menggabungkan blok yang tumpang tindih atau bersebelahan. ipv4 dan ipv6 boleh dicampur.',
    'ip.chk.a': 'pertama',
    'ip.chk.b': 'kedua',
    'ip.chk.hint': 'blok yang satu memuat yang lain, atau keduanya saling tumpang tindih? satu alamat juga bisa, jadi lu bisa cek apa sebuah ip ada di dalam network.',
    'ip.p1': 'alamat dan netmask itu cuma angka. network address adalah alamat dengan semua bit host diatur ke nol (hasil operasi and antara alamat dan netmask). alamat terakhir adalah alamat dengan semua bit host diatur ke satu. di baris biner, bit terang milik network, bit redup milik host, dan bit yang disorot adalah bit yang dipinjam saat network dipecah.',
    'ip.p2': 'network classful (kelas a, b, c) sudah dipensiunkan cidr sejak 1993, jadi di sini nggak ada mask default. tanpa mask berarti satu host. /31 adalah link dua host yang valid (RFC 3021) dan /32 adalah satu host. di ipv6 nggak ada broadcast, semua alamat dalam blok bisa dipakai, dan /64 adalah ukuran normal untuk satu lan.',
    'ip.p3': 'penyedia cloud menahan sebagian alamat di setiap subnet: aws dan azure mencadangkan 5, google cloud mencadangkan 4. subnet terkecil adalah /28 di aws dan /29 di azure dan google cloud. planner vlsm dan tab hitung pakai angka ini.',
    'ip.privacy': 'semua dihitung di browser lu. kalau lu pakai [ salin link ], siapa pun yang dapat link-nya bisa baca isian tab ini.',
    'ip.clear': '[ hapus semua ]',
    'ip.p4': 'jaringan lu, urusan lu. halaman ini nggak pakai google analytics. alamat halaman tetap sama saat lu mengetik. salin link membuat tautan berisi isian lu, termasuk nama subnet. hapus semua mengosongkan seluruh tab kalkulator. isi clipboard dan link yang udah dibagikan tetap ada.',
    'ip.p5': 'terinspirasi dari ipcalc klasik buatan krischan jodies (jodies.de/ipcalc), dibangun ulang dari rfc publik dengan tambahan ipv6, vlsm, dan aturan cloud. hasilnya untuk perencanaan, jadi cek ulang sebelum mengubah network produksi. lihat juga: <a href="/tools/dca/">dca calc</a>, <a href="/tools/be/">break even calc</a>.'
  };

  // ---------------------------------------------------------------- text produced by scripts (english -> indonesian)
  var D = {
    // dca calc
    'fill in the four fields to see your new avg.': 'isi keempat kolom untuk lihat avg baru lu.',
    'avg buy, invested and current mc need numbers above 0. new buy can be 0 or more.': 'avg buy, modal, dan mc sekarang harus berupa angka di atas 0. pembelian baru boleh 0 atau lebih.',
    'your avg buy': 'avg buy lu',
    'lower': 'lebih rendah',
    'higher': 'lebih tinggi',
    'value at current mc': 'nilai di mc sekarang',
    'profit or loss before fees': 'untung atau rugi sebelum fee',
    'gain to break even': 'kenaikan untuk balik modal',
    'total invested': 'total modal',
    'current mc vs your old avg': 'mc sekarang vs avg lama lu',
    'current mc vs your new avg': 'mc sekarang vs avg baru lu',

    // break even calc
    'fill in both fields to see what you need.': 'isi kedua kolom untuk lihat yang lu butuhkan.',
    'both fields need numbers above 0.': 'kedua kolom harus berupa angka di atas 0.',
    'you are not down': 'lu lagi nggak rugi',
    'avg buy': 'avg buy',
    'current mc': 'mc sekarang',
    'type your loss to see what you need.': 'ketik persentase rugi lu untuk lihat yang dibutuhkan.',
    'loss must be above 0% and below 100%.': 'rugi harus di atas 0% dan di bawah 100%.',
    'to get back to break even it needs': 'untuk balik modal, dia butuh',
    'your loss': 'rugi lu',
    'multiple needed': 'multiple yang dibutuhkan',
    'break-even mc': 'mc balik modal',

    // ip calc: labels and notes
    'address': 'alamat',
    'expanded': 'lengkap',
    'first': 'pertama',
    'second': 'kedua',
    'last': 'terakhir',
    'type': 'tipe',
    'legacy class': 'kelas lawas',
    'class': 'kelas',
    'addresses': 'alamat',
    '{n} addresses': '{n} alamat',
    '/64 subnets': 'subnet /64',
    'embedded ipv4': 'ipv4 tertanam',
    'network bits': 'bit network',
    'new netmask': 'netmask baru',
    'original': 'asli',
    'range': 'rentang',
    'name': 'nama',
    'needed': 'dibutuhkan',
    'spare': 'sisa',
    'hosts': 'host',
    'usable range': 'rentang usable',
    'point-to-point link, no broadcast (RFC 3021)': 'link point-to-point, tanpa broadcast (RFC 3021)',
    'single host': 'satu host',
    'obsolete since cidr, shown for reference': 'sudah usang sejak cidr, ditampilkan sebagai referensi',
    'ptr for this address': 'ptr untuk alamat ini',
    '... and {n} more': '... dan {n} lagi',
    '{n} reserved': '{n} dicadangkan',
    'cloud subnets of this size': 'subnet cloud dengan ukuran ini',
    'standard': 'standar',
    'a /64 is the standard size for one lan': '/64 adalah ukuran standar untuk satu lan',
    'no netmask given, showing a single host (/{p}). add /24 or a netmask to see a network. classful default masks are obsolete since cidr.': 'netmask nggak diisi, jadi yang ditampilkan satu host (/{p}). tambahkan /24 atau netmask untuk lihat network-nya. mask default classful sudah usang sejak cidr.',
    'ipv6 has no broadcast address and every address in the block is usable. aws reserves the first four and the last address of an ipv6 subnet, and azure ipv6 subnets must be exactly /64.': 'ipv6 nggak punya alamat broadcast, dan semua alamat dalam blok bisa dipakai. aws mencadangkan empat alamat pertama dan satu alamat terakhir di subnet ipv6, sedangkan subnet ipv6 azure harus tepat /64.',

    // ip calc: subnet tab
    'rounded up to {n} subnets, because subnets come in powers of two': 'dibulatkan ke atas jadi {n} subnet, karena jumlah subnet selalu perpangkat dua',
    'smallest block that contains {a} at /{p}': 'blok terkecil yang memuat {a} di /{p}',
    '{n} subnets of /{p}': '{n} subnet /{p}',
    'each has {n} usable addresses': 'masing-masing punya {n} alamat usable',
    'each has {n} addresses': 'masing-masing punya {n} alamat',
    'showing the first 256 of {n} subnets.': 'menampilkan 256 pertama dari {n} subnet.',
    'give the network with a prefix, like 10.0.0.0/16': 'tulis network beserta prefix, misalnya 10.0.0.0/16',
    'give a new prefix or a number of subnets': 'isi prefix baru atau jumlah subnet',

    // ip calc: vlsm tab
    'use "name hosts", for example "lan 500"': 'pakai format "nama host", misalnya "lan 500"',
    'hosts must be between 1 and 2147483648': 'jumlah host harus antara 1 dan 2147483648',
    'add at least one subnet, for example "lan 500"': 'tambahkan minimal satu subnet, misalnya "lan 500"',
    'at most 500 subnets at a time': 'maksimal 500 subnet sekali hitung',
    'give the parent network with a prefix, like 10.0.0.0/16': 'tulis network induk beserta prefix, misalnya 10.0.0.0/16',
    '{pct}% of {net} used': '{pct}% dari {net} terpakai',
    '{used} of {total} addresses, {n} reserved per subnet': '{used} dari {total} alamat, {n} dicadangkan per subnet',
    'still free': 'masih kosong',
    'the parent network is completely used.': 'network induk sudah terpakai semua.',

    // ip calc: range tab
    'enter at least one range, cidr or address': 'masukkan minimal satu rentang, cidr, atau alamat',
    'at most 5000 lines at a time': 'maksimal 5000 baris sekali hitung',
    '{n} entries become {m} cidr block': '{n} entri jadi {m} blok cidr',
    '{n} entries become {m} cidr blocks': '{n} entri jadi {m} blok cidr',
    '{n} ipv4 addresses': '{n} alamat ipv4',
    '{n} ipv6 addresses': '{n} alamat ipv6',
    '[ copy ]': '[ salin ]',
    '[ copy link ]': '[ salin link ]',
    '[ copied ]': '[ tersalin ]',
    '[ copy failed ]': '[ gagal menyalin ]',

    // ip calc: check tab
    'fill in both fields': 'isi kedua kolom',
    'different ip versions, they cannot overlap': 'versi ip-nya beda, jadi nggak mungkin tumpang tindih',
    'identical blocks': 'kedua blok identik',
    'the first block contains the second': 'blok pertama memuat blok kedua',
    'the second block contains the first': 'blok kedua memuat blok pertama',
    'no overlap': 'nggak tumpang tindih',
    'the blocks overlap partially': 'kedua blok tumpang tindih sebagian',

    // ip calc: empty states
    'type an address to see its network, range, type and binary form.': 'ketik alamat untuk lihat network, rentang, tipe, dan bentuk binernya.',
    'enter a network and a new prefix (or a number of subnets).': 'masukkan network dan prefix baru (atau jumlah subnet).',
    'enter a parent network and the subnets you need.': 'masukkan network induk dan subnet yang dibutuhkan.',
    'paste ranges, cidrs or addresses to merge them.': 'tempel rentang, cidr, atau alamat untuk digabung.',
    'enter two blocks or addresses to compare them.': 'masukkan dua blok atau alamat untuk dibandingkan.',

    // ip calc: example chips
    '10.0.0.0/16 into /20': '10.0.0.0/16 jadi /20',
    '192.168.0.0/24 into 4': '192.168.0.0/24 jadi 4',
    '2001:db8::/32 into /36': '2001:db8::/32 jadi /36',
    '192.168.5.0/24 to /16': '192.168.5.0/24 ke /16',
    'office network': 'network kantor',
    'range to cidr': 'rentang ke cidr',
    'merge blocks': 'gabung blok',
    'is 172.20.1.1 in 172.16.0.0/12': 'apa 172.20.1.1 ada di 172.16.0.0/12',
    'two lan blocks': 'dua blok lan',

    // ip calc: address types and cloud rules (from core.js)
    'this network': 'network ini',
    'private network': 'network privat',
    'shared address space (carrier-grade nat)': 'shared address space (carrier-grade nat)',
    'loopback': 'loopback',
    'link-local (apipa)': 'link-local (apipa)',
    'ietf protocol assignments': 'alokasi protokol ietf',
    'documentation (test-net-1)': 'dokumentasi (test-net-1)',
    'documentation (test-net-2)': 'dokumentasi (test-net-2)',
    'documentation (test-net-3)': 'dokumentasi (test-net-3)',
    '6to4 relay anycast (deprecated)': '6to4 relay anycast (usang)',
    'network benchmarking': 'benchmarking network',
    'multicast': 'multicast',
    'reserved for future use': 'dicadangkan untuk masa depan',
    'limited broadcast': 'limited broadcast',
    'unspecified address': 'alamat tak ditentukan',
    'ipv4-mapped address': 'alamat ipv4-mapped',
    'nat64 translation prefix': 'prefix translasi nat64',
    'local-use nat64 prefix': 'prefix nat64 untuk pemakaian lokal',
    'discard-only': 'khusus buang (discard-only)',
    'teredo tunneling': 'tunneling teredo',
    'documentation': 'dokumentasi',
    '6to4 tunneling': 'tunneling 6to4',
    'unique local address (ula)': 'unique local address (ula)',
    'link-local unicast': 'link-local unicast',
    'global unicast': 'global unicast',
    'public (globally routable)': 'publik (bisa dirutekan secara global)',
    'reserved by iana (outside 2000::/3)': 'dicadangkan iana (di luar 2000::/3)'
  };

  // technical terms that stay the same in indonesian, listed so they do not show up as missing
  ['subnet', 'netmask', 'wildcard', 'network', 'broadcast', 'hostmin', 'hostmax', 'hosts/net', 'prefix', 'supernet',
    'reverse dns', 'usable', 'aws vpc', 'azure vnet', 'google cloud', '#'].forEach(function (w) {
    D[w] = w;
  });

  // ---------------------------------------------------------------- messages from core.js (built by concatenation)
  // each rule is [pattern, indonesian text with $1, $2 or a function(match)]
  var R = [
    [/^line (\d+): (.*)$/, function (m) { return 'baris ' + m[1] + ': ' + tr(m[2]); }],
    [/^spans several ranges: (.*) \.\.\. (.*)$/, function (m) { return 'mencakup beberapa rentang: ' + tr(m[1]) + ' ... ' + tr(m[2]); }],
    [/^read as a hex number$/, 'dibaca sebagai angka hex'],
    [/^read as one decimal number$/, 'dibaca sebagai satu angka desimal'],
    [/^that number is larger than 4294967295$/, 'angkanya lebih besar dari 4294967295'],
    [/^an ipv4 address has 4 numbers separated by dots$/, 'alamat ipv4 terdiri dari 4 angka yang dipisah titik'],
    [/^"(.*)" is not a number between 0 and 255$/, '"$1" bukan angka antara 0 dan 255'],
    [/^(.*) is larger than 255$/, '$1 lebih besar dari 255'],
    [/^leading zero in "(.*)": some tools read this as octal \(it (?:would be (\d+) in octal|is not valid octal)\)$/, function (m) {
      return 'ada nol di depan pada "' + m[1] + '": sebagian tool membacanya sebagai oktal (' + (m[2] ? 'nilainya jadi ' + m[2] + ' dalam oktal' : 'bukan oktal yang valid') + ')';
    }],
    [/^zone id ignored$/, 'zone id diabaikan'],
    [/^an ipv6 address has groups separated by colons$/, 'alamat ipv6 terdiri dari grup yang dipisah titik dua'],
    [/^"::" can only appear once$/, '"::" hanya boleh muncul sekali'],
    [/^an ipv6 address needs 8 groups \(or use "::"\)$/, 'alamat ipv6 butuh 8 grup (atau pakai "::")'],
    [/^too many groups for "::"$/, 'grupnya terlalu banyak untuk "::"'],
    [/^"(.*)" is not a valid ipv6 group$/, '"$1" bukan grup ipv6 yang valid'],
    [/^enter an address$/, 'masukkan alamat'],
    [/^an ipv4 prefix length is between 0 and 32$/, 'panjang prefix ipv4 antara 0 dan 32'],
    [/^an ipv6 prefix length is between 0 and 128$/, 'panjang prefix ipv6 antara 0 dan 128'],
    [/^mask read as a wildcard \(inverse mask\)$/, 'mask dibaca sebagai wildcard (inverse mask)'],
    [/^that is not a valid netmask or wildcard$/, 'bukan netmask atau wildcard yang valid'],
    [/^missing netmask after "\/"$/, 'netmask setelah "/" belum diisi'],
    [/^use "address\/prefix" or "address netmask"$/, 'pakai format "alamat/prefix" atau "alamat netmask"'],
    [/^the new prefix must be longer than \/(\d+) to split$/, 'prefix baru harus lebih panjang dari /$1 untuk memecah'],
    [/^the new prefix can be at most \/(\d+)$/, 'prefix baru maksimal /$1'],
    [/^the new prefix must be shorter than \/(\d+) to merge$/, 'prefix baru harus lebih pendek dari /$1 untuk menggabung'],
    [/^number of subnets must be 2 or more$/, 'jumlah subnet minimal 2'],
    [/^that block cannot be split into (\d+) subnets$/, 'blok itu nggak bisa dipecah jadi $1 subnet'],
    [/^the vlsm planner supports ipv4 only \(in ipv6 you simply hand out \/64s\)$/, 'planner vlsm hanya mendukung ipv4 (di ipv6 tinggal bagikan /64)'],
    [/^"(.*)" needs a \/(\d+) which is bigger than the parent \/(\d+)$/, '"$1" butuh /$2, lebih besar dari network induknya (/$3)'],
    [/^no room left for "(.*)" \(needs a \/(\d+)\)$/, 'nggak ada ruang tersisa untuk "$1" (butuh /$2)'],
    [/^the range starts after it ends$/, 'rentangnya dimulai setelah akhirnya'],
    [/^range ends use different ip versions$/, 'ujung rentang memakai versi ip yang beda'],
    [/^range "(.*)" starts after it ends$/, 'rentang "$1" dimulai setelah akhirnya'],
    [/^too small \(smallest is \/(\d+)\)$/, 'terlalu kecil (terkecil /$1)'],
    [/^too large \(largest is \/(\d+)\)$/, 'terlalu besar (terbesar /$1)'],
    [/^classless delegation \(RFC 2317\)$/, 'delegasi classless (RFC 2317)'],
    [/^one zone per \/(\d+) \(nibble boundary\)$/, 'satu zona per /$1 (batas nibble)'],
    [/^one zone per \/(\d+)$/, 'satu zona per /$1']
  ];

  // ---------------------------------------------------------------- translate a string (works for any language)
  function lookup(s) {
    if (Object.prototype.hasOwnProperty.call(D, s)) return D[s];
    for (var i = 0; i < R.length; i++) {
      var m = R[i][0].exec(s);
      if (m) {
        return typeof R[i][1] === 'function' ? R[i][1](m) : R[i][1].replace(/\$(\d)/g, function (x, n) { return m[n]; });
      }
    }
    return null;
  }

  function tr(s, vars) {
    var out = s;
    if (lang === 'id') {
      var hit = lookup(s);
      if (hit === null) {
        if (/[a-z]{3}/i.test(s) && missing.indexOf(s) === -1) missing.push(s);
      } else {
        out = hit;
      }
    }
    return vars ? out.replace(/\{(\w+)\}/g, function (m, k) { return Object.prototype.hasOwnProperty.call(vars, k) ? vars[k] : m; }) : out;
  }

  window.I18N = { t: tr, lang: function () { return lang; }, missing: missing, dict: { S: S, D: D } };

  function sizeText() {
    document.querySelectorAll('.t .t-text').forEach(function (el) {
      el.parentElement.style.setProperty('--n', String(el.textContent.length));
    });
  }

  // Only the explicit language choice is remembered for the home menu.
  // Direct links always take precedence over a stored preference.
  function remember(choice) {
    try { localStorage.setItem('adi3www-lang', choice); } catch (_) {}
  }

  function init() {
    sizeText();
    var link = document.querySelector('[data-lang-toggle]');
    if (!link) return;
    if (!document.querySelector('main input')) {
      link.addEventListener('click', function () { remember(link.hreflang); });
      return;
    }

    // Keep the real form nodes, results and active tab in this document. Read only
    // the public counterpart on a deliberate switch. No input is serialized.
    var pages = new Map();
    var here = location.pathname;
    var other = link.pathname;
    var busy = false;
    var staticNodes = '[data-i], [data-i-aria-label], [data-i-placeholder], [data-lang-toggle], ' +
      'head title, head link[rel="canonical"], head meta[name="description"], head meta[property^="og:"], ' +
      'head meta[name^="twitter:"], head script[type="application/ld+json"]';

    function snapshot(doc) {
      var nodes = Array.from(doc.querySelectorAll(staticNodes));
      return { lang: doc.documentElement.lang, nodes: nodes.map(function (n) { return n.cloneNode(!n.matches('input,textarea,select')); }) };
    }

    function apply(page) {
      var targets = document.querySelectorAll(staticNodes);
      if (targets.length !== page.nodes.length || page.nodes.some(function (n, i) {
        return n.tagName !== targets[i].tagName || n.dataset.i !== targets[i].dataset.i;
      })) throw new Error('The alternate page has a different layout');
      lang = root.lang = page.lang;
      targets.forEach(function (n, i) {
        var source = page.nodes[i];
        if (n.matches('[data-i],[data-lang-toggle]')) {
          n.replaceChildren.apply(n, Array.from(source.cloneNode(true).childNodes));
        } else if (n.matches('title,script')) n.textContent = source.textContent;
        ['href', 'content', 'placeholder', 'aria-label', 'hreflang'].forEach(function (attr) {
          if (source.hasAttribute(attr)) n.setAttribute(attr, source.getAttribute(attr));
        });
      });
      document.querySelectorAll('a[href^="/"]:not([data-lang-toggle])').forEach(function (a) {
        if (/^\/(?:id\/)?(?:about|tools|journal|privacy)\//.test(a.pathname)) {
          a.setAttribute('href', (lang === 'id' ? '/id' : '') + a.pathname.replace(/^\/id\//, '/') + a.search + a.hash);
        }
      });
      sizeText();
      document.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
    }

    pages.set(here, snapshot(document));
    link.addEventListener('click', async function (event) {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
          link.origin !== location.origin || !window.fetch || !history.pushState) return;
      event.preventDefault();
      if (busy) return;
      busy = true;
      var target = link.pathname;
      var from = location.pathname;
      try {
        if (!pages.has(target)) {
          var response = await fetch(target, { mode: 'same-origin', referrerPolicy: 'no-referrer', redirect: 'error' });
          if (!response.ok) throw new Error('Page unavailable');
          var doc = new DOMParser().parseFromString(await response.text(), 'text/html');
          if (doc.documentElement.lang !== link.hreflang ||
              doc.querySelector('[data-lang-toggle]').getAttribute('href') !== from) throw new Error('Unexpected page');
          pages.set(target, snapshot(doc));
        }
        if (location.pathname !== from) return;
        apply(pages.get(target));
        history.pushState(null, '', target);
        remember(lang);
      } catch (error) {
        // A failed request must not discard an in-progress calculation.
        console.warn('Could not switch language', error);
      } finally { busy = false; }
    });
    window.addEventListener('popstate', function () {
      var path = location.pathname;
      if ((path === here || path === other) && pages.has(path) && pages.get(path).lang !== lang) {
        apply(pages.get(path));
        remember(lang);
      }
    });
  }
  document.addEventListener('DOMContentLoaded', init);
})();
