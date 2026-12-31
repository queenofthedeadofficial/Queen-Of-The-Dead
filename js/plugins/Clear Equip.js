//=============================================================================
// Andrew_EquipClearOptions.js
//=============================================================================
// v1.00 - Initial release.
//=============================================================================

/*:
 * @plugindesc v1.00 OK on Clear in the equip scene opens a box: Clear <actor> / Clear All / Back.
 * @author Andrew
 *
 * @param Clear Text
 * @type string
 * @desc Text of the first option. The actor's name is added after it ("Clear" becomes "Clear Emerald").
 * @default Clear
 *
 * @param Clear All Text
 * @type string
 * @desc Text of the second option.
 * @default Clear All
 *
 * @param Back Text
 * @type string
 * @desc Text of the third option, which closes the box.
 * @default Back
 *
 * @param Include Non-Party Actors
 * @type boolean
 * @on Include
 * @off Party only
 * @desc Should Clear All also clear actors who are not in the party right now? (Their gear would go into the party's inventory.)
 * @default false
 *
 * @param Debug Log
 * @type boolean
 * @on Log to console
 * @off Off
 * @desc Prints what the plugin is doing to the console (F8 while testing) to help diagnose problems.
 * @default false
 *
 * @help
 * ============================================================================
 * Andrew_EquipClearOptions
 * ============================================================================
 * In the equip scene, using OK on Clear no longer clears anything straight
 * away. It opens a second command window beside the command list, attached to
 * its right edge and exactly the same size and text alignment:
 *
 *   Clear <actor's name>      e.g. "Clear Emerald"
 *   Clear All
 *   Back
 *
 *   Clear <name>  removes the equipment of the actor shown in the equip scene.
 *   Clear All     removes the equipment of every actor in the party.
 *                 (Include Non-Party Actors adds actors who aren't in the party.)
 *   Back          closes the box, as does the cancel/back button.
 *
 * Clearing works just like the normal Clear command: gear goes back into the
 * party's inventory, slots that YEP_EquipCore marks as non-removable are left
 * alone, and each actor keeps the same proportion of their HP and MP. The equip
 * sound plays and the equip scene's windows refresh. The box stays open after a
 * clear, so you can use Clear All after Clear <name>, or the other way round.
 *
 * While the box is open the command list is inactive with its cursor still on
 * Clear. Closing the box gives the cursor back to the command list.
 *
 * The box sits on top of the status window while it is open.
 *
 * Plugin Manager: place this BELOW YEP_EquipCore. It is standalone and
 * independent of the other Andrew_Equip plugins.
 *
 * The plugin file may be renamed freely; it detects its own file name when
 * reading parameters.
 */

var Andrew = Andrew || {};
Andrew.EquipClearOptions = Andrew.EquipClearOptions || {};

