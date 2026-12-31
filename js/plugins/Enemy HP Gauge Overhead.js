/*:
 * @plugindesc v1.04 Transparent battle boxes, and enemy HP gauges above the sprite.
 * @author Andrew
 *
 * @param Gap
 * @desc Pixels between the top of an enemy sprite and its HP gauge. Negative moves it down.
 * @default 0
 *
 * @help
 * In battle, when the top help window is showing only an enemy's name, its
 * background and frame are hidden. The name text stays visible.
 * For any other text (skill descriptions, actor names and so on) the window
 * looks as normal.
 *
 * While the party command window is open, every other battle box (skill list,
 * help, item, target, message and plugin windows) is transparent. The party
 * command window and party status window are left as normal.
 *
 * Enemy HP gauges (YEP_X_VisualHpGauge) are placed directly above each
 * enemy sprite. Empty space at the top of the image counts toward height.
 *
 * Load below the YEP plugins, including YEP_X_VisualHpGauge.
 * No plugin commands.
 */

(function() {
    'use strict';

    function isEnemyName(text) {
        if (!(SceneManager._scene instanceof Scene_Battle)) return false;
        // Strip text codes such as \C[2] or \I[5] before comparing.
        var plain = String(text)
            .replace(/(\\|\x1b)[A-Za-z]+(\[[^\]]*\]|<[^>]*>)?/g, '')
            .trim();
        if (!plain) return false;
        return $gameTroop.members().some(function(enemy) {
            return enemy.name() === plain;
        });
    }

    function applyBackground(win, text) {
        if (!(win instanceof Window_Help)) return;
        win.setBackgroundType(isEnemyName(text) ? 2 : 0);
    }

    var _Window_Help_drawText = Window_Help.prototype.drawText;
    Window_Help.prototype.drawText = function(text) {
        applyBackground(this, text);
        _Window_Help_drawText.apply(this, arguments);
    };

    var _Window_Help_drawTextEx = Window_Help.prototype.drawTextEx;
    Window_Help.prototype.drawTextEx = function(text) {
        applyBackground(this, text);
        return _Window_Help_drawTextEx.apply(this, arguments);
    };

    // Opacity is saved and restored directly, so windows that were already
    // transparent (such as the battle log) stay that way.
    function hideFrame(win) {
        win.opacity = 0;
        win.hideBackgroundDimmer();
    }

    var _Window_Base_setBackgroundType = Window_Base.prototype.setBackgroundType;
    Window_Base.prototype.setBackgroundType = function(type) {
        _Window_Base_setBackgroundType.call(this, type);
        if (this._andrewSaved) {
            this._andrewSaved = { opacity: this.opacity, dim: type === 1 };
            hideFrame(this);
        }
    };

    function forceClear(win, on) {
        if (on) {
            if (!win._andrewSaved) {
                var dimmer = win._dimmerSprite;
                win._andrewSaved = {
                    opacity: win.opacity,
                    dim: !!(dimmer && dimmer.visible)
                };
            } else if (win.opacity > 0) {
                win._andrewSaved.opacity = win.opacity;
            }
            hideFrame(win);
        } else if (win._andrewSaved) {
            win.opacity = win._andrewSaved.opacity;
            if (win._andrewSaved.dim) win.showBackgroundDimmer();
            win._andrewSaved = null;
        }
    }

    var _Scene_Battle_update = Scene_Battle.prototype.update;
    Scene_Battle.prototype.update = function() {
        _Scene_Battle_update.call(this);
        var party = this._partyCommandWindow;
        // Count the opening animation too, so boxes never flash on screen.
        var on = !!party && party.visible &&
                 (party.active || party.isOpening() || party.isOpen());
        var layer = this._windowLayer ? this._windowLayer.children : [];
        var windows = layer.concat(this.children);
        if (this._messageWindow && this._messageWindow._nameWindow) {
            windows.push(this._messageWindow._nameWindow);
        }
        windows.forEach(function(win) {
            if (!(win instanceof Window_Base)) return;
            if (win === party || win === this._statusWindow) return;
            forceClear(win, on);
        }, this);
    };

    //-------------------------------------------------------------------------
    // Enemy HP gauge above the sprite
    //-------------------------------------------------------------------------

    var filename = document.currentScript.src.split('/').pop().replace(/\.js$/i, '');
    var params = PluginManager.parameters(decodeURIComponent(filename));
    var GAP = Number(params['Gap']) || 0;

    if (typeof Window_VisualHPGauge === 'undefined') {
        console.warn(filename + ': load this below YEP_X_VisualHpGauge.');
    } else {
        var _Window_VisualHPGauge_update = Window_VisualHPGauge.prototype.update;
        Window_VisualHPGauge.prototype.update = function() {
            _Window_VisualHPGauge_update.call(this);
            this.andrewPlaceAboveEnemy();
        };

        Window_VisualHPGauge.prototype.andrewPlaceAboveEnemy = function() {
            var battler = this._battler;
            if (!battler || !battler.isEnemy()) return;

            var centerX = battler.spritePosX();
            var headY = battler.spritePosY() - battler.spriteHeight();

            var x = Math.round(centerX - this.width / 2);
            // Sit the bottom of the window's contents on top of the sprite.
            var y = Math.round(headY - this.height + this.standardPadding() - GAP);

            x = x.clamp(0, Graphics.boxWidth - this.width);
            y = Math.max(y, -this.standardPadding());

            // Window layers are offset from the scene, so compensate if inside one.
            if (this.parent instanceof WindowLayer) {
                x -= this.parent.x;
                y -= this.parent.y;
            }
            this.x = x;
            this.y = y;
        };
    }
})();