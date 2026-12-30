/*:
 * @plugindesc v2.03 (front view) Shows Rope.png, Heart.png and Darkness1.png over actors in battle, per party slot, by switch.
 * @author Andrew
 *
 * @param Picture Name
 * @desc File in img/pictures, without extension.
 * @default Rope
 *
 * @param Slot 0 Switch
 * @default 673
 *
 * @param Slot 1 Switch
 * @default 674
 *
 * @param Slot 2 Switch
 * @default 675
 *
 * @param Slot 3 Switch
 * @default 676
 *
 * @param Offset X
 * @desc Pixels. Positive moves right.
 * @default 0
 *
 * @param Offset Y
 * @desc Pixels. Positive moves down.
 * @default 0
 *
 * @param Scale
 * @desc 1 = original size, 0.5 = half size.
 * @default 1
 *
 * @param Heart Picture Name
 * @desc File in img/pictures, without extension.
 * @default Heart
 *
 * @param Heart Slot 0 Switch
 * @default 677
 *
 * @param Heart Slot 1 Switch
 * @default 678
 *
 * @param Heart Slot 2 Switch
 * @default 679
 *
 * @param Heart Slot 3 Switch
 * @default 680
 *
 * @param Heart Offset X
 * @desc Pixels. Positive moves right.
 * @default 0
 *
 * @param Heart Offset Y
 * @desc Pixels. Positive moves down.
 * @default 0
 *
 * @param Heart Scale
 * @desc 1 = original size, 0.5 = half size.
 * @default 1
 *
 * @param Darkness Picture Name
 * @desc File in img/pictures, without extension.
 * @default Darkness1
 *
 * @param Darkness Slot 0 Switch
 * @default 684
 *
 * @param Darkness Slot 1 Switch
 * @default 685
 *
 * @param Darkness Slot 2 Switch
 * @default 686
 *
 * @param Darkness Slot 3 Switch
 * @default 687
 *
 * @param Darkness Offset X
 * @desc Pixels. Positive moves right.
 * @default 0
 *
 * @param Darkness Offset Y
 * @desc Pixels. Positive moves down.
 * @default 0
 *
 * @param Darkness Scale
 * @desc 1 = original size, 0.5 = half size.
 * @default 1
 *
 * @help
 * Party slots are 0-3 (the first to fourth battle members).
 * Pictures belong to the slot, not the actor, so after a party swap they
 * show on whoever is now in that slot.
 *
 * Only one picture can be active across the whole party. Turning one of
 * these switches ON turns all the others OFF, so the one turned on last wins.
 *
 * Front view only. The pictures are attached to the battle status window and
 * placed the same way as the Slot Target indicators: just above each slot.
 * The Offset parameters move them from that position.
 *
 * Load below the YEP plugins.
 */