(function() {
    'use strict';

    //-------------------------------------------------------------------------
    // Parameters (self-detecting filename)
    //-------------------------------------------------------------------------
    var scriptSrc = document.currentScript && document.currentScript.src;
    var pluginName = scriptSrc
        ? decodeURIComponent(scriptSrc.split('/').pop()).replace(/\.js$/i, '')
        : 'Andrew_EquipClearOptions';
    var raw = PluginManager.parameters(pluginName);

    function str(value, fallback) {
        return (value === undefined || value === null) ? fallback : String(value);
    }

    var P = {
        clearText:    str(raw['Clear Text'], 'Clear'),
        clearAllText: str(raw['Clear All Text'], 'Clear All'),
        backText:     str(raw['Back Text'], 'Back'),
        nonParty:     String(raw['Include Non-Party Actors']).trim().toLowerCase() === 'true',
        debug:        String(raw['Debug Log']).trim().toLowerCase() === 'true'
    };
    Andrew.EquipClearOptions.params = P;

    var SYMBOL_ACTOR = 'andrewClearActor';
    var SYMBOL_ALL   = 'andrewClearAll';
    var SYMBOL_BACK  = 'andrewClearBack';

    function debugLog() {
        if (!P.debug) return;
        var args = ['[' + pluginName + ']'].concat(Array.prototype.slice.call(arguments));
        console.log.apply(console, args);
    }

    //-------------------------------------------------------------------------
    // Clearing an actor's equipment (the same way YEP_EquipCore's Clear does)
    //-------------------------------------------------------------------------
    // YEP's isEquipChangeOk looks at $gameTemp._clearEquipments to leave its
    // "non-removable" slot types alone, and its Clear command keeps each actor's
    // HP/MP proportion across the change. Both are repeated here per actor.
    function clearActorEquipment(actor) {
        var hpRate = actor.hp / Math.max(1, actor.mhp);
        var mpRate = actor.mp / Math.max(1, actor.mmp);
        $gameTemp._clearEquipments = true;
        try {
            actor.clearEquipments();
        } finally {
            $gameTemp._clearEquipments = false;
        }
        var min = actor.isDead() ? 0 : 1;
        actor.setHp(Math.max(min, parseInt(actor.mhp * hpRate)));
        actor.setMp(parseInt(actor.mmp * mpRate));
    }

    // Everyone "Clear All" should clear.
    function allActors() {
        var actors = $gameParty.members().slice();
        if (P.nonParty) {
            ($gameActors._data || []).forEach(function(actor) {
                if (actor && actors.indexOf(actor) < 0) actors.push(actor);
            });
        }
        return actors;
    }

    //-------------------------------------------------------------------------
    // Window_AndrewClearOptions: Clear <actor> / Clear All / Back
    //-------------------------------------------------------------------------
    function Window_AndrewClearOptions() {
        this.initialize.apply(this, arguments);
    }
    Window_AndrewClearOptions.prototype = Object.create(Window_Command.prototype);
    Window_AndrewClearOptions.prototype.constructor = Window_AndrewClearOptions;

    // Same size and text alignment as the equip command window it sits next to.
    // These are set before the base initialize because it builds the list first.
    Window_AndrewClearOptions.prototype.initialize = function(x, y, width, height, align, actorName) {
        this._andrewWidth = width;
        this._andrewHeight = height;
        this._andrewAlign = align;
        this._andrewActorName = actorName;
        Window_Command.prototype.initialize.call(this, x, y);
    };

    Window_AndrewClearOptions.prototype.windowWidth = function() {
        return this._andrewWidth;
    };

    Window_AndrewClearOptions.prototype.windowHeight = function() {
        return this._andrewHeight;
    };

    Window_AndrewClearOptions.prototype.maxCols = function() {
        return 1;
    };

    Window_AndrewClearOptions.prototype.itemTextAlign = function() {
        return this._andrewAlign;
    };

    Window_AndrewClearOptions.prototype.makeCommandList = function() {
        this.addCommand(P.clearText + ' ' + this._andrewActorName, SYMBOL_ACTOR);
        this.addCommand(P.clearAllText, SYMBOL_ALL);
        this.addCommand(P.backText,     SYMBOL_BACK);
    };

    //-------------------------------------------------------------------------
    // Scene_Equip
    //-------------------------------------------------------------------------
    // YEP_EquipCore binds this method to the command list's "clear" handler when
    // the scene is created, so replacing it here changes what OK on Clear does.
    Scene_Equip.prototype.commandClear = function() {
        this.openAndrewClearWindow();
    };

    Scene_Equip.prototype.openAndrewClearWindow = function() {
        if (this._andrewClearWindow) return;
        var list = this._commandWindow;
        var win = new Window_AndrewClearOptions(list.x + list.width, list.y,
            list.width, list.height, list.itemTextAlign(), this.actor().name());
        win.setHandler(SYMBOL_ACTOR, this.onAndrewClearActor.bind(this));
        win.setHandler(SYMBOL_ALL,   this.onAndrewClearAll.bind(this));
        win.setHandler(SYMBOL_BACK,  this.closeAndrewClearWindow.bind(this));
        win.setHandler('cancel',     this.closeAndrewClearWindow.bind(this));
        this._andrewClearWindow = win;
        this.addWindow(win);
        debugLog('clear window opened at', win.x + ',' + win.y, win.width + 'x' + win.height,
            '| actor:', this.actor().name());
    };

    // Clear <name>: the actor shown in the equip scene.
    Scene_Equip.prototype.onAndrewClearActor = function() {
        this.clearAndrewActors([this.actor()]);
    };

    // Clear All: everyone.
    Scene_Equip.prototype.onAndrewClearAll = function() {
        this.clearAndrewActors(allActors());
    };

    Scene_Equip.prototype.clearAndrewActors = function(actors) {
        SoundManager.playEquip();
        actors.forEach(clearActorEquipment);
        debugLog('cleared equipment of', actors.map(function(a) { return a.name(); }).join(', '));
        // Show the result, the way the normal Clear command does.
        ['_statusWindow', '_slotWindow', '_itemWindow', '_compareWindow'].forEach(function(key) {
            if (this[key]) this[key].refresh();
        }, this);
        this.refreshActor();
        // OK deactivated the box; keep it open for another choice.
        this._andrewClearWindow.activate();
    };

    // Back or cancel. This runs inside the window layer's update loop, so only hide
    // the box here; updateAndrewClearWindow removes it afterwards and gives control
    // back to the command list.
    Scene_Equip.prototype.closeAndrewClearWindow = function() {
        var win = this._andrewClearWindow;
        if (!win) return;
        win.deactivate();
        win.hide();
        this._andrewClearClosing = true;
    };

    Scene_Equip.prototype.updateAndrewClearWindow = function() {
        if (!this._andrewClearClosing) return;
        this._andrewClearClosing = false;
        this._windowLayer.removeChild(this._andrewClearWindow);
        this._andrewClearWindow = null;
        this._commandWindow.activate();
        debugLog('clear window closed, cursor back on the command list');
    };

    var _Andrew_ECO_Scene_Equip_update = Scene_Equip.prototype.update;
    Scene_Equip.prototype.update = function() {
        _Andrew_ECO_Scene_Equip_update.call(this);
        this.updateAndrewClearWindow();
    };

})();