<?php
// Invented products, one invented customer, and a key that can only read.
require '/var/www/html/config/config.inc.php';
$db = Db::getInstance();
$lang = (int) Configuration::get('PS_LANG_DEFAULT');

$db->execute('UPDATE ' . _DB_PREFIX_ . 'product SET active = 0');
$db->execute('UPDATE ' . _DB_PREFIX_ . 'product_shop SET active = 0');

$tax = new Tax();
$tax->rate = 23;
$tax->name = [$lang => 'IVA 23%'];
$tax->active = true;
$tax->add();
$group = new TaxRulesGroup();
$group->name = 'IVA normal';
$group->active = true;
$group->add();
$rule = new TaxRule();
$rule->id_tax_rules_group = $group->id;
$rule->id_country = (int) Configuration::get('PS_COUNTRY_DEFAULT');
$rule->id_state = 0;
$rule->zipcode_from = 0;
$rule->zipcode_to = 0;
$rule->id_tax = $tax->id;
$rule->behavior = 0;
$rule->add();

// name, reference, price with tax, stock, percent off, on sale, short text
$items = [
    ['Coluna Bluetooth Maré 20 W', 'MARE-20', 49.90, 12, 0, 1, 'Resistente a salpicos (IPX5). Bateria até 12 horas.'],
    ['Coluna Bluetooth Maré 40 W', 'MARE-40', 89.90, 0, 0, 1, 'Resistente a salpicos (IPX5). Bateria até 18 horas.'],
    ['Auscultadores sem fios Duna', 'DUNA-1', 39.90, 5, 20, 1, 'Cancelamento de ruído. Carregam por USB-C.'],
    ['Carregador USB-C 65 W', 'USBC-65', 34.90, 30, 0, 1, 'Duas portas USB-C. Serve telemóveis e portáteis até 65 W.'],
    ['Cabo USB-C 2 m', 'CABO-2', 9.90, 80, 0, 1, 'Carrega até 100 W.'],
    ['Rádio portátil Farol FM', 'FAROL-FM', 24.90, 2, 0, 1, 'FM, a pilhas ou por USB-C.'],
    ['Rádio despertador Aurora', 'AURORA-1', 29.90, 7, 0, 0, 'Fora de venda.'],
];
foreach ($items as [$name, $ref, $gross, $stock, $off, $active, $text]) {
    $p = new Product();
    $p->name = [$lang => $name];
    $p->link_rewrite = [$lang => strtolower($ref)];
    $p->description_short = [$lang => '<p>' . $text . '</p>'];
    $p->reference = $ref;
    $p->price = round($gross / 1.23, 6);
    $p->id_tax_rules_group = $group->id;
    $p->id_category_default = (int) Configuration::get('PS_HOME_CATEGORY');
    $p->active = (bool) $active;
    $p->add();
    $p->addToCategories([$p->id_category_default]);
    StockAvailable::setQuantity($p->id, 0, $stock);
    if ($off) {
        $s = new SpecificPrice();
        $s->id_product = $p->id;
        $s->id_shop = $s->id_currency = $s->id_country = $s->id_group = $s->id_customer = 0;
        $s->price = -1;
        $s->from_quantity = 1;
        $s->reduction = $off / 100;
        $s->reduction_type = 'percentage';
        $s->reduction_tax = 1;
        $s->from = $s->to = '0000-00-00 00:00:00';
        $s->add();
    }
}

// PrestaShop comes with a few sample orders. The first one gets a known reference, owner and parcel.
$order = new Order((int) $db->getValue('SELECT MIN(id_order) FROM ' . _DB_PREFIX_ . 'orders'));
$customer = new Customer($order->id_customer);
$customer->firstname = 'Ana';
$customer->lastname = 'Ramos';
$customer->email = 'ana.ramos@example.com';
$customer->update();
$db->execute('UPDATE ' . _DB_PREFIX_ . "orders SET reference = 'FAROLANAA', current_state = " . (int) Configuration::get('PS_OS_SHIPPING') . ' WHERE id_order = ' . (int) $order->id);
$db->execute('UPDATE ' . _DB_PREFIX_ . "order_carrier SET tracking_number = 'PT000123456' WHERE id_order = " . (int) $order->id);

Configuration::updateValue('PS_WEBSERVICE', 1);
$key = new WebserviceKey();
$key->key = str_pad('READONLYFORTRYING', 32, '0');
$key->description = 'Assistant, reading only';
$key->active = true;
$key->add();
$read = [];
foreach (['products', 'stock_availables', 'orders', 'customers', 'order_states', 'order_carriers'] as $r) {
    $read[$r] = ['GET' => 'on'];
}
WebserviceKey::setPermissionForAccount($key->id, $read);
Tools::clearAllCache();
echo "seeded\n";
