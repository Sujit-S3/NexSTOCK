const crypto = require('crypto');
const mongoose = require('mongoose');
const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const Category = require('../src/models/Category');
const Supplier = require('../src/models/Supplier');
const Product = require('../src/models/Product');
const InventoryTransaction = require('../src/models/InventoryTransaction');
const IdempotencyRecord = require('../src/models/IdempotencyRecord');

const CATEGORIES_DATA = [
  {
    name: 'Laptops & Workstations',
    description: 'Enterprise notebooks, mobile workstations, and ultrabooks',
    icon: 'bi-laptop',
    color: '#10B981',
  },
  {
    name: 'Monitors & Displays',
    description: '4K studio monitors, curved displays, and docking screens',
    icon: 'bi-display',
    color: '#3B82F6',
  },
  {
    name: 'Networking Gear',
    description: 'Managed switches, Wi-Fi 7 access points, routers, and firewalls',
    icon: 'bi-router',
    color: '#8B5CF6',
  },
  {
    name: 'Storage & Memory',
    description: 'NVMe SSDs, NAS arrays, enterprise HDDs, and DDR5 kits',
    icon: 'bi-hdd-stack',
    color: '#06B6D4',
  },
  {
    name: 'Peripherals & Input',
    description: 'Mechanical keyboards, ergonomic mice, webcams, and headsets',
    icon: 'bi-keyboard',
    color: '#F59E0B',
  },
  {
    name: 'Power & UPS',
    description: 'Uninterruptible power supplies, surge PDUs, and GaN chargers',
    icon: 'bi-lightning-charge',
    color: '#EF4444',
  },
  {
    name: 'Audio & Conferencing',
    description: 'Conference speakerphones, studio mics, and ANC headphones',
    icon: 'bi-headphones',
    color: '#EC4899',
  },
  {
    name: 'Server & Rack Hardware',
    description: 'Rackmount servers, rail kits, KVM switches, and patch panels',
    icon: 'bi-server',
    color: '#6366F1',
  },
  {
    name: 'Cables & Adapters',
    description: 'Thunderbolt 4 cables, fiber patch cords, and USB-C hubs',
    icon: 'bi-usb-symbol',
    color: '#14B8A6',
  },
  {
    name: 'Printers & Scanners',
    description: 'Laser printers, barcode label printers, and document scanners',
    icon: 'bi-printer',
    color: '#F97316',
  },
  {
    name: 'Smart Warehouse IoT',
    description: 'RFID readers, thermal sensors, and handheld barcode terminals',
    icon: 'bi-upc-scan',
    color: '#22C55E',
  },
  {
    name: 'Office Ergonomics',
    description: 'Monitor arms, standing desk frames, and task seating',
    icon: 'bi-grid-1x2',
    color: '#64748B',
  },
];

