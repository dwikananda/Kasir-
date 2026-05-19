// --- DATA STATE APLIKASI (MEMORI KASIR) ---
let halamanAktif = 'pos';
let kategoriTerpilih = 'Semua';
let searchQuery = '';
let omset = 0;
let diskonPersen = 0;

//--- UNTUK MERUBAH KATEGORI ---
const daftarKategori = ['Makanan', 'Minuman', 'Cemilan'];
let dataProduk = [];
let keranjang = [];
let riwayatTransaksi = [];

// Parameter CRUD Stok
let isEditMode = false;
let idProdukSedangDiedit = null;

// --- UTILITY FORMAT RUPIAH ---
const formatUang = (angka) => new Intl.NumberFormat('id-ID').format(angka);

const dapatkanInisial = (nama) => {
    if (!nama) return 'BR';
    const kata = nama.split(' ');
    if (kata.length >= 2) return (kata[0][0] + kata[1][0]).toUpperCase();
    return nama.substring(0, 2).toUpperCase();
};

// --- REAL TIME JAM & TANGGAL ---
function jalankanJam() {
    const skrg = new Date();
    const elTanggal = document.getElementById('text-tanggal');
    const elJam = document.getElementById('text-jam');
    
    if (elTanggal) elTanggal.innerText = skrg.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    if (elJam) elJam.innerText = skrg.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
setInterval(jalankanJam, 1000);
jalankanJam();

// --- SISTEM NAVIGASI HALAMAN (TAB) ---
const navs = [
    { id: 'btn-nav-pos', page: 'pos', title: 'Katalog Toko' },
    { id: 'btn-nav-stok', page: 'stok', title: 'Stok & Barang Masuk' },
    { id: 'btn-nav-riwayat', page: 'riwayat', title: 'Riwayat Transaksi' }
];

navs.forEach(nav => {
    const btn = document.getElementById(nav.id);
    if (btn) {
        btn.addEventListener('click', () => {
            navs.forEach(n => {
                const b = document.getElementById(n.id);
                if (b) b.classList.remove('active');
            });
            btn.classList.add('active');
            
            halamanAktif = nav.page;
            document.getElementById('main-page-title').innerText = nav.title;

            // Tampilkan halaman terpilih, sembunyikan sisanya
            document.getElementById('page-pos').classList.toggle('style-hidden', halamanAktif !== 'pos');
            document.getElementById('page-stok').classList.toggle('style-hidden', halamanAktif !== 'stok');
            document.getElementById('page-riwayat').classList.toggle('style-hidden', halamanAktif !== 'riwayat');
            document.getElementById('sidebar-cart').classList.toggle('style-hidden', halamanAktif !== 'pos');
            document.getElementById('omset-badge-container').classList.toggle('style-hidden', halamanAktif !== 'pos');

            renderHalaman();
        });
    }
});

// --- RENDERER KOMPONEN ---
function renderHalaman() {
    if (halamanAktif === 'pos') {
        renderFilters();
        renderProdukKatalog();
        renderKeranjang();
    } else if (halamanAktif === 'stok') {
        renderTabelStok();
        renderOpsiKategoriForm();
    } else if (halamanAktif === 'riwayat') {
        renderRiwayat();
    }
    document.getElementById('text-omset').innerText = `Rp ${formatUang(omset)}`;
}

// 1. Render Tombol Filter Kategori (Layar POS)
function renderFilters() {
    const container = document.getElementById('category-filter-container');
    const semuaKategori = ['Semua', ...daftarKategori];
    container.innerHTML = semuaKategori.map(kat => `
        <button class="filter-btn ${kategoriTerpilih === kat ? 'active' : ''}" onclick="setKategori('${kat}')">${kat}</button>
    `).join('');
}

window.setKategori = (kat) => {
    kategoriTerpilih = kat;
    renderHalaman();
};

// 2. Render Kartu Produk Katalog POS (Grid Kotak Persegi)
function renderProdukKatalog() {
    const container = document.getElementById('products-grid-container');
    const produkTerfilter = dataProduk.filter(p => {
        const cocokKategori = kategoriTerpilih === 'Semua' || p.kategori === kategoriTerpilih;
        const cocokSearch = p.nama.toLowerCase().includes(searchQuery.toLowerCase());
        return cocokKategori && cocokSearch;
    });

    if(produkTerfilter.length === 0) {
        container.innerHTML = `<p style="grid-column: 1/-1; color:#94a3b8; text-align:center;">Barang tidak ditemukan.</p>`;
        return;
    }

    container.innerHTML = produkTerfilter.map(produk => {
        const isStokRendah = produk.stok <= 5;
        return `
            <div class="product-card">
                <span class="stock-badge ${isStokRendah ? 'stock-low' : ''}">STOK: ${produk.stok}</span>
                <div class="product-body">
                    <div class="product-initial">${dapatkanInisial(produk.nama)}</div>
                    <div class="product-details">
                        <span class="product-cat">${produk.kategori}</span>
                        <h3 class="product-title">${produk.nama}</h3>
                    </div>
                </div>
                <div class="product-footer">
                    <span class="product-price">Rp ${formatUang(produk.harga)}</span>
                    <button class="add-to-cart-btn" onclick="tambahKeKeranjang(${produk.id})" ${produk.stok <= 0 ? 'disabled' : ''}>
                        <i class="fa-solid fa-plus"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// 3. Render Keranjang Belanja & Perhitungan Kasir
function renderKeranjang() {
    const container = document.getElementById('cart-items-container');
    const totalItemBadge = document.getElementById('text-total-item-cart');
    
    let totalQty = keranjang.reduce((sum, i) => sum + i.qty, 0);
    totalItemBadge.innerText = totalQty;

    if (keranjang.length === 0) {
        container.innerHTML = `<div class="cart-empty">Transaksi Baru Kosong</div>`;
        document.getElementById('text-subtotal').innerText = 'Rp 0';
        document.getElementById('text-pajak').innerText = 'Rp 0';
        document.getElementById('text-total-akhir').innerText = 'Rp 0';
        document.getElementById('btn-checkout-submit').disabled = true;
        return;
    }

    container.innerHTML = keranjang.map(item => `
        <div class="cart-item">
            <div class="cart-item-info">
                <h4>${item.nama}</h4>
                <span>Rp ${formatUang(item.harga)}</span>
            </div>
            <div class="cart-item-qty">
                <button class="qty-btn" onclick="kurangiQty(${item.id})">-</button>
                <span class="qty-val">${item.qty}</span>
                <button class="qty-btn" onclick="tambahQty(${item.id})">+</button>
            </div>
        </div>
    `).join('');

    // Hitung kalkulasi kasir
    let subtotal = keranjang.reduce((sum, i) => sum + (i.harga * i.qty), 0);
    let nominalDiskon = (subtotal * diskonPersen) / 100;
    let pajak = Math.round((subtotal - nominalDiskon) * 0.11);
    let totalAkhir = (subtotal - nominalDiskon) + pajak;

    document.getElementById('text-subtotal').innerText = `Rp ${formatUang(subtotal)}`;
    document.getElementById('text-pajak').innerText = `Rp ${formatUang(pajak)}`;
    document.getElementById('text-total-akhir').innerText = `Rp ${formatUang(totalAkhir)}`;
    document.getElementById('btn-checkout-submit').disabled = false;
}

// Antrean Keranjang Logic
window.tambahKeKeranjang = (id) => {
    const produk = dataProduk.find(p => p.id === id);
    if (!produk || produk.stok <= 0) return;
    
    const item = keranjang.find(i => i.id === id);
    if (item) {
        if (item.qty < produk.stok) item.qty++;
    } else {
        keranjang.push({ ...produk, qty: 1 });
    }
    renderKeranjang();
};

window.tambahQty = (id) => {
    const produk = dataProduk.find(p => p.id === id);
    const item = keranjang.find(i => i.id === id);
    if (produk && item && item.qty < produk.stok) item.qty++;
    renderKeranjang();
};

window.kurangiQty = (id) => {
    const item = keranjang.find(i => i.id === id);
    if (item) {
        item.qty--;
        if (item.qty <= 0) keranjang = keranjang.filter(i => i.id !== id);
    }
    renderKeranjang();
};

document.getElementById('btn-clear-cart').addEventListener('click', () => {
    keranjang = [];
    renderKeranjang();
});

document.getElementById('input-diskon').addEventListener('input', (e) => {
    diskonPersen = parseInt(e.target.value) || 0;
    renderKeranjang();
});

// 4. Render Master Data Gudang (Tabel Stok)
function renderTabelStok() {
    const tbody = document.getElementById('table-stok-body');
    tbody.innerHTML = dataProduk.map(produk => `
        <tr>
            <td>
                <div class="table-product-cell">
                    <div class="table-product-icon">${dapatkanInisial(produk.nama)}</div>
                    <div class="table-product-info">
                        <span class="font-bold product-name-text">${produk.nama}</span>
                        <span class="product-id-text">ID: #PROD-${produk.id}</span>
                    </div>
                </div>
            </td>
            <td><span class="table-cat-badge">${produk.kategori}</span></td>
            <td class="text-right font-bold text-emerald">Rp ${formatUang(produk.harga)}</td>
            <td class="text-center font-bold">
                <span class="table-stock-badge ${produk.stok <= 5 ? 'stock-alert' : ''}">${produk.stok}</span>
            </td>
            <td class="text-center">
                <button class="action-btn edit-btn" onclick="bukaFormEdit(${produk.id})"><i class="fa-solid fa-pen"></i></button>
                <button class="action-btn delete-btn" onclick="hapusProduk(${produk.id})"><i class="fa-solid fa-trash"></i></button>
            </td>
        </tr>
    `).join('');
}

function renderOpsiKategoriForm() {
    const select = document.getElementById('form-prod-kategori');
    select.innerHTML = daftarKategori.map(k => `<option value="${k}">${k}</option>`).join('');
}

// 5. Render History / Riwayat Nota
function renderRiwayat() {
    const container = document.getElementById('riwayat-grid-container');
    const emptyState = document.getElementById('riwayat-empty-state');

    if (riwayatTransaksi.length === 0) {
        emptyState.classList.remove('style-hidden');
        container.innerHTML = '';
        return;
    }
    emptyState.classList.add('style-hidden');

    container.innerHTML = riwayatTransaksi.map(nota => `
        <div class="history-card">
            <div class="history-card-header">
                <div>
                    <span class="trx-id">TRX-${nota.id}</span>
                    <span class="trx-time"><i class="fa-regular fa-clock"></i> ${nota.waktu}</span>
                </div>
                <div class="history-actions">
                    <button class="btn-view-struk" onclick="bukaUlangStruk(${nota.id})">Lihat Struk</button>
                    <span class="status-badge">BERHASIL</span>
                </div>
            </div>
            <div class="history-card-body">
                ${nota.items.map(item => `
                    <div class="history-item"><span>${item.nama}</span><b>x${item.qty}</b></div>
                `).join('')}
            </div>
            <div class="history-card-footer">
                <span class="footer-label">Total Pembayaran</span>
                <span class="footer-val">Rp ${formatUang(nota.total)}</span>
            </div>
        </div>
    `).join('');
}

// --- LOGIKA EVENT PENCARIAN BARANG ---
document.getElementById('input-search').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderProdukKatalog();
});

// --- MANAJEMEN CRUD STOK BARANG ---
document.getElementById('btn-tambah-gudang').addEventListener('click', () => {
    isEditMode = false;
    document.getElementById('form-action-title').innerText = 'Tambah Produk Baru';
    document.getElementById('form-prod-nama').value = '';
    document.getElementById('form-prod-harga').value = '';
    document.getElementById('form-prod-stok').value = '';
    document.getElementById('crud-form-panel').classList.remove('style-hidden');
});

window.bukaFormEdit = (id) => {
    isEditMode = true;
    idProdukSedangDiedit = id;
    const p = dataProduk.find(prod => prod.id === id);
    if (!p) return;

    document.getElementById('form-action-title').innerText = 'Ubah Data Produk';
    document.getElementById('form-prod-nama').value = p.nama;
    document.getElementById('form-prod-harga').value = p.harga;
    document.getElementById('form-prod-stok').value = p.stok;
    document.getElementById('form-prod-kategori').value = p.kategori;
    document.getElementById('crud-form-panel').classList.remove('style-hidden');
};

document.getElementById('btn-close-form').addEventListener('click', () => {
    document.getElementById('crud-form-panel').classList.add('style-hidden');
});

document.getElementById('btn-submit-form').addEventListener('click', () => {
    const nama = document.getElementById('form-prod-nama').value;
    const harga = parseInt(document.getElementById('form-prod-harga').value) || 0;
    const stok = parseInt(document.getElementById('form-prod-stok').value) || 0;
    const kategori = document.getElementById('form-prod-kategori').value;

    if (!nama || harga <= 0) { alert('Mohon isi nama dan harga yang valid!'); return; }

    if (isEditMode) {
        const index = dataProduk.findIndex(p => p.id === idProdukSedangDiedit);
        if (index !== -1) dataProduk[index] = { id: idProdukSedangDiedit, nama, harga, stok, kategori };
    } else {
        const idBaru = dataProduk.length ? Math.max(...dataProduk.map(p => p.id)) + 1 : 1;
        dataProduk.push({ id: idBaru, nama, harga, stok, kategori });
    }

    document.getElementById('crud-form-panel').classList.add('style-hidden');
    renderHalaman();
});

window.hapusProduk = (id) => {
    if (confirm('Apakah Anda yakin ingin menghapus produk ini?')) {
        dataProduk = dataProduk.filter(p => p.id !== id);
        renderHalaman();
    }
};

// --- PROSES BAYAR DAN STRUK POP-UP ---
document.getElementById('btn-checkout-submit').addEventListener('click', () => {
    // Perbaikan penentuan ID Nota agar tidak bernilai NaN
    const idNota = 1000 + riwayatTransaksi.length + 1;
    const waktuSekarang = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    
    let subtotal = keranjang.reduce((sum, i) => sum + (i.harga * i.qty), 0);
    let nominalDiskon = (subtotal * diskonPersen) / 100;
    let pajak = Math.round((subtotal - nominalDiskon) * 0.11);
    let totalAkhir = (subtotal - nominalDiskon) + pajak;

    const objekNota = {
        id: idNota,
        waktu: waktuSekarang,
        items: [...keranjang],
        subtotal, diskon: diskonPersen, nominalDiskon, pajak, total: totalAkhir
    };

    riwayatTransaksi.unshift(objekNota);
    
    // Potong Stok Gudang
    keranjang.forEach(item => {
        const prod = dataProduk.find(p => p.id === item.id);
        if (prod) prod.stok -= item.qty;
    });

    omset += totalAkhir;
    cetakStrukHtml(objekNota);

    // Reset Keranjang
    keranjang = [];
    diskonPersen = 0;
    document.getElementById('input-diskon').value = 0;
    
    renderHalaman();
});

function cetakStrukHtml(nota) {
    const container = document.getElementById('receipt-print-area');
    container.innerHTML = `
        <div class="receipt-header">
            <h3>KASIRKU STORE</h3>
            <p class="receipt-sub">Nota Transaksi Digital</p>
            <p>--------------------------------</p>
        </div>
        <div class="receipt-meta">
            <div><b>Nota :</b> #TRX-${nota.id}</div>
            <div><b>Waktu:</b> ${nota.waktu}</div>
            <div><b>Kasir:</b> Operator Kasir</div>
        </div>
        <p class="divider-line">================================</p>
        <div class="receipt-items">
            ${nota.items.map(item => `
                <div class="receipt-item">
                    <div class="item-main"><span>${item.nama}</span> <span>x${item.qty}</span></div>
                    <div class="item-sub"><span>@ Rp ${formatUang(item.harga)}</span> <span>Rp ${formatUang(item.harga * item.qty)}</span></div>
                </div>
            `).join('')}
        </div>
        <p class="divider-line">--------------------------------</p>
        <div class="receipt-calculations">
            <div class="calc-row"><span>Subtotal</span> <span>Rp ${formatUang(nota.subtotal)}</span></div>
            ${nota.diskon > 0 ? `<div class="calc-row text-danger"><span>Diskon (${nota.diskon}%)</span> <span>-Rp ${formatUang(nota.nominalDiskon)}</span></div>` : ''}
            <div class="calc-row"><span>PPN (11%)</span> <span>Rp ${formatUang(nota.pajak)}</span></div>
            <div class="calc-total"><span>TOTAL AKHIR</span> <span>Rp ${formatUang(nota.total)}</span></div>
        </div>
        <p class="divider-line">================================</p>
        <div class="receipt-footer">
            <p>Terima Kasih</p>
            <p>Transaksi Digital Berhasil</p>
        </div>
    `;
    document.getElementById('receipt-modal').classList.remove('style-hidden');
}

window.bukaUlangStruk = (id) => {
    const nota = riwayatTransaksi.find(n => n.id === id);
    if(nota) cetakStrukHtml(nota);
};

document.getElementById('btn-close-modal').addEventListener('click', () => {
    document.getElementById('receipt-modal').classList.add('style-hidden');
});

// Jalankan sistem untuk pertama kali
renderHalaman();