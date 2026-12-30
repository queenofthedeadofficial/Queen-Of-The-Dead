/*:
 * @plugindesc Gestion de stock limité pour objets, armes et armures via variables. Prix standard RPG Maker MV.
 * @author Kasbak
 *
 * @param limitedStockItems
 * @text Articles avec stock limité
 * @desc Liste des articles avec gestion de stock via variable (JSON : [{"type":"item","id":5,"varId":45}])
 * @default []
 * @type struct<ItemStock>[]
 *
 * @help
 * ⚙️ Utilisation :
 * - Ajoutez ce plugin.
 * - Configurez les articles à stock limité avec type, id et variable.
 * - Articles non listés sont illimités.
 * - Achat réduit le stock, revente l’augmente.
 */

/*~struct~ItemStock:
 * @param type
 * @text Type d'article
 * @type select
 * @option Objet
 * @value item
 * @option Arme
 * @value weapon
 * @option Armure
 * @value armor
 *
 * @param id
 * @text ID de l'article
 * @type number
 * @min 1
 *
 * @param varId
 * @text Variable de stock
 * @type variable
 */

(function() {

    // -----------------------------
    // 🔧 Paramètres
    // -----------------------------
    var parameters = PluginManager.parameters('KasShopMenu3');
    var limitedStockItemsParam = JSON.parse(parameters['limitedStockItems'] || '[]');

    var limitedStockMap = { item: {}, weapon: {}, armor: {} };

    limitedStockItemsParam.forEach(function(entry) {
        try {
            var e = JSON.parse(entry);
            if (e.type && e.id && e.varId) {
                limitedStockMap[e.type][Number(e.id)] = Number(e.varId);
            }
        } catch (err) {
            console.error("Erreur parsing JSON:", entry);
        }
    });

    // -----------------------------
    // 🔄 Refresh propre (MV safe)
    // -----------------------------
    var _Scene_Shop_update = Scene_Shop.prototype.update;
    Scene_Shop.prototype.update = function() {
        _Scene_Shop_update.call(this);
        this._refreshCounter = (this._refreshCounter || 0) + 1;

        if (this._refreshCounter >= 60) {
            this._refreshCounter = 0;
            if (this._buyWindow) this._buyWindow.refresh();
        }
    };

    // -----------------------------
    // 📦 Liste shop (SAFE)
    // -----------------------------
    Window_ShopBuy.prototype.makeItemList = function() {
        this._data = [];
        this._price = [];

        if (!this._shopGoods) return;

        for (var i = 0; i < this._shopGoods.length; i++) {
            var good = this._shopGoods[i];
            if (!good) continue;

            var item = null;

            switch (good[0]) {
                case 0: item = $dataItems[good[1]]; break;
                case 1: item = $dataWeapons[good[1]]; break;
                case 2: item = $dataArmors[good[1]]; break;
            }

            if (!item) continue;

            this._data.push(item);

            // prix correct MV
            if (good[2] === 0) {
                this._price.push(item.price);
            } else {
                this._price.push(good[3]);
            }
        }
    };

    // -----------------------------
    // ❌ Désactivation si stock 0
    // -----------------------------
    Window_ShopBuy.prototype.isEnabled = function(item) {

    var index = this._data.indexOf(item);
    if (index < 0) return false;

    var price = this._price[index] || 0;

    var type = DataManager.isItem(item) ? 'item' :
               DataManager.isWeapon(item) ? 'weapon' : 'armor';

    var varId = limitedStockMap[type][item.id];

    // ❌ stock vide
    if (varId) {
        var stock = $gameVariables.value(varId);
        if (stock <= 0) return false;
    }

    // 💰 argent ACTUEL (fix bug)
    return price <= $gameParty.gold();
};

    // -----------------------------
    // 💰 Max achat
    // -----------------------------
    Scene_Shop.prototype.maxBuy = function() {
        var item = this._item;
        if (!item) return 0;

        var type = DataManager.isItem(item) ? 'item' :
                   DataManager.isWeapon(item) ? 'weapon' : 'armor';

        var moneyMax = Math.floor(this.money() / this.buyingPrice());

        var varId = limitedStockMap[type][item.id];

        if (varId) {
            var stock = $gameVariables.value(varId) || 0;
            return Math.min(stock, moneyMax);
        }

        return moneyMax;
    };

    // -----------------------------
    // 🛒 Achat
    // -----------------------------
    var _Scene_Shop_doBuy = Scene_Shop.prototype.doBuy;
    Scene_Shop.prototype.doBuy = function(number) {

        var item = this._item;
        if (!item) return;

        var type = DataManager.isItem(item) ? 'item' :
                   DataManager.isWeapon(item) ? 'weapon' : 'armor';

        var varId = limitedStockMap[type][item.id];

        if (varId) {
            var stock = $gameVariables.value(varId) || 0;

            if (stock < number) {
                SoundManager.playBuzzer();
                return;
            }

            $gameVariables.setValue(varId, stock - number);
        }

        _Scene_Shop_doBuy.call(this, number);
    };

    // -----------------------------
    // 💸 Vente
    // -----------------------------
    var _Scene_Shop_doSell = Scene_Shop.prototype.doSell;
    Scene_Shop.prototype.doSell = function(number) {

        var item = this._item;
        if (!item) return;

        var type = DataManager.isItem(item) ? 'item' :
                   DataManager.isWeapon(item) ? 'weapon' : 'armor';

        var varId = limitedStockMap[type][item.id];

        if (varId) {
            var stock = $gameVariables.value(varId) || 0;
            $gameVariables.setValue(varId, stock + number);
        }

        _Scene_Shop_doSell.call(this, number);
    };

    // -----------------------------
    // 🎨 Affichage stock
    // -----------------------------
    Window_ShopBuy.prototype.drawItem = function(index) {

    var item = this._data[index];
    if (!item) return;

    var rect = this.itemRect(index);
    var price = this._price[index] || 0;

    var type = DataManager.isItem(item) ? 'item' :
               DataManager.isWeapon(item) ? 'weapon' : 'armor';

    var varId = limitedStockMap[type][item.id];
    var stock = varId ? $gameVariables.value(varId) : null;

    var gold = $gameParty.gold();

    var isLimited = !!varId;
    var isOut = isLimited && stock <= 0;
    var isTooExpensive = price > gold;

    var statusX = rect.x + rect.width - 220;

    // -----------------------------
    // 🧾 ITEM NAME
    // -----------------------------
    this.changePaintOpacity(true);
    this.drawIcon(item.iconIndex, rect.x + 2, rect.y + 2);
    this.drawText(item.name, rect.x + 40, rect.y, 180);

    // -----------------------------
    // ⚠️ PRIORITÉ STATUS
    // -----------------------------

    if (isOut) {
        // 🔴 RUPTURE (priorité 1)
        this.changeTextColor(this.textColor(20));
        this.drawText("SOLD OUT", statusX, rect.y, 90, "right");

    } 
    else if (isTooExpensive) {
        // 🟡 TROP CHER (priorité 2)
        this.changeTextColor(this.textColor(18));
        this.drawText("NO MONEY", statusX, rect.y, 90, "right");

    } 
    else if (isLimited) {
        // 🟢 STOCK OK
        this.changeTextColor(this.textColor(3));
        this.drawText("(" + stock + ")", rect.x + 220, rect.y, 60, "right");
    } 
    else {
        // ⚪ ILLIMITÉ
        this.changeTextColor(this.normalColor());
        this.drawText("(-)", rect.x + 220, rect.y, 60, "right");
    }

    // -----------------------------
    // 💰 PRIX
    // -----------------------------
    this.resetTextColor();
    this.drawText(price + " G", rect.x + rect.width - 120, rect.y, 100, "right");

    this.resetTextColor();
};

})();