//=============================================================================
// Andrew_EquipLockStatWindow.js
//=============================================================================
// v1.00 - Initial release.
//=============================================================================

/*:
 * @plugindesc v1.00 Keeps the equip scene's lower-right area on the stat comparison window; nothing can switch it to the other box.
 * @author Andrew
 *
 * @help
 * ============================================================================
 * Andrew_EquipLockStatWindow
 * ============================================================================
 * YEP_EquipCore lets the player rotate the lower-right area of the equip scene
 * between the stat comparison window and a second box (the item info window,
 * which exists when YEP_ItemCore's info window option is on). It rotates with:
 *
 *   - Left / Right (arrow keys, D-pad, left stick)
 *   - Tab
 *   - clicking or tapping the lower-right window
 *
 * This plugin turns all of that off. The stat comparison window (the one that
 * shows the stat changes, with the arrows) always stays on screen, and the other
 * box is never shown. There are no parameters.
 *
 * Nothing else about the equip scene changes: the stat window still updates as
 * you move through slots and items, and the info window is simply kept hidden.
 *
 * Plugin Manager: place this BELOW YEP_EquipCore (and below YEP_ItemCore). It is
 * standalone.
 */

var Andrew = Andrew || {};
Andrew.EquipLockStatWindow = Andrew.EquipLockStatWindow || {};

(function() {
    'use strict';

    // YEP_EquipCore calls this every frame to check Left / Right / Tab and
    // clicks on the lower-right window. Doing nothing here ignores all of them.
    Scene_Equip.prototype.updateLowerRightWindowTriggers = function() {
    };

    // Safety net: if anything else asks for the windows to rotate, it is ignored
    // too (and the cursor sound that goes with a rotation doesn't play).
    Scene_Equip.prototype.shiftLowerRightWindows = function() {
    };

    Scene_Equip.prototype.unshiftLowerRightWindows = function() {
    };

    // Make sure the stat comparison window is the one at the front (the one that
    // is shown) as the scene opens, whatever order the windows were added in.
    var _Andrew_ELSW_Scene_Equip_create = Scene_Equip.prototype.create;
    Scene_Equip.prototype.create = function() {
        _Andrew_ELSW_Scene_Equip_create.call(this);
        var windows = this._lowerRightWindows;
        if (!windows || !this._compareWindow) return;
        var index = windows.indexOf(this._compareWindow);
        if (index > 0) {
            windows.splice(index, 1);
            windows.unshift(this._compareWindow);
        }
        this.updateLowerRightWindows();
    };

})();