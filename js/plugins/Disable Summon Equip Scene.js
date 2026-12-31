//=============================================================================
// Andrew_EquipActorLock.js
//=============================================================================
// v1.00 - Initial release.
//=============================================================================

/*:
 * @plugindesc v1.00 Only lets the equip scene open for specific actor IDs (default 1, 2, 3).
 * @author Andrew
 *
 * @param Allowed Actor IDs
 * @type string
 * @desc Database actor IDs allowed to use the equip scene. Commas and ranges work (e.g. 1,2,3 or 1-3,7).
 * @default 1,2,3
 *
 * @help
 * ============================================================================
 * Andrew_EquipActorLock
 * ============================================================================
 * Prevents Scene_Equip from showing for any actor whose database ID is not in
 * the Allowed Actor IDs list.
 *
 * What it does:
 *   - Main menu: choosing Equip and then a blocked actor plays the buzzer and
 *     keeps the actor list active. The equip scene never opens.
 *   - Equip scene paging (PageUp/PageDown, LB/RB): skips blocked actors, so
 *     you can't page onto one.
 *   - Safety net: any other attempt to push Scene_Equip for a blocked actor
 *     (script call, other plugin) is cancelled with the buzzer.
 *
 * Compatibility:
 *   Written for the YEP suite (YEP_EquipCore, YEP_MainMenuManager, etc.). It
 *   only wraps core functions and never replaces YEP's. Place it below the
 *   YEP plugins. It is standalone and needs no other plugin.
 *
 * Note: this does not touch battle equip changes (e.g. YEP_X_ChangeBattleEquip).
 * Those are separate from Scene_Equip.
 *
 * The plugin file may be renamed freely; it detects its own file name when
 * reading parameters.
 */

var Andrew = Andrew || {};
Andrew.EquipActorLock = Andrew.EquipActorLock || {};

(function() {
    'use strict';

    //-------------------------------------------------------------------------
    // Parameters (self-detecting filename)
    //-------------------------------------------------------------------------
    var scriptSrc = document.currentScript && document.currentScript.src;
    var pluginName = scriptSrc
        ? decodeURIComponent(scriptSrc.split('/').pop()).replace(/\.js$/i, '')
        : 'Andrew_EquipActorLock';
    var raw = PluginManager.parameters(pluginName);

    // Parses "1,2,3" or "1-3, 7" into an object lookup { id: true }.
    function parseIdList(text) {
        var lookup = {};
        String(text === undefined ? '' : text).split(',').forEach(function(part) {
            part = part.trim();
            if (part === '') return;
            var range = part.match(/^(\d+)\s*-\s*(\d+)$/);
            if (range) {
                var a = Number(range[1]), b = Number(range[2]);
                var lo = Math.min(a, b), hi = Math.max(a, b);
                for (var i = lo; i <= hi; i++) lookup[i] = true;
            } else if (/^\d+$/.test(part)) {
                lookup[Number(part)] = true;
            }
        });
        return lookup;
    }

    var allowed = parseIdList(raw['Allowed Actor IDs'] === undefined ? '1,2,3' : raw['Allowed Actor IDs']);

    Andrew.EquipActorLock.isAllowed = function(actor) {
        return !!actor && allowed[actor.actorId()] === true;
    };
    Andrew.EquipActorLock.paging = false;

    //-------------------------------------------------------------------------
    // Main menu: reject blocked actors when Equip is the selected command
    //-------------------------------------------------------------------------
    var _Andrew_EAL_MenuStatus_isCurrentItemEnabled = Window_MenuStatus.prototype.isCurrentItemEnabled;
    Window_MenuStatus.prototype.isCurrentItemEnabled = function() {
        var enabled = _Andrew_EAL_MenuStatus_isCurrentItemEnabled.call(this);
        if (!enabled || this._formationMode) return enabled;
        var scene = SceneManager._scene;
        if (scene instanceof Scene_Menu && scene._commandWindow &&
            scene._commandWindow.currentSymbol() === 'equip') {
            return Andrew.EquipActorLock.isAllowed($gameParty.members()[this.index()]);
        }
        return enabled;
    };

    //-------------------------------------------------------------------------
    // Equip scene paging: skip blocked actors
    //-------------------------------------------------------------------------
    var _Andrew_EAL_Party_makeMenuActorNext = Game_Party.prototype.makeMenuActorNext;
    Game_Party.prototype.makeMenuActorNext = function() {
        _Andrew_EAL_Party_makeMenuActorNext.call(this);
        if (!Andrew.EquipActorLock.paging) return;
        var tries = this.members().length;
        while (tries-- > 0 && !Andrew.EquipActorLock.isAllowed(this.menuActor())) {
            _Andrew_EAL_Party_makeMenuActorNext.call(this);
        }
    };

    var _Andrew_EAL_Party_makeMenuActorPrevious = Game_Party.prototype.makeMenuActorPrevious;
    Game_Party.prototype.makeMenuActorPrevious = function() {
        _Andrew_EAL_Party_makeMenuActorPrevious.call(this);
        if (!Andrew.EquipActorLock.paging) return;
        var tries = this.members().length;
        while (tries-- > 0 && !Andrew.EquipActorLock.isAllowed(this.menuActor())) {
            _Andrew_EAL_Party_makeMenuActorPrevious.call(this);
        }
    };

    var _Andrew_EAL_Equip_nextActor = Scene_Equip.prototype.nextActor;
    Scene_Equip.prototype.nextActor = function() {
        Andrew.EquipActorLock.paging = true;
        try {
            _Andrew_EAL_Equip_nextActor.call(this);
        } finally {
            Andrew.EquipActorLock.paging = false;
        }
    };

    var _Andrew_EAL_Equip_previousActor = Scene_Equip.prototype.previousActor;
    Scene_Equip.prototype.previousActor = function() {
        Andrew.EquipActorLock.paging = true;
        try {
            _Andrew_EAL_Equip_previousActor.call(this);
        } finally {
            Andrew.EquipActorLock.paging = false;
        }
    };

    //-------------------------------------------------------------------------
    // Safety net: any other attempt to open Scene_Equip for a blocked actor
    //-------------------------------------------------------------------------
    var _Andrew_EAL_SceneManager_push = SceneManager.push;
    SceneManager.push = function(sceneClass) {
        var isEquip = sceneClass === Scene_Equip ||
            (sceneClass && sceneClass.prototype instanceof Scene_Equip);
        if (isEquip && $gameParty && !Andrew.EquipActorLock.isAllowed($gameParty.menuActor())) {
            SoundManager.playBuzzer();
            return;
        }
        _Andrew_EAL_SceneManager_push.call(this, sceneClass);
    };

})();