(function() {
    'use strict';

    var filename = document.currentScript.src.split('/').pop().replace(/\.js$/i, '');
    var params = PluginManager.parameters(decodeURIComponent(filename));

    function num(name, fallback) {
        var value = Number(params[name]);
        return params[name] !== undefined && params[name] !== '' && !isNaN(value) ? value : fallback;
    }

    var OVERLAYS = [
        readOverlay('', 'Rope', 673),
        readOverlay('Heart ', 'Heart', 677),
        readOverlay('Darkness ', 'Darkness1', 684)
    ];

    function readOverlay(prefix, picture, firstSwitch) {
        return {
            picture: String(params[prefix + 'Picture Name'] || picture),
            switches: [0, 1, 2, 3].map(function(slot) {
                return num(prefix + 'Slot ' + slot + ' Switch', firstSwitch + slot);
            }),
            offsetX: num(prefix + 'Offset X', 0),
            offsetY: num(prefix + 'Offset Y', 0),
            scale: num(prefix + 'Scale', 1)
        };
    }

    function slotEnabled(overlay, slot) {
        return slot >= 0 && slot < 4 && $gameSwitches.value(overlay.switches[slot]);
    }

    var ALL_SWITCHES = [];
    OVERLAYS.forEach(function(overlay) {
        ALL_SWITCHES = ALL_SWITCHES.concat(overlay.switches);
    });

    // Turning one of these switches on turns off all the others.
    var _Game_Switches_setValue = Game_Switches.prototype.setValue;
    Game_Switches.prototype.setValue = function(switchId, value) {
        _Game_Switches_setValue.call(this, switchId, value);
        if (!value || ALL_SWITCHES.indexOf(switchId) < 0) return;
        ALL_SWITCHES.forEach(function(otherId) {
            if (otherId !== switchId && this.value(otherId)) {
                this.setValue(otherId, false);
            }
        }, this);
    };

    // Only one picture is ever drawn. This also covers saves where several
    // switches were already on.
    function activePicture() {
        for (var i = OVERLAYS.length - 1; i >= 0; i--) {
            for (var slot = 0; slot < 4; slot++) {
                if (slotEnabled(OVERLAYS[i], slot)) {
                    return { overlay: OVERLAYS[i], slot: slot };
                }
            }
        }
        return null;
    }

    function createOverlaySprite(overlay) {
        var sprite = new Sprite(ImageManager.loadPicture(overlay.picture));
        sprite.anchor.x = 0.5;
        sprite.anchor.y = 1;
        sprite.scale.x = overlay.scale;
        sprite.scale.y = overlay.scale;
        sprite.visible = false;
        return sprite;
    }

    // Same base placement as the Slot Target indicator plugin.
    var BASE_X = 20;
    var BASE_Y = -5;

    var _Window_BattleStatus_initialize = Window_BattleStatus.prototype.initialize;
    Window_BattleStatus.prototype.initialize = function() {
        _Window_BattleStatus_initialize.apply(this, arguments);
        this.createAndrewOverlaySprites();
    };

    Window_BattleStatus.prototype.createAndrewOverlaySprites = function() {
        this._andrewOverlaySprites = [];
        OVERLAYS.forEach(function(overlay) {
            for (var slot = 0; slot < 4; slot++) {
                var sprite = createOverlaySprite(overlay);
                this.addChild(sprite);
                this._andrewOverlaySprites.push({
                    sprite: sprite, overlay: overlay, slot: slot
                });
            }
        }, this);
    };

    var _Window_BattleStatus_update = Window_BattleStatus.prototype.update;
    Window_BattleStatus.prototype.update = function() {
        _Window_BattleStatus_update.call(this);
        this.updateAndrewOverlaySprites();
    };

    Window_BattleStatus.prototype.updateAndrewOverlaySprites = function() {
        if (!this._andrewOverlaySprites) return;
        var members = $gameParty.battleMembers();
        var active = activePicture();

        this._andrewOverlaySprites.forEach(function(entry) {
            var sprite = entry.sprite;
            var overlay = entry.overlay;
            sprite.visible = this.isOpen() && !!members[entry.slot] &&
                             !!active &&
                             active.overlay === overlay && active.slot === entry.slot;
            if (!sprite.visible) return;
            var rect = this.itemRect(entry.slot);
            sprite.x = rect.x + rect.width / 2 + BASE_X + overlay.offsetX;
            sprite.y = rect.y + BASE_Y + overlay.offsetY;
        }, this);
    };

// ------------------------------
// ACTOR DAMAGE POPUPS ABOVE EVERYTHING
// (shared patch, applied once even if both plugins are loaded)
// Popups normally live under the window layer, so sprites attached to
// Window_BattleStatus draw on top of them. Actor popups are moved to a
// layer that sits above the window layer instead.
// ------------------------------
if (!Scene_Battle.prototype._actorPopupTopLayerPatched) {
    Scene_Battle.prototype._actorPopupTopLayerPatched = true;

    var _Scene_Battle_createDisplayObjects = Scene_Battle.prototype.createDisplayObjects;
    Scene_Battle.prototype.createDisplayObjects = function() {
        _Scene_Battle_createDisplayObjects.call(this);
        this._actorPopupTopLayer = new Sprite();
        this.addChild(this._actorPopupTopLayer);
    };

    var _Scene_Battle_update = Scene_Battle.prototype.update;
    Scene_Battle.prototype.update = function() {
        _Scene_Battle_update.call(this);
        var layer = this._actorPopupTopLayer;
        if (!layer) return;
        // Match the battlefield's offset (including screen shake).
        var ss = this._spriteset;
        if (ss) {
            layer.x = ss.x + ss._battleField.x;
            layer.y = ss.y + ss._battleField.y;
        }
        // Remove finished popups.
        for (var i = layer.children.length - 1; i >= 0; i--) {
            var child = layer.children[i];
            if (child.isPlaying && !child.isPlaying()) layer.removeChild(child);
        }
    };

    var _Sprite_Actor_updateDamagePopup = Sprite_Actor.prototype.updateDamagePopup;
    Sprite_Actor.prototype.updateDamagePopup = function() {
        _Sprite_Actor_updateDamagePopup.call(this);
        var scene = SceneManager._scene;
        var layer = scene && scene._actorPopupTopLayer;
        if (!layer || !this._damages) return;
        this._damages.forEach(function(sprite) {
            if (sprite.parent !== layer) layer.addChild(sprite);
        });
    };
}

})();