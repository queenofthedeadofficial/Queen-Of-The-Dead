/*:
 * @plugindesc v1.50 Shows Attack.png over party slots, and Sludge All.png and Slot Target.png by switch.
 * @author Andrew
 *
 * @param Image Name
 * @desc File in img/pictures, without the extension.
 * @default Attack
 *
 * @param Slot 1 Switch
 * @type switch
 * @default 701
 *
 * @param Slot 2 Switch
 * @type switch
 * @default 702
 *
 * @param Slot 3 Switch
 * @type switch
 * @default 703
 *
 * @param Slot 4 Switch
 * @type switch
 * @default 704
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
 * @param Sludge Image Name
 * @desc File in img/pictures, without the extension.
 * @default Sludge All
 *
 * @param Sludge Switch
 * @type switch
 * @default 705
 *
 * @param Sludge X Offset
 * @default 0
 *
 * @param Sludge Y Offset
 * @default 0
 *
 * @param Sludge Scale
 * @desc Image size multiplier. 1 = original size.
 * @default 1
 *
 * @param Target Image Name
 * @desc File in img/pictures, without the extension.
 * @default Slot Target
 *
 * @param Target Slot 1 Switch
 * @type switch
 * @default 347
 *
 * @param Target Slot 2 Switch
 * @type switch
 * @default 348
 *
 * @param Target Slot 3 Switch
 * @type switch
 * @default 349
 *
 * @param Target Slot 4 Switch
 * @type switch
 * @default 350
 *
 * @param Target X Offset
 * @default 0
 *
 * @param Target Y Offset
 * @default 0
 *
 * @param Target Scale
 * @desc Image size multiplier. 1 = original size.
 * @default 1
 *
 * @param Enemy Target Switch
 * @type switch
 * @default 707
 *
 * @param Enemy Target X Offset
 * @desc Pixels from just above the enemy. Positive moves right.
 * @default 0
 *
 * @param Enemy Target Y Offset
 * @desc Pixels from just above the enemy. Positive moves down.
 * @default 0
 *
 * @help
 * Front view battle. Load below the YEP plugins.
 * The sludge image draws underneath the Attack images.
 * Each slot is independent, so several images can show at once.
 * Nothing is drawn over an empty slot.
 * No plugin commands.
 */

(function() {
    'use strict';

    // Read parameters by the real filename, so renaming the file is safe.
    var src = document.currentScript ? document.currentScript.src : '';
    var fileName = src ? decodeURIComponent(src.split('/').pop().replace(/\.js$/i, ''))
                       : 'Andrew_AttackOverlay';
    var params = PluginManager.parameters(fileName);

    var imageName = String(params['Image Name'] || 'Attack');
    var switchIds = [
        Number(params['Slot 1 Switch'] || 701),
        Number(params['Slot 2 Switch'] || 702),
        Number(params['Slot 3 Switch'] || 703),
        Number(params['Slot 4 Switch'] || 704)
    ];
    var offsetX = Number(params['X Offset'] || 0);
    var offsetY = Number(params['Y Offset'] || 0);
    var scale = Number(params['Scale'] || 1);

    var sludgeName = String(params['Sludge Image Name'] || 'Sludge All');
    var sludgeSwitch = Number(params['Sludge Switch'] || 705);
    var sludgeX = Number(params['Sludge X Offset'] || 0);
    var sludgeY = Number(params['Sludge Y Offset'] || 0);
    var sludgeScale = Number(params['Sludge Scale'] || 1);

    // Same base placement as the Slot Target indicator plugin.
    var BASE_X = 20;
    var BASE_Y = -5;

    var targetName = String(params['Target Image Name'] || 'Slot Target');
    var targetSwitches = [0, 1, 2, 3].map(function(slot) {
        return Number(params['Target Slot ' + (slot + 1) + ' Switch'] || 347 + slot);
    });
    var targetX = Number(params['Target X Offset'] || 0);
    var targetY = Number(params['Target Y Offset'] || 0);
    var targetScale = Number(params['Target Scale'] || 1);

    var enemySwitch = Number(params['Enemy Target Switch'] || 707);
    var enemyX = Number(params['Enemy Target X Offset'] || 0);
    var enemyY = Number(params['Enemy Target Y Offset'] || 0);

    var _enemyUpdate = Sprite_Enemy.prototype.update;
    Sprite_Enemy.prototype.update = function() {
        _enemyUpdate.call(this);
        this.updateAndrewEnemyTarget();
    };

    Sprite_Enemy.prototype.updateAndrewEnemyTarget = function() {
        if (!this._andrewEnemyTarget) {
            var sprite = new Sprite(ImageManager.loadPicture(targetName));
            sprite.anchor.x = 0.5;
            sprite.anchor.y = 1;
            sprite.scale.x = targetScale;
            sprite.scale.y = targetScale;
            sprite.visible = false;
            this.addChild(sprite);
            this._andrewEnemyTarget = sprite;
        }
        var target = this._andrewEnemyTarget;
        var enemy = this._enemy;
        target.visible = !!enemy && enemy.isAlive() && $gameSwitches.value(enemySwitch);
        if (!target.visible) return;
        var height = this.bitmap ? this.bitmap.height : 0;
        target.x = enemyX;
        target.y = enemyY - height;
    };

    var _update = Window_BattleStatus.prototype.update;
    Window_BattleStatus.prototype.update = function() {
        _update.call(this);
        this.updateAndrewAttackOverlay();
    };

    Window_BattleStatus.prototype.createAndrewAttackOverlay = function() {
        // Sludge sprites are added first so the Attack images draw on top.
        var sludge = ImageManager.loadPicture(sludgeName);
        this._andrewSludgeSprites = switchIds.map(function() {
            var sprite = new Sprite(sludge);
            sprite.anchor.x = 0.5;
            sprite.anchor.y = 1;
            sprite.scale.x = sludgeScale;
            sprite.scale.y = sludgeScale;
            sprite.visible = false;
            this.addChild(sprite);
            return sprite;
        }, this);
        var bitmap = ImageManager.loadPicture(imageName);
        this._andrewAttackSprites = switchIds.map(function() {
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

    Window_BattleStatus.prototype.createAndrewTargetOverlay = function() {
        var bitmap = ImageManager.loadPicture(targetName);
        this._andrewTargetSprites = targetSwitches.map(function() {
            var sprite = new Sprite(bitmap);
            sprite.anchor.x = 0.5;
            sprite.anchor.y = 1;
            sprite.scale.x = targetScale;
            sprite.scale.y = targetScale;
            sprite.visible = false;
            this.addChild(sprite);
            return sprite;
        }, this);
    };

    Window_BattleStatus.prototype.updateAndrewAttackOverlay = function() {
        if (!this._andrewAttackSprites) {
            this.createAndrewAttackOverlay();
            this.createAndrewTargetOverlay();
        }
        var members = $gameParty.battleMembers();
        var sludgeOn = this.isOpen() && $gameSwitches.value(sludgeSwitch);
        this._andrewSludgeSprites.forEach(function(sprite, slot) {
            sprite.visible = sludgeOn && !!members[slot];
            if (!sprite.visible) return;
            var rect = this.itemRect(slot);
            sprite.x = Math.round(rect.x + rect.width / 2 + BASE_X + sludgeX);
            sprite.y = Math.round(rect.y + BASE_Y + sludgeY);
        }, this);
        this._andrewAttackSprites.forEach(function(sprite, slot) {
            sprite.visible = this.isOpen() && !!members[slot] &&
                             $gameSwitches.value(switchIds[slot]);
            if (!sprite.visible) return;
            var rect = this.itemRect(slot);
            sprite.x = Math.round(rect.x + rect.width / 2 + BASE_X + offsetX);
            sprite.y = Math.round(rect.y + BASE_Y + offsetY);
        }, this);
        this._andrewTargetSprites.forEach(function(sprite, slot) {
            sprite.visible = this.isOpen() && !!members[slot] &&
                             $gameSwitches.value(targetSwitches[slot]);
            if (!sprite.visible) return;
            var rect = this.itemRect(slot);
            sprite.x = Math.round(rect.x + rect.width / 2 + BASE_X + targetX);
            sprite.y = Math.round(rect.y + BASE_Y + targetY);
        }, this);
    };
})();