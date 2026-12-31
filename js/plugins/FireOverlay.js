/*:
 * @plugindesc v1.00 Shows img/pictures/Fire.png over a party slot in battle while its switch is on.
 * @author Andrew
 *
 * @param Image Name
 * @desc File in img/pictures, without the extension.
 * @default Fire
 *
 * @param Slot 1 Switch
 * @type switch
 * @default 711
 *
 * @param Slot 2 Switch
 * @type switch
 * @default 712
 *
 * @param Slot 3 Switch
 * @type switch
 * @default 713
 *
 * @param Slot 4 Switch
 * @type switch
 * @default 714
 *
 * @param X Offset
 * @desc Pixels from the standard spot just above the slot. Positive moves right.
 * @default 0
 *
 * @param Y Offset
 * @desc Pixels from the standard spot just above the slot. Positive moves down.
 * @default 0
 *
 * @param Scale
 * @desc Image size multiplier. 1 = original size.
 * @default 1
 *
 * @help
 * Front view battle. Load below the YEP plugins.
 * Each slot is independent. Nothing is drawn over an empty slot.
 * No plugin commands.
 */

(function() {
    'use strict';

    var src = document.currentScript ? document.currentScript.src : '';
    var fileName = src ? decodeURIComponent(src.split('/').pop().replace(/\.js$/i, ''))
                       : 'Andrew_FireOverlay';
    var params = PluginManager.parameters(fileName);

    var imageName = String(params['Image Name'] || 'Fire');
    var switchIds = [0, 1, 2, 3].map(function(slot) {
        return Number(params['Slot ' + (slot + 1) + ' Switch'] || 711 + slot);
    });
    var offsetX = Number(params['X Offset'] || 0);
    var offsetY = Number(params['Y Offset'] || 0);
    var scale = Number(params['Scale'] || 1);

    // Same base placement as the Slot Target indicator plugin.
    var BASE_X = 20;
    var BASE_Y = -5;

    var _update = Window_BattleStatus.prototype.update;
    Window_BattleStatus.prototype.update = function() {
        _update.call(this);
        this.updateAndrewFireOverlay();
    };

    Window_BattleStatus.prototype.createAndrewFireOverlay = function() {
        var bitmap = ImageManager.loadPicture(imageName);
        this._andrewFireSprites = switchIds.map(function() {
            var sprite = new Sprite(bitmap);
            sprite.anchor.x = 0.5;
            sprite.anchor.y = 1;
            sprite.scale.x = scale;
            sprite.scale.y = scale;
            sprite.visible = false;
            this.addChild(sprite);
            return sprite;
        }, this);
    };

    Window_BattleStatus.prototype.updateAndrewFireOverlay = function() {
        if (!this._andrewFireSprites) this.createAndrewFireOverlay();
        var members = $gameParty.battleMembers();
        this._andrewFireSprites.forEach(function(sprite, slot) {
            sprite.visible = this.isOpen() && !!members[slot] &&
                             $gameSwitches.value(switchIds[slot]);
            if (!sprite.visible) return;
            var rect = this.itemRect(slot);
            sprite.x = Math.round(rect.x + rect.width / 2 + BASE_X + offsetX);
            sprite.y = Math.round(rect.y + BASE_Y + offsetY);
        }, this);
    };
})();