const SUPPLIERS_DATA = [
  {
    name: 'Apex Silicon',
    companyName: 'Apex Silicon Distribution Inc.',
    contactPerson: 'Maya Lin',
    email: 'orders@apexsilicon.example.com',
    mobile: '+1-415-555-0101',
    address: '450 Market St, Suite 400',
    city: 'San Francisco',
    country: 'United States',
    status: 'active',
  },
  {
    name: 'Nordic Compute',
    companyName: 'Nordic Compute Systems AB',
    contactPerson: 'Henrik Lindqvist',
    email: 'supply@nordiccompute.example.com',
    mobile: '+46-8-555-0142',
    address: 'Kungsgatan 44',
    city: 'Stockholm',
    country: 'Sweden',
    status: 'active',
  },
  {
    name: 'Vertex Optics',
    companyName: 'Vertex Display & Optics Ltd.',
    contactPerson: 'Kenji Takahashi',
    email: 'sales@vertexoptics.example.com',
    mobile: '+81-3-5550-0193',
    address: '2-14-1 Shibuya',
    city: 'Tokyo',
    country: 'Japan',
    status: 'active',
  },
  {
    name: 'Vanguard Networks',
    companyName: 'Vanguard NetTech GmbH',
    contactPerson: 'Lukas Weber',
    email: 'logistics@vanguardnet.example.com',
    mobile: '+49-30-5550-0114',
    address: 'Friedrichstrasse 112',
    city: 'Berlin',
    country: 'Germany',
    status: 'active',
  },
  {
    name: 'Aether Storage',
    companyName: 'Aether Flash Memory Corp.',
    contactPerson: 'Sora Park',
    email: 'channel@aetherstorage.example.com',
    mobile: '+82-2-555-0175',
    address: '88 Teheran-ro, Gangnam-gu',
    city: 'Seoul',
    country: 'South Korea',
    status: 'active',
  },
  {
    name: 'Meridian Peripherals',
    companyName: 'Meridian Input Devices Co.',
    contactPerson: 'Elena Rostova',
    email: 'b2b@meridianinput.example.com',
    mobile: '+44-20-7946-0166',
    address: '22 Bishopsgate',
    city: 'London',
    country: 'United Kingdom',
    status: 'active',
  },
  {
    name: 'VoltCore Power',
    companyName: 'VoltCore Energy Solutions LLC',
    contactPerson: 'David Vance',
    email: 'dispatch@voltcore.example.com',
    mobile: '+1-512-555-0187',
    address: '600 Congress Ave',
    city: 'Austin',
    country: 'United States',
    status: 'active',
  },
  {
    name: 'Sonora Acoustics',
    companyName: 'Sonora Pro Audio Pte Ltd',
    contactPerson: 'Wei Ming Tan',
    email: 'trade@sonoraaudio.example.com',
    mobile: '+65-6555-0128',
    address: '10 Marina Boulevard',
    city: 'Singapore',
    country: 'Singapore',
    status: 'active',
  },
  {
    name: 'Titan Rackworks',
    companyName: 'Titan Server Infrastructure Ltd.',
    contactPerson: 'Arjun Mehta',
    email: 'enterprise@titanrack.example.com',
    mobile: '+91-80-5550-0139',
    address: 'MG Road Tech Park, Tower B',
    city: 'Bengaluru',
    country: 'India',
    status: 'active',
  },
  {
    name: 'Helios Interconnect',
    companyName: 'Helios Cabling & Photonics Inc.',
    contactPerson: 'Claire Dubois',
    email: 'supply@heliosconnect.example.com',
    mobile: '+33-1-5550-0150',
    address: '18 Rue de Rivoli',
    city: 'Paris',
    country: 'France',
    status: 'active',
  },
  {
    name: 'Kinetix Print',
    companyName: 'Kinetix Imaging Technologies',
    contactPerson: 'Carlos Mendez',
    email: 'fulfillment@kinetixprint.example.com',
    mobile: '+1-305-555-0161',
    address: '701 Brickell Ave',
    city: 'Miami',
    country: 'United States',
    status: 'active',
  },
  {
    name: 'Pulse RFID Labs',
    companyName: 'Pulse Warehouse Automation Inc.',
    contactPerson: 'Hannah Brooks',
    email: 'partners@pulserfid.example.com',
    mobile: '+1-206-555-0172',
    address: '1201 Third Ave',
    city: 'Seattle',
    country: 'United States',
    status: 'active',
  },
  {
    name: 'Forma Workspace',
    companyName: 'Forma Ergonomic Design BV',
    contactPerson: 'Bram Van Dijk',
    email: 'orders@formawork.example.com',
    mobile: '+31-20-555-0183',
    address: 'Herengracht 420',
    city: 'Amsterdam',
    country: 'Netherlands',
    status: 'active',
  },
  {
    name: 'Pacific MicroTech',
    companyName: 'Pacific MicroTech Imports',
    contactPerson: 'Olivia Chen',
    email: 'wholesale@pacificmicro.example.com',
    mobile: '+61-2-5550-0194',
    address: '200 George St',
    city: 'Sydney',
    country: 'Australia',
    status: 'active',
  },
  {
    name: 'NorthStar Components',
    companyName: 'NorthStar Hardware Supply',
    contactPerson: 'Liam OConnor',
    email: 'orders@northstarcomp.example.com',
    mobile: '+1-416-555-0125',
    address: '100 King St West',
    city: 'Toronto',
    country: 'Canada',
    status: 'inactive',
  },
  {
    name: 'Legacy Circuitry',
    companyName: 'Legacy Circuitry Distributors',
    contactPerson: 'Marco Rossi',
    email: 'archive@legacycircuit.example.com',
    mobile: '+39-02-5550-0136',
    address: 'Via Torino 51',
    city: 'Milan',
    country: 'Italy',
    status: 'inactive',
  },
];

// 54 products across 12 categories with varied stock profiles (healthy, low-stock, out-of-stock)
const PRODUCTS_SPEC = [
  ['ProBook Ultra 14 G4', 'NX-LAP-001', 0, 0, 890, 1299, 28, 8, 'pcs'],
  ['WorkStation Z16 Mobile', 'NX-LAP-002', 0, 1, 1450, 2099, 6, 8, 'pcs'],
  ['AeroLite 13 Carbon', 'NX-LAP-003', 0, 0, 760, 1099, 0, 6, 'pcs'],
  ['DevBook Pro 16 M-Series', 'NX-LAP-004', 0, 1, 1680, 2399, 19, 5, 'pcs'],
  ['FieldRugged ToughBook 14', 'NX-LAP-005', 0, 13, 1220, 1749, 4, 5, 'pcs'],

  ['UltraSharp 32 4K IPS', 'NX-MON-001', 1, 2, 480, 699, 22, 6, 'pcs'],
  ['StudioView 27 QHD USB-C', 'NX-MON-002', 1, 2, 290, 429, 45, 10, 'pcs'],
  ['CurvedHorizon 38 Ultrawide', 'NX-MON-003', 1, 2, 740, 1049, 5, 6, 'pcs'],
  ['ProColor 24 Reference', 'NX-MON-004', 1, 13, 350, 499, 0, 5, 'pcs'],
  ['PortableFrame 15.6 OLED', 'NX-MON-005', 1, 2, 195, 299, 31, 8, 'pcs'],

  ['CoreSwitch 48-Port PoE+', 'NX-NET-001', 2, 3, 420, 649, 14, 5, 'pcs'],
  ['AeroMesh Wi-Fi 7 AP', 'NX-NET-002', 2, 3, 165, 249, 38, 12, 'pcs'],
  ['EdgeGuard Firewall Pro', 'NX-NET-003', 2, 3, 530, 799, 3, 4, 'pcs'],
  ['SFP+ 10G Transceiver Pack', 'NX-NET-004', 2, 9, 42, 69, 95, 25, 'packs'],
  ['BranchLink Dual-WAN Router', 'NX-NET-005', 2, 3, 210, 319, 0, 6, 'pcs'],

  ['NVMe Gen5 2TB Enterprise', 'NX-STR-001', 3, 4, 155, 239, 64, 15, 'pcs'],
  ['NVMe Gen4 4TB Creator', 'NX-STR-002', 3, 4, 240, 359, 9, 10, 'pcs'],
  ['VaultNAS 8-Bay Rack', 'NX-STR-003', 3, 8, 890, 1299, 7, 3, 'pcs'],
  ['IronSpin 16TB Archive HDD', 'NX-STR-004', 3, 4, 220, 329, 34, 10, 'pcs'],
  ['DDR5 ECC 64GB Server Kit', 'NX-STR-005', 3, 4, 185, 279, 0, 8, 'kits'],

  ['TactilePro Mechanical KB', 'NX-PER-001', 4, 5, 68, 119, 58, 15, 'pcs'],
  ['ErgoTrack Wireless Mouse', 'NX-PER-002', 4, 5, 42, 79, 74, 20, 'pcs'],
  ['StreamCam 4K HDR Pro', 'NX-PER-003', 4, 5, 88, 149, 11, 12, 'pcs'],
  ['Precision Pen Stylus v3', 'NX-PER-004', 4, 5, 36, 65, 40, 10, 'pcs'],
  ['MacroPad 12-Key Studio', 'NX-PER-005', 4, 5, 55, 95, 0, 8, 'pcs'],

  ['SmartUPS 1500VA Sinewave', 'NX-PWR-001', 5, 6, 210, 319, 17, 6, 'pcs'],
  ['RackPDU 16-Outlet Metered', 'NX-PWR-002', 5, 6, 130, 199, 6, 8, 'pcs'],
  ['GaN FastCharger 140W', 'NX-PWR-003', 5, 6, 44, 79, 85, 20, 'pcs'],
  ['RackUPS 3000VA Online', 'NX-PWR-004', 5, 6, 620, 899, 4, 4, 'pcs'],

  ['MeetBar 360 Conference', 'NX-AUD-001', 6, 7, 295, 449, 16, 5, 'pcs'],
  ['FocusANC Wireless Headset', 'NX-AUD-002', 6, 7, 115, 189, 52, 15, 'pcs'],
  ['BroadcastPod USB-C Mic', 'NX-AUD-003', 6, 7, 74, 129, 8, 10, 'pcs'],
  ['Boardroom Speaker Array', 'NX-AUD-004', 6, 7, 410, 599, 0, 4, 'pcs'],

  ['BladeNode 2U Compute Server', 'NX-SRV-001', 7, 8, 2250, 3199, 9, 3, 'pcs'],
  ['Sliding Rail Kit 2U Universal', 'NX-SRV-002', 7, 8, 52, 89, 27, 8, 'kits'],
  ['IP-KVM 16-Port Console', 'NX-SRV-003', 7, 8, 380, 549, 3, 4, 'pcs'],
  ['Cat6A 48-Port Patch Panel', 'NX-SRV-004', 7, 8, 46, 79, 21, 6, 'pcs'],

  ['Thunderbolt 4 Pro Cable 2m', 'NX-CBL-001', 8, 9, 22, 45, 140, 30, 'pcs'],
  ['USB-C 11-in-1 Dock Station', 'NX-CBL-002', 8, 9, 64, 109, 34, 12, 'pcs'],
  ['OM4 Fiber Patch LC-LC 5m', 'NX-CBL-003', 8, 9, 14, 29, 12, 20, 'pcs'],
  ['HDMI 2.1 Braided 8K 3m', 'NX-CBL-004', 8, 9, 12, 25, 110, 25, 'pcs'],
  ['DisplayPort 2.1 Pro 2m', 'NX-CBL-005', 8, 9, 15, 32, 0, 15, 'pcs'],

  ['LaserJet Enterprise M507', 'NX-PRT-001', 9, 10, 390, 569, 11, 4, 'pcs'],
  ['Thermal Barcode Printer 4x6', 'NX-PRT-002', 9, 10, 145, 229, 24, 8, 'pcs'],
  ['Duplex HighSpeed Scanner', 'NX-PRT-003', 9, 10, 260, 389, 5, 6, 'pcs'],
  ['Thermal Label Roll 1000pk', 'NX-PRT-004', 9, 10, 18, 35, 160, 40, 'rolls'],

  ['UHF RFID Gate Reader', 'NX-IOT-001', 10, 11, 680, 995, 8, 3, 'pcs'],
  ['Handheld 2D Barcode Terminal', 'NX-IOT-002', 10, 11, 215, 329, 29, 10, 'pcs'],
  ['ColdChain Temp Sensor BLE', 'NX-IOT-003', 10, 11, 32, 59, 9, 12, 'pcs'],
  ['Smart Shelf Weight Node', 'NX-IOT-004', 10, 11, 78, 129, 0, 6, 'pcs'],

  ['Dual Gas-Spring Monitor Arm', 'NX-ERG-001', 11, 12, 62, 109, 44, 12, 'pcs'],
  ['Motorized Standing Desk Frame', 'NX-ERG-002', 11, 12, 240, 379, 15, 5, 'pcs'],
  ['MeshPro Task Chair Black', 'NX-ERG-003', 11, 12, 210, 349, 7, 8, 'pcs'],
  ['Under-Desk Cable Tray Set', 'NX-ERG-004', 11, 12, 24, 45, 62, 15, 'sets'],
];

function makeRef(idx) {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TXN-SEED-${String(idx).padStart(4, '0')}-${rand}`;
}

function buildReconciledTransactions(product, index) {
  const targetQty = product.quantity;
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const txList = [];

  // Deterministic spread across past 150 days
  const t1Date = new Date(now - ((95 + (index % 55)) * dayMs));
  const t2Date = new Date(now - ((35 + (index % 45)) * dayMs));
  const t3Date = new Date(now - ((1 + (index % 25)) * dayMs));

  if (targetQty === 0) {
    const initialIn = 12 + (index % 10);
    txList.push({
      type: 'STOCK_IN',
      quantity: initialIn,
      previousStock: 0,
      updatedStock: initialIn,
      unitCost: product.purchasePrice,
      reason: 'Initial procurement PO-1001',
      notes: 'Seeded inbound shipment',
      transactionDate: t1Date,
    });
    txList.push({
      type: 'STOCK_OUT',
      quantity: initialIn,
      previousStock: initialIn,
      updatedStock: 0,
      unitCost: null,
      reason: 'Enterprise client fulfillment',
      notes: 'Stock depleted to zero',
      transactionDate: t3Date,
    });
  } else {
    const outQty = 4 + (index % 9);
    const secondInQty = 2 + (index % 6);
    const firstInQty = Math.max(outQty + 1, targetQty + outQty - secondInQty);
    const adjustedSecondIn = targetQty + outQty - firstInQty;

    txList.push({
      type: 'STOCK_IN',
      quantity: firstInQty,
      previousStock: 0,
      updatedStock: firstInQty,
      unitCost: product.purchasePrice,
      reason: 'Primary supplier restock',
      notes: 'Batch verified at receiving bay',
      transactionDate: t1Date,
    });

    const afterOut = firstInQty - outQty;
    txList.push({
      type: 'STOCK_OUT',
      quantity: outQty,
      previousStock: firstInQty,
      updatedStock: afterOut,
      unitCost: null,
      reason: index % 2 === 0 ? 'Sales order dispatch' : 'Internal branch allocation',
      notes: 'Standard warehouse picking',
      transactionDate: t2Date,
    });

    if (adjustedSecondIn > 0) {
      txList.push({
        type: 'STOCK_IN',
        quantity: adjustedSecondIn,
        previousStock: afterOut,
        updatedStock: afterOut + adjustedSecondIn,
        unitCost: Number((product.purchasePrice * 0.98).toFixed(2)),
        reason: 'Scheduled replenishment',
        notes: 'Safety buffer top-up',
        transactionDate: t3Date,
      });
    } else if (adjustedSecondIn < 0) {
      // Split out instead of negative stock_in
      const extraOut = Math.abs(adjustedSecondIn);
      txList.push({
        type: 'STOCK_OUT',
        quantity: extraOut,
        previousStock: afterOut,
        updatedStock: afterOut - extraOut,
        unitCost: null,
        reason: 'Priority dispatch fulfillment',
        notes: 'Express courier pickup',
        transactionDate: t3Date,
      });
    }
  }

  return txList;
}

async function seed({ reset = false } = {}) {
  if (env.isProduction || process.env.RENDER === 'true' || process.env.NEXSTOCK_HOSTED_PILOT === 'enabled') {
    throw new Error('Seeding is disabled for hosted NexSTOCK pilots.');
  }
  await connectDB(env.mongodbUri);

  const dbName = mongoose.connection.name || '';
  if (reset) {
    if (env.isProduction) {
      throw new Error('Refusing to reset database in production mode.');
    }
    if (!env.allowSeedReset && !dbName.includes('test')) {
      throw new Error('Reset blocked. Set ALLOW_SEED_RESET=true to reset a development database.');
    }

    await Promise.all([
      InventoryTransaction.deleteMany({}),
      Product.deleteMany({}),
      Category.deleteMany({}),
      Supplier.deleteMany({}),
      IdempotencyRecord.deleteMany({}),
    ]);
    console.log('[NexSTOCK Seed] Existing collections cleared.');
  } else {
    const existingCount = await Product.countDocuments();
    if (existingCount > 0) {
      console.log(
        `[NexSTOCK Seed] Database already contains ${existingCount} products. Skipping seed (run with --reset to re-seed).`
      );
      await disconnectDB();
      return { skipped: true };
    }
  }

  const categories = await Category.insertMany(CATEGORIES_DATA);
  const suppliers = await Supplier.insertMany(SUPPLIERS_DATA);

  const productDocs = PRODUCTS_SPEC.map(
    ([name, sku, catIdx, supIdx, purchasePrice, sellingPrice, quantity, reorderLevel, unit]) => {
      const cat = categories[catIdx];
      return {
        name,
        sku,
        description: `${name} — enterprise-grade ${cat.name.toLowerCase()} unit supplied by ${suppliers[supIdx].companyName}.`,
        category: cat._id,
        supplier: suppliers[supIdx]._id,
        purchasePrice,
        sellingPrice,
        quantity,
        reorderLevel,
        unit,
        imageUrl: `/assets/thumbs/${cat.slug}.svg`,
        status: 'active',
      };
    }
  );

  const products = await Product.insertMany(productDocs);

  let refCounter = 1;
  const transactionsToInsert = [];
  products.forEach((product, idx) => {
    const built = buildReconciledTransactions(product, idx);
    for (const tx of built) {
      transactionsToInsert.push({
        reference: makeRef(refCounter++),
        product: product._id,
        ...tx,
      });
    }
  });

  const transactions = await InventoryTransaction.insertMany(transactionsToInsert);

  console.log('[NexSTOCK Seed] Seed completed successfully:');
  console.log(`  - Categories:   ${categories.length}`);
  console.log(`  - Suppliers:    ${suppliers.length}`);
  console.log(`  - Products:     ${products.length}`);
  console.log(`  - Transactions: ${transactions.length} (reconciled with current stock balances)`);

  await disconnectDB();
  return {
    skipped: false,
    categories: categories.length,
    suppliers: suppliers.length,
    products: products.length,
    transactions: transactions.length,
  };
}

if (require.main === module) {
  const reset = process.argv.includes('--reset');
  seed({ reset })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[NexSTOCK Seed Error]', err.message);
      process.exit(1);
    });
}

module.exports = { seed